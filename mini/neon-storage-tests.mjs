import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { passwordDigest, totpCode } from './owner-auth.mjs';
import { exportEncryptedPostgresBackup, restoreEncryptedPostgresBackupToEmpty } from './postgres-backup.mjs';
import { PNG } from 'pngjs';
import { createHash } from 'node:crypto';
import { verifyEvidenceArchive } from './evidence-archive.mjs';

const ownerId='05000000-0000-4000-8000-000000000005';
const password='MotDePasseFictif-PourTests-Uniquement';
const totpSecret='JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const salt='11223344556677889900aabbccddeeff';
const passwordRecord=`scrypt:${salt}:${passwordDigest(password,salt)}`;
const sample={propertyId:'harhoura',source:'direct',firstName:'Amina',lastName:'Fictive',phone:'+212600000000',email:'amina@example.invalid',arrival:'2027-05-10',departure:'2027-05-13',adults:1,children:0,totalMad:1500,depositMad:0,cancellation:'Conditions fictives.',status:'confirmed'};

function docker(args,input='') {
  const result=spawnSync('docker',args,{input,encoding:'utf8',maxBuffer:2_000_000});
  if(result.error)throw result.error;
  assert.equal(result.status,0,result.stderr.slice(0,700));
  return result.stdout.trim();
}

test('PostgreSQL V05 : réservation et invitation persistent après redémarrage du serveur',async t=>{
  if(process.env.V05_POSTGRES_TEST!=='1'){t.skip('Exécuter avec V05_POSTGRES_TEST=1');return}
  const container=`v05-storetest-${process.pid}-${Date.now()}`;
  docker(['run','--rm','-d','--tmpfs','/var/lib/postgresql/data:rw,nosuid,size=1g','-e','POSTGRES_HOST_AUTH_METHOD=trust','-p','127.0.0.1::5432','--name',container,'postgres:17-alpine']);
  t.after(()=>{try{docker(['stop','--time','1',container])}catch{}});
  let ready=false;
  for(let i=0;i<100;i++){
    const logs=docker(['logs',container]);
    if(logs.includes('PostgreSQL init process complete; ready for start up.') &&
      spawnSync('docker',['exec',container,'psql','-U','postgres','-tA','-c','select 1'],{encoding:'utf8'}).status===0){ready=true;break}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(ready,'PostgreSQL doit démarrer.');
  const first=await readFile(new URL('../neon/migrations/202612190001_v05_closed.sql',import.meta.url),'utf8');
  const second=await readFile(new URL('../supabase/migrations/202612190002_v05_booking_overlap.sql',import.meta.url),'utf8');
  const third=await readFile(new URL('../neon/migrations/202612190003_v05_runtime.sql',import.meta.url),'utf8');
  const fourth=await readFile(new URL('../neon/migrations/202612190004_v05_owner_sessions.sql',import.meta.url),'utf8');
  const fifth=await readFile(new URL('../neon/migrations/202612190005_v05_runtime_role.sql',import.meta.url),'utf8');
  const sixth=await readFile(new URL('../neon/migrations/202612190006_v05_signed_lock.sql',import.meta.url),'utf8');
  docker(['exec','-i',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1'],`${first}\n${second}\n${third}\n${fourth}\n${fifth}\n${sixth}\nalter role v05_runtime login;`);
  assert.equal(docker(['exec',container,'psql','-U','postgres','-tA','-c',"select rolcanlogin from pg_roles where rolname='v05_runtime'"]),'t');
  assert.equal(docker(['exec',container,'psql','-U','v05_runtime','-d','postgres','-tA','-c','select v05.runtime_owner_id()']),ownerId);
  const wrongOwner=spawnSync('docker',['exec',container,'psql','-U','v05_runtime','-d','postgres','-v','ON_ERROR_STOP=1','-c',"insert into v05.properties(id,owner_id,name) values ('harhoura','11111111-1111-4111-8111-111111111111','Autre logement fictif')"],{encoding:'utf8'});
  assert.match(wrongOwner.stderr,/row-level security policy/i);
  const guarded=docker(['exec',container,'psql','-U','postgres','-tA','-c',"select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='v05' and c.relname in ('bookings','private_objects','owner_sessions') and c.relrowsecurity"]);
  assert.equal(guarded,'3');
  const mapped=docker(['port',container,'5432/tcp']);
  const dbPort=Number(mapped.match(/:(\d+)$/)?.[1]);assert.ok(dbPort>0);
  const databaseUrl=`postgres://v05_runtime@127.0.0.1:${dbPort}/postgres`;
  const port=52000+Math.floor(Math.random()*1000);
  const origin=`http://127.0.0.1:${port}`;
  let child;
  async function start(){
    child=spawn(process.execPath,['mini/server.mjs'],{cwd:new URL('..',import.meta.url).pathname,env:{...process.env,V05_MINI_STATIC:'1',V05_MINI_PORT:String(port),V05_DATABASE_URL:databaseUrl,V05_OWNER_ID:ownerId,V05_OWNER_AUTH:'1',V05_OWNER_PASSWORD_SCRYPT:passwordRecord,V05_OWNER_TOTP_BASE32:totpSecret},stdio:['ignore','ignore','pipe']});
    let stderr='';child.stderr.on('data',chunk=>stderr+=chunk.toString());
    for(let i=0;i<100;i++){try{if((await fetch(`${origin}/api/mini/health`)).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}
    throw Error(`Serveur V05 indisponible. ${stderr.slice(0,1200)}`);
  }
  async function stop(){if(!child)return;const old=child;child=null;old.kill('SIGTERM');await Promise.race([new Promise(resolve=>old.once('exit',resolve)),new Promise((_,reject)=>setTimeout(()=>reject(Error('Arrêt du serveur expiré.')),5000))]);}
  t.after(stop);
  async function call(path,method='GET',payload,cookie=''){
    const res=await fetch(`${origin}/api/mini${path}`,{method,headers:{...(payload?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{})},body:payload?JSON.stringify(payload):undefined});
    return {status:res.status,body:await res.json(),cookie:res.headers.get('set-cookie')};
  }
  await start();
  assert.equal((await call('')).status,401);
  const login=await call('/owner/login','POST',{password,code:totpCode(totpSecret)});
  assert.equal(login.status,200);
  const cookie=login.cookie.split(';')[0];
  const quick=await call('/checkin-links','POST',{propertyId:'marchica',source:'booking',firstName:'Nadia',arrival:'2027-06-10',departure:'2027-06-12'},cookie);
  assert.equal(quick.status,201,JSON.stringify(quick.body));
  assert.equal(quick.body.booking.adults,null);
  assert.equal((await call('/open','POST',{token:quick.body.token})).status,200);
  const created=await call('/bookings','POST',sample,cookie);
  assert.equal(created.status,201,JSON.stringify(created.body));
  const id=created.body.booking.id;
  assert.equal((await call('/bookings','POST',{...sample,firstName:'Autre',arrival:'2027-05-11',departure:'2027-05-14'},cookie)).status,400);
  const invite=await call('/invitations','POST',{bookingId:id,hours:24},cookie);
  assert.equal(invite.status,201,JSON.stringify(invite.body));
  assert.equal((await call('/open','POST',{token:invite.body.token,code:invite.body.code})).status,200);
  const inviteUuid=invite.body.invitation.id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5');
  const eventCount=docker(['exec',container,'psql','-U','postgres','-tA','-c',`select count(*) from v05.events where invitation_id='${inviteUuid}'`]);
  assert.ok(Number(eventCount)>0,'Ouverture enregistrée dans le journal SQL append-only.');
  const alteredEvent=spawnSync('docker',['exec',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-c',`update v05.events set event_type='altered' where invitation_id='${inviteUuid}'`],{encoding:'utf8'});
  assert.match(alteredEvent.stderr,/Journal immuable/);
  const guest={groupTravel:'solo',childrenOwn:'',primary:{firstName:'Amina',lastName:'Fictive',nationality:'Marocaine',birthDate:'1990-05-02',residenceCountry:'Maroc',residenceCity:'Rabat',phone:'+212600000000',email:'amina@example.invalid',documentType:'cin'},adults:[],children:[]};
  const inviteAuth={token:invite.body.token,code:invite.body.code};
  assert.equal((await call('/guest/complete','POST',{...inviteAuth,guest,lang:'fr'})).status,200);
  const context=await call('/guest/context','POST',{...inviteAuth,lang:'fr'});
  const checks=Object.fromEntries(['accuracy','houseRules','noParties','neighbors','noSmoking','noVisitors','pool','cameras','reportIssues','damage','contract'].map(key=>[key,true]));
  const accepted=await call('/guest/accept','POST',{...inviteAuth,lang:'fr',ruleId:context.body.rules.id,checks});
  assert.equal(accepted.status,200,JSON.stringify(accepted.body));
  const png=new PNG({width:220,height:80});png.data.fill(255);
  for(let x=30;x<180;x++)for(let y=20;y<55;y++)if(Math.abs(y-(20+Math.floor((x-30)/5)))<3){const n=(y*220+x)*4;png.data[n]=20;png.data[n+1]=30;png.data[n+2]=40;}
  const signature='data:image/png;base64,'+PNG.sync.write(png).toString('base64');
  const intentResult=await call('/guest/prepare-sign','POST',{...inviteAuth,signature,signer:'Amina Fictive',contentSha256:accepted.body.acceptance.contentSha256,generalChecks:{identityDeclared:true,contractRead:true,rulesRead:true},electronicConsent:true});
  assert.equal(intentResult.status,200,JSON.stringify(intentResult.body));
  const intent=intentResult.body.intent;
  const confirmed=await call('/guest/sign','POST',{...inviteAuth,signature,signer:'Amina Fictive',intentId:intent.id,contentSha256:intent.contentSha256,confirm:true});
  assert.equal(confirmed.status,201,JSON.stringify(confirmed.body));
  const updateBooking=spawnSync('docker',['exec',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-c',`update v05.bookings set status='cancelled' where id='${id}'`],{encoding:'utf8'});
  assert.match(updateBooking.stderr,/Séjour signé immuable/);
  const updateDossier=spawnSync('docker',['exec',container,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-c',`update v05.invitations set revoked_at=now() where id='${inviteUuid}'`],{encoding:'utf8'});
  assert.match(updateDossier.stderr,/Dossier signé immuable/);
  await stop();
  await start();
  assert.equal((await call('/owner/session','GET',undefined,cookie)).body.authenticated,true,'Session PostgreSQL conservée après redémarrage.');
  assert.equal((await call('/owner/logout','POST',{},cookie)).status,200);
  assert.equal((await call('', 'GET',undefined,cookie)).status,401,'Déconnexion révoque la session en base.');
  assert.equal((await call('/owner/login','POST',{password,code:'000000'})).status,403,'TOTP incorrect refusé.');
  await new Promise(r=>setTimeout(r,2200));
  const relogin=await call('/owner/login','POST',{password,code:totpCode(totpSecret)});
  assert.equal(relogin.status,200);
  const after=await call('', 'GET',undefined,relogin.cookie.split(';')[0]);
  assert.equal(after.status,200,JSON.stringify(after.body));
  assert.equal(after.body.bookings.filter(b=>b.id===id).length,1);
  assert.equal(after.body.invitations.filter(i=>i.id===invite.body.invitation.id).length,1);
  assert.equal(after.body.bookings.find(b=>b.id===quick.body.booking.id).adults,null);
  assert.equal(after.body.invitations.filter(i=>i.id===quick.body.invitation.id).length,1);
  const evidence=await call(`/evidence/${invite.body.invitation.id}/check`,'GET',undefined,relogin.cookie.split(';')[0]);
  assert.equal(evidence.status,200,JSON.stringify(evidence.body));
  assert.equal(evidence.body.valid,true);
  const pdfResponse=await fetch(`${origin}/api/mini/evidence/${invite.body.invitation.id}/pdf`,{headers:{Cookie:relogin.cookie.split(';')[0]}});
  assert.equal(pdfResponse.status,200);
  const pdfBytes=Buffer.from(await pdfResponse.arrayBuffer());
  assert.equal(pdfBytes.subarray(0,5).toString(),'%PDF-');
  assert.equal(createHash('sha256').update(pdfBytes).digest('hex'),evidence.body.pdfSha256);
  const bundleResponse=await fetch(`${origin}/api/mini/evidence/${invite.body.invitation.id}/bundle`,{headers:{Cookie:relogin.cookie.split(';')[0]}});
  assert.equal(bundleResponse.status,200);
  const bundleBytes=Buffer.from(await bundleResponse.arrayBuffer());
  assert.equal(createHash('sha256').update(bundleBytes).digest('hex'),bundleResponse.headers.get('x-evidence-sha256'));
  assert.equal(verifyEvidenceArchive(bundleBytes,evidence.body.pdfSha256).records,1);
  const storedObject=docker(['exec',container,'psql','-U','v05_runtime','-d','postgres','-tA','-c',`select content_sha256 from v05.private_objects where path='pdf/${invite.body.invitation.id}'`]);
  assert.equal(storedObject,evidence.body.pdfSha256);
  const sqlCount=docker(['exec',container,'psql','-U','postgres','-tA','-c',`select count(*) from v05.bookings where id='${id}'`]);
  assert.equal(sqlCount,'1');
  const phrase='Phrase synthétique longue pour sauvegarde du test V05';
  const archive=await exportEncryptedPostgresBackup({databaseUrl,ownerId,passphrase:phrase});
  assert.equal(archive.includes(Buffer.from('Amina')),false,'Archive chiffrée sans nom en clair.');
  docker(['exec',container,'psql','-U','postgres','-c','create database v05_restore_test']);
  docker(['exec','-i',container,'psql','-U','postgres','-d','v05_restore_test','-v','ON_ERROR_STOP=1'],`${first}\n${second}\n${third}\n${fourth}\n${fifth}\n${sixth}`);
  const restoreUrl=`postgres://v05_runtime@127.0.0.1:${dbPort}/v05_restore_test`;
  await assert.rejects(restoreEncryptedPostgresBackupToEmpty({databaseUrl:restoreUrl,ownerId,archive,passphrase:'Autre phrase synthétique longue et incorrecte'}));
  await assert.rejects(restoreEncryptedPostgresBackupToEmpty({databaseUrl:restoreUrl,ownerId:'11111111-1111-4111-8111-111111111111',archive,passphrase:phrase}),/autre propriétaire/);
  const result=await restoreEncryptedPostgresBackupToEmpty({databaseUrl:restoreUrl,ownerId,archive,passphrase:phrase});
  assert.equal(result.bookings,2);
  assert.equal(result.invitations,2);
  await assert.rejects(restoreEncryptedPostgresBackupToEmpty({databaseUrl:restoreUrl,ownerId,archive,passphrase:phrase}),/base cible non vide/);
});
