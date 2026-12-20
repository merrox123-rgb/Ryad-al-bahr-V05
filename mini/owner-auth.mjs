import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const idleMs = 15 * 60_000;
const absoluteMs = 60 * 60_000;
const freshMs = 5 * 60_000;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function equal(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}
function base32(value) {
  let bits = 0, current = 0;
  const bytes = [];
  for (const char of String(value).replaceAll(' ', '').toUpperCase()) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) throw Error('Configuration TOTP invalide.');
    current = (current << 5) | digit;
    bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((current >>> bits) & 255); }
  }
  if (bytes.length < 20) throw Error('Configuration TOTP trop courte.');
  return Buffer.from(bytes);
}
export function passwordDigest(password, salt) {
  if (!/^[a-f0-9]{32}$/.test(salt)) throw Error('Sel invalide.');
  return scryptSync(password, Buffer.from(salt, 'hex'), 32).toString('hex');
}
export function totpCode(secret, now = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const digest = createHmac('sha1', base32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export function ownerCredentialVerifier({ passwordRecord, totpSecret, now = Date.now }) {
  const match = /^scrypt:([a-f0-9]{32}):([a-f0-9]{64})$/.exec(passwordRecord || '');
  if (!match) throw Error('Configuration du mot de passe propriétaire absente.');
  base32(totpSecret);
  const verify = (password, code) => {
    const digest = passwordDigest(String(password || ''), match[1]);
    const validPassword = equal(digest, match[2]);
    const validCode = /^\d{6}$/.test(String(code || '')) && [-1, 0, 1].some(step => equal(totpCode(totpSecret, now() + step * 30_000), code));
    return validPassword && validCode;
  };
  return verify;
}
export function ownerAuth({ passwordRecord, totpSecret, now = Date.now }) {
  const verify = ownerCredentialVerifier({ passwordRecord, totpSecret, now });
  const sessions = new Map();
  const failures = new Map();
  const cleanup = () => { for (const [token, session] of sessions) if (now() >= session.idleUntil || now() >= session.absoluteUntil) sessions.delete(token); };
  const session = req => {
    cleanup();
    const token = /(?:^|;\s*)v05_owner=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
    const item = token && sessions.get(token);
    if (!item) return null;
    item.idleUntil = now() + idleMs;
    return { token, item };
  };
  const login = (password, code, address = 'local') => {
    cleanup();
    const gate = failures.get(address);
    if (gate && now() < gate.until) return { ok: false, limited: true };
    if (!verify(password, code)) {
      const count = (gate?.count || 0) + 1;
      failures.set(address, { count, until: now() + Math.min(60_000, 1000 * 2 ** Math.min(count, 6)) });
      return { ok: false, limited: false };
    }
    failures.delete(address);
    const token = randomBytes(32).toString('hex');
    sessions.set(token, { idleUntil: now() + idleMs, absoluteUntil: now() + absoluteMs, freshUntil: now() + freshMs });
    return { ok: true, token };
  };
  const reauth = (req, password, code) => {
    const current = session(req);
    if (!current || !verify(password, code)) return false;
    current.item.freshUntil = now() + freshMs;
    return true;
  };
  const logout = req => { const current = session(req); if (current) sessions.delete(current.token); };
  return { login, session, reauth, logout, fresh:req => { const current=session(req); return !!current && now() < current.item.freshUntil; } };
}
