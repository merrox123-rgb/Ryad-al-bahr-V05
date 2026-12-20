import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

function docker(args,input='') {
  const result=spawnSync('docker',args,{input,encoding:'utf8',maxBuffer:2_000_000});
  if(result.error)throw result.error;
  return result;
}
function psql(container,sql,ok=true) {
  const result=docker(['exec','-i',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-tA'],sql);
  if(ok)assert.equal(result.status,0,`${result.stderr.slice(0,600)}\n${docker(['logs','--tail','20',container]).stderr.slice(0,1200)}`);
  else assert.notEqual(result.status,0,'La requête interdite aurait dû être rejetée.');
  return result;
}

test('PostgreSQL réel : migrations V05, chevauchements et contrats immuables',async t=>{
  if(process.env.V05_POSTGRES_TEST!=='1'){t.skip('Exécuter avec V05_POSTGRES_TEST=1');return}
  const container=`v05-pgtest-${process.pid}-${Date.now()}`;
  const started=docker(['run','--rm','-d','--network','none','--tmpfs','/var/lib/postgresql/data:rw,nosuid,size=1g','-e','POSTGRES_HOST_AUTH_METHOD=trust','--name',container,'postgres:17-alpine']);
  assert.equal(started.status,0,started.stderr.slice(0,600));
  t.after(()=>{docker(['stop','--time','1',container])});
  let ready=false;
  for(let i=0;i<100;i++){
    const logs=docker(['logs',container]);
    if((logs.stdout+logs.stderr).includes('PostgreSQL init process complete; ready for start up.') &&
      docker(['exec',container,'psql','-U','postgres','-tA','-c','select 1']).status===0){ready=true;break}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(ready,'PostgreSQL de test doit démarrer.');
  const neon=process.env.V05_SQL_FLAVOR==='neon';
  const setup=neon ? 'create role visitor;' : `create role authenticated; create role anon; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;`;
  const first=await readFile(new URL(neon?'../neon/migrations/202612190001_v05_closed.sql':'../supabase/migrations/202612190001_v05_secure.sql',import.meta.url),'utf8');
  const second=await readFile(new URL('../supabase/migrations/202612190002_v05_booking_overlap.sql',import.meta.url),'utf8');
  psql(container,setup+'\n'+first+'\n'+second);
  const owner='11111111-1111-4111-8111-111111111111';
  const booking=(id,property,arrival,departure,status='confirmed')=>`insert into v05.bookings(id,owner_id,property_id,reference,arrival,departure,status,payload) values ('${id}','${owner}','${property}','FICTIF-${id.slice(0,8)}','${arrival}','${departure}','${status}','{}');`;
  psql(container,`insert into v05.properties(id,owner_id,name) values ('harhoura','${owner}','Fictif H'),('marchica','${owner}','Fictif M');`);
  psql(container,booking('10000000-0000-4000-8000-000000000001','harhoura','2027-06-10','2027-06-13'));
  assert.match(psql(container,booking('20000000-0000-4000-8000-000000000002','harhoura','2027-06-12','2027-06-15'),false).stderr,/Réservations actives chevauchantes/);
  psql(container,booking('30000000-0000-4000-8000-000000000003','harhoura','2027-06-13','2027-06-15'));
  psql(container,booking('40000000-0000-4000-8000-000000000004','marchica','2027-06-12','2027-06-15'));
  psql(container,booking('50000000-0000-4000-8000-000000000005','harhoura','2027-06-12','2027-06-15','cancelled'));
  assert.match(psql(container,"update v05.bookings set status='confirmed' where id='50000000-0000-4000-8000-000000000005'",false).stderr,/Réservations actives chevauchantes/);
  psql(container,`insert into v05.invitations(id,booking_id,owner_id,property_id,token_hash,code_hash,expires_at,payload)
    values ('60000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','${owner}','harhoura',repeat('a',64),repeat('b',64),now()+interval '1 day','{}');
    insert into v05.contracts(id,invitation_id,owner_id,property_id,reference,signed_at,receipt_sha256,pdf_sha256,pdf_object_path,proof_object_path,exact_snapshot)
    values ('70000000-0000-4000-8000-000000000007','60000000-0000-4000-8000-000000000006','${owner}','harhoura','CONTRAT-FICTIF',now(),repeat('c',64),repeat('d',64),'fictif.pdf','fictif.tar.gz','{}');`);
  assert.match(psql(container,"update v05.contracts set reference='ALTERE' where id='70000000-0000-4000-8000-000000000007'",false).stderr,/Contrat signé immuable/);
  assert.match(psql(container,"delete from v05.contracts where id='70000000-0000-4000-8000-000000000007'",false).stderr,/Contrat signé immuable/);
  psql(container,`insert into v05.events(invitation_id,owner_id,property_id,event_type,payload_hash)
    values ('60000000-0000-4000-8000-000000000006','${owner}','harhoura','fictitious_test',repeat('e',64));`);
  assert.match(psql(container,"update v05.events set event_type='ALTERE'",false).stderr,/Journal immuable/);
  assert.match(psql(container,"delete from v05.events",false).stderr,/Journal immuable/);
  assert.match(psql(container,`insert into v05.invitations(id,booking_id,owner_id,property_id,token_hash,code_hash,expires_at,payload)
    values ('80000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000001','${owner}','marchica',repeat('f',64),repeat('a',64),now()+interval '1 day','{}')`,false).stderr,/foreign key constraint/);
  if(neon) assert.match(psql(container,'set role visitor; select id from v05.bookings;',false).stderr,/permission denied/);
});
