import { createHash, randomBytes } from 'node:crypto';
import { ownerCredentialVerifier } from './owner-auth.mjs';

const idleMs = 15 * 60_000;
const absoluteMs = 60 * 60_000;
const freshMs = 5 * 60_000;
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const cookieToken = req => /(?:^|;\s*)v05_owner=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];

export function ownerAuthDb({ sql, ownerId, passwordRecord, totpSecret, now = Date.now }) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ownerId || '')) throw Error('Identifiant propriétaire invalide.');
  const verify = ownerCredentialVerifier({ passwordRecord, totpSecret, now });
  const session = async req => {
    const token = cookieToken(req);
    if (!token) return null;
    const time = new Date(now());
    const rows = await sql`
      update v05.owner_sessions
      set idle_until = least(absolute_until, ${new Date(time.getTime() + idleMs)})
      where token_hash = ${tokenHash(token)} and owner_id = ${ownerId}::uuid
        and idle_until > ${time} and absolute_until > ${time}
      returning fresh_until`;
    return rows.length ? { token, freshUntil: rows[0].fresh_until } : null;
  };
  const login = async (password, code) => {
    const time = new Date(now());
    return sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(hashtext(${ownerId}::text))`;
      const gate = await tx`select failure_count, blocked_until from v05.owner_login_gate where owner_id = ${ownerId}::uuid`;
      if (gate.length && new Date(gate[0].blocked_until) > time) return { ok:false, limited:true };
      if (!verify(password, code)) {
        const count = (gate[0]?.failure_count || 0) + 1;
        const until = new Date(time.getTime() + Math.min(60_000, 1000 * 2 ** Math.min(count, 6)));
        await tx`insert into v05.owner_login_gate(owner_id,failure_count,blocked_until)
          values (${ownerId}::uuid,${count},${until})
          on conflict (owner_id) do update set failure_count=excluded.failure_count, blocked_until=excluded.blocked_until`;
        return { ok:false, limited:false };
      }
      await tx`delete from v05.owner_login_gate where owner_id = ${ownerId}::uuid`;
      const token = randomBytes(32).toString('hex');
      await tx`insert into v05.owner_sessions(token_hash,owner_id,idle_until,absolute_until,fresh_until)
        values (${tokenHash(token)},${ownerId}::uuid,${new Date(time.getTime() + idleMs)},${new Date(time.getTime() + absoluteMs)},${new Date(time.getTime() + freshMs)})`;
      return { ok:true, token };
    });
  };
  const reauth = async (req, password, code) => {
    const current = await session(req);
    if (!current || !verify(password, code)) return false;
    const rows = await sql`update v05.owner_sessions set fresh_until = ${new Date(now() + freshMs)}
      where token_hash = ${tokenHash(current.token)} and owner_id = ${ownerId}::uuid returning token_hash`;
    return rows.length > 0;
  };
  const logout = async req => {
    const token = cookieToken(req);
    if (token) await sql`delete from v05.owner_sessions where token_hash = ${tokenHash(token)} and owner_id = ${ownerId}::uuid`;
  };
  const fresh = async req => {
    const current = await session(req);
    return !!current && new Date(current.freshUntil).getTime() > now();
  };
  return { login, session, reauth, logout, fresh };
}
