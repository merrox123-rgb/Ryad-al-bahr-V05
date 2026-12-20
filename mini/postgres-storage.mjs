import postgres from 'postgres';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { properties } from './domain.mjs';

const uuid = value => String(value).replace(/^([a-f0-9]{8})([a-f0-9]{4})([a-f0-9]{4})([a-f0-9]{4})([a-f0-9]{12})$/i, '$1-$2-$3-$4-$5');
const hex = value => String(value).replaceAll('-', '');
const sha = value => createHash('sha256').update(value).digest('hex');
const canonical = value => JSON.stringify(value, function (_key, item) {
  if (item && !Array.isArray(item) && typeof item === 'object') {
    return Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]));
  }
  return item;
});
const eventHash = event => sha(canonical(event));
const unpack = payload => payload && typeof payload.raw === 'string' ? JSON.parse(payload.raw) : payload;

export function createPostgresStorage({ databaseUrl, ownerId, empty }) {
  if (!databaseUrl || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId||'')) throw Error('Configuration PostgreSQL V05 incomplète.');
  const neon = new URL(databaseUrl).hostname.toLowerCase().endsWith('.neon.tech');
  const sql = postgres(databaseUrl, { max: 4, idle_timeout: 20, connect_timeout: 10, prepare: false,
    ...(neon ? { ssl: 'verify-full' } : {}) });
  const context = new AsyncLocalStorage();
  const db = () => context.getStore() || sql;
  async function readData() {
    const q = db();
    const [bookings, invitations, rules, objects, events, contracts] = await Promise.all([
      q`select id, payload from v05.bookings where owner_id=${ownerId} order by created_at desc`,
      q`select id, payload from v05.invitations where owner_id=${ownerId} order by id desc`,
      q`select payload from v05.rules_state where owner_id=${ownerId}`,
      q`select path,content_sha256,body from v05.private_objects where owner_id=${ownerId}`,
      q`select invitation_id,event_type,payload_hash from v05.events where owner_id=${ownerId} order by id`,
      q`select id,invitation_id,receipt_sha256,pdf_sha256,exact_snapshot from v05.contracts where owner_id=${ownerId}`
    ]);
    const pdfs = new Map(objects.map(row => [row.path,row]));
    const eventMap = new Map();
    for (const row of events) {
      const id = hex(row.invitation_id);
      if (!eventMap.has(id)) eventMap.set(id, []);
      eventMap.get(id).push(row);
    }
    const contractMap = new Map(contracts.map(row => [hex(row.invitation_id),row]));
    const hydrated = invitations.map(row => {
      const invitation = { ...unpack(row.payload), id: hex(row.id) };
      const recorded = eventMap.get(invitation.id) || [];
      const timeline = invitation.events || [];
      if (recorded.length !== timeline.length || recorded.some((event,index) => event.event_type !== timeline[index].type || event.payload_hash !== eventHash(timeline[index]))) throw Error('Journal des événements absent ou altéré.');
      const contract = contractMap.get(invitation.id);
      if (!!contract !== !!invitation.signed) throw Error('Contrat signé absent ou incohérent.');
      if (invitation.signed) {
        if (hex(contract.id) !== invitation.signed.id || contract.receipt_sha256 !== invitation.signed.sha256 || contract.pdf_sha256 !== invitation.signed.pdfSha256 ||
          !isDeepStrictEqual(contract.exact_snapshot, { acceptance:invitation.acceptance, signed:invitation.signed })) throw Error('Contrat signé altéré.');
        const pdf = pdfs.get(`pdf/${invitation.id}`);
        if (!pdf || sha(pdf.body) !== pdf.content_sha256 || pdf.content_sha256 !== invitation.signed.pdfSha256) throw Error('PDF signé absent ou altéré.');
        invitation.signed = { ...invitation.signed, pdfBase64: pdf.body.toString('base64') };
      }
      return invitation;
    });
    return {
      bookings: bookings.map(row => ({ ...unpack(row.payload), id: hex(row.id) })),
      invitations: hydrated,
      rules: rules[0] ? unpack(rules[0].payload) : empty().rules
    };
  }
  async function saveData(data) {
    const q = db();
    for (const property of properties) await q`insert into v05.properties(id, owner_id, name) values (${property.id}, ${ownerId}, ${property.name}) on conflict (id) do nothing`;
    for (const booking of data.bookings) {
      await q`insert into v05.bookings(id,owner_id,property_id,reference,arrival,departure,status,payload)
        values (${uuid(booking.id)},${ownerId},${booking.propertyId},${booking.reference},${booking.arrival},${booking.departure},${booking.status},${q.json({raw:JSON.stringify(booking)})})
        on conflict (id) do update set property_id=excluded.property_id,reference=excluded.reference,arrival=excluded.arrival,departure=excluded.departure,status=excluded.status,payload=excluded.payload`;
    }
    for (const invitation of data.invitations) {
      const booking = data.bookings.find(b => b.id === invitation.bookingId);
      if (!booking) throw Error('Invitation sans réservation.');
      const stored = structuredClone(invitation);
      const pdf = stored.signed?.pdfBase64;
      if (pdf) delete stored.signed.pdfBase64;
      await q`insert into v05.invitations(id,booking_id,owner_id,property_id,token_hash,code_hash,expires_at,revoked_at,payload)
        values (${uuid(invitation.id)},${uuid(invitation.bookingId)},${ownerId},${booking.propertyId},${invitation.tokenHash},${invitation.codeHash},${invitation.expiresAt},${invitation.revokedAt||null},${q.json({raw:JSON.stringify(stored),...(stored.signed?{signed:stored.signed}:{})})})
        on conflict (id) do update set expires_at=excluded.expires_at,revoked_at=excluded.revoked_at,payload=excluded.payload`;
      const [{ count: persistedEvents }] = await q`select count(*)::int as count from v05.events where invitation_id=${uuid(invitation.id)} and owner_id=${ownerId}`;
      if (persistedEvents > (invitation.events||[]).length) throw Error('Journal des événements incohérent.');
      for (const event of (invitation.events||[]).slice(persistedEvents)) {
        await q`insert into v05.events(invitation_id,owner_id,property_id,event_type,occurred_at,payload_hash)
          values (${uuid(invitation.id)},${ownerId},${booking.propertyId},${event.type},${event.at},${eventHash(event)})`;
      }
      if (invitation.signed) {
        const signed = invitation.signed;
        if (pdf) await q`insert into v05.private_objects(owner_id,path,content_sha256,body) values (${ownerId},${`pdf/${invitation.id}`},${signed.pdfSha256},${Buffer.from(pdf,'base64')}) on conflict (owner_id,path) do nothing`;
        await q`insert into v05.contracts(id,invitation_id,owner_id,property_id,reference,signed_at,receipt_sha256,pdf_sha256,pdf_object_path,proof_object_path,exact_snapshot)
          values (${uuid(signed.id)},${uuid(invitation.id)},${ownerId},${booking.propertyId},${`CONTRAT-${booking.reference}-${signed.id.toUpperCase()}`},${signed.signedAt},${signed.sha256},${signed.pdfSha256},${`pdf/${invitation.id}`},${`proof/${invitation.id}`},${q.json({acceptance:invitation.acceptance,signed:stored.signed})})
          on conflict (id) do nothing`;
      }
    }
    await q`insert into v05.rules_state(owner_id,payload) values (${ownerId},${q.json({raw:JSON.stringify(data.rules)})}) on conflict (owner_id) do update set payload=excluded.payload`;
  }
  async function serialized(action) {
    return sql.begin(async tx => {
      await tx`select pg_advisory_xact_lock(hashtext(${ownerId}))`;
      return context.run(tx, () => action(tx));
    });
  }
  async function assertSafeRole() {
    const [role] = await sql`select r.rolsuper, r.rolbypassrls,
      pg_has_role(current_user, c.relowner, 'member') as owns_v05_tables
      from pg_roles r cross join pg_class c join pg_namespace n on n.oid=c.relnamespace
      where r.rolname=current_user and n.nspname='v05' and c.relname='bookings'`;
    if (!role || role.rolsuper || role.rolbypassrls || role.owns_v05_tables) {
      throw Error('Le serveur V05 exige un rôle PostgreSQL applicatif sans privilège de propriétaire ni BYPASSRLS.');
    }
  }
  async function close() { await sql.end(); }
  return { sql, readData, saveData, serialized, assertSafeRole, close };
}
