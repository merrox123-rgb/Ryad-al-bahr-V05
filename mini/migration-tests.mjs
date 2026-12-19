import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const ownerId='11111111-1111-4111-8111-111111111111';
const otherId='22222222-2222-4222-8222-222222222222';
const bookingId='33333333-3333-4333-8333-333333333333';
const invitationId='44444444-4444-4444-8444-444444444444';
const contractId='55555555-5555-4555-8555-555555555555';
const hash='a'.repeat(64);

test('migration V05 : lecture AAL2 du propriétaire, refus anon et contrat immuable',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create role authenticated; create role anon; create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('aal',current_setting('request.jwt.claim.aal', true)) $$;`);
    await db.exec(await readFile(new URL('../supabase/migrations/202612190001_v05_secure.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../supabase/migrations/202612190002_v05_booking_overlap.sql',import.meta.url),'utf8'));
    await db.query('insert into v05.properties(id,owner_id,name) values ($1,$2,$3)',['harhoura',ownerId,'Harhoura fictif']);
    await db.query(`insert into v05.bookings(id,owner_id,property_id,reference,arrival,departure,status,payload) values ($1,$2,'harhoura','FICTIF-1','2027-01-10','2027-01-12','confirmed','{}')`,[bookingId,ownerId]);
    await db.query(`insert into v05.invitations(id,booking_id,owner_id,property_id,token_hash,code_hash,expires_at,payload) values ($1,$2,$3,'harhoura',$4,$4,'2027-01-09','{}')`,[invitationId,bookingId,ownerId,hash]);
    await db.query(`insert into v05.contracts(id,invitation_id,owner_id,property_id,reference,signed_at,receipt_sha256,pdf_sha256,pdf_object_path,proof_object_path,exact_snapshot) values ($1,$2,$3,'harhoura','CONTRAT-FICTIF-1',now(),$4,$4,'fictif.pdf','fictif.tar.gz','{}')`,[contractId,invitationId,ownerId,hash]);
    await assert.rejects(db.query("update v05.contracts set reference='ALTERE' where id=$1",[contractId]),/Contrat signé immuable/);
    await db.exec(`select set_config('request.jwt.claim.sub','${ownerId}',false); select set_config('request.jwt.claim.aal','aal1',false); set role authenticated;`);
    assert.equal((await db.query('select id from v05.bookings')).rows.length,0);
    await db.exec("select set_config('request.jwt.claim.aal','aal2',false)");
    assert.equal((await db.query('select id from v05.bookings')).rows.length,1);
    await db.exec(`select set_config('request.jwt.claim.sub','${otherId}',false)`);
    assert.equal((await db.query('select id from v05.bookings')).rows.length,0);
    await db.exec('reset role; set role anon;');
    await assert.rejects(db.query('select id from v05.bookings'),/permission denied/);
  } finally { await db.close(); }
});

test('migration V05 : chevauchements refusés par logement, départ jointif et annulation autorisés',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create role authenticated; create role anon; create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;`);
    await db.exec(await readFile(new URL('../supabase/migrations/202612190001_v05_secure.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../supabase/migrations/202612190002_v05_booking_overlap.sql',import.meta.url),'utf8'));
    await db.query('insert into v05.properties(id,owner_id,name) values ($1,$2,$3),($4,$2,$5)', ['harhoura',ownerId,'Harhoura fictif','marchica','Marchica fictif']);
    const put=(id,property,arrival,departure,status='confirmed')=>db.query(
      'insert into v05.bookings(id,owner_id,property_id,reference,arrival,departure,status,payload) values ($1,$2,$3,$4,$5,$6,$7,$8)',
      [id,ownerId,property,`FICTIF-${id}`,arrival,departure,status,{}]);
    await put('10000000-0000-4000-8000-000000000001','harhoura','2027-06-10','2027-06-13');
    await assert.rejects(put('20000000-0000-4000-8000-000000000002','harhoura','2027-06-12','2027-06-15'),/Réservations actives chevauchantes/);
    await put('30000000-0000-4000-8000-000000000003','harhoura','2027-06-13','2027-06-15');
    await put('40000000-0000-4000-8000-000000000004','marchica','2027-06-12','2027-06-15');
    const cancelled='50000000-0000-4000-8000-000000000005';
    await put(cancelled,'harhoura','2027-06-12','2027-06-15','cancelled');
    await assert.rejects(db.query("update v05.bookings set status='confirmed' where id=$1",[cancelled]),/Réservations actives chevauchantes/);
  } finally { await db.close(); }
});
