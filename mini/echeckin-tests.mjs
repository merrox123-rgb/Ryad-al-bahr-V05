import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBooking, createInvitation, createQuickBooking, validateQuickBooking, verifyInvitation } from './domain.mjs';
import { primaryIssues, companionIssues, validateGuest, groupIssues, marriagePolicy, groupSummary } from './guest.mjs';
import { contractFor } from './agreement.mjs';

const sample = { propertyId:'harhoura',source:'direct',firstName:'Test',lastName:'Fictif',phone:'+212600000000',email:'test@example.invalid',arrival:'2027-07-10',departure:'2027-07-12',adults:2,children:1,totalMad:1000,depositMad:0,cancellation:'Conditions fictives.',status:'confirmed' };
const guest = { groupTravel:'solo',childrenOwn:'',primary:{firstName:'Test',lastName:'Fictif',nationality:'Marocaine',birthDate:'1990-01-02',residenceCountry:'Maroc',residenceCity:'',phone:'+212 600 000 000',email:'',documentType:'cin'},adults:[],children:[] };

test('composition : nationalités des deux adultes et filiation explicitement déclarée',()=>{
  const couple={...guest,groupTravel:'couple',adults:[{firstName:'Autre',lastName:'Test',nationality:'Marocaine',email:'',signatureRequired:false}]};
  assert.equal(marriagePolicy(couple),'required_demo');
  assert.equal(marriagePolicy({...couple,adults:[{...couple.adults[0],nationality:'Française'}]}),'not_requested');
  assert.equal(marriagePolicy({...couple,primary:{...couple.primary,nationality:'British'}}),'not_requested');
  assert.equal(marriagePolicy({...couple,primary:{...couple.primary,nationality:'English'},adults:[{...couple.adults[0],nationality:'Française'}]}),'not_requested');
  assert.equal(marriagePolicy({...couple,adults:[{...couple.adults[0],nationality:''}]}),'undetermined');
  assert.equal(companionIssues(couple,sample)['adults.0.nationality'],undefined);
  assert.equal(companionIssues({...couple,adults:[{...couple.adults[0],nationality:''}]},sample)['adults.0.nationality'],'required');
  const family={...couple,groupTravel:'family',childrenOwn:'yes',children:[{firstName:'Enfant'}]};
  assert.equal(marriagePolicy(family),'optional_demo');
  assert.equal(marriagePolicy({...family,childrenOwn:'no'}),'undetermined');
  assert.equal(marriagePolicy({...family,childrenOwn:'unsure'}),'undetermined');
  assert.equal(groupIssues({...family,childrenOwn:''}).childrenOwn,'required');
  assert.equal(marriagePolicy({...family,groupTravel:'friends'}),'not_requested');
  assert.equal(marriagePolicy({...guest,groupTravel:'solo'}),'not_requested');
  assert.equal(groupIssues({...guest,groupTravel:''}).groupTravel,'required');
  assert.equal(groupIssues({...guest,groupTravel:'couple'}).groupTravel,'composition');
  assert.equal(groupSummary(couple).certificateReceived,false);
  assert.deepEqual(groupSummary({primary:guest.primary,adults:[],children:[]}),{composition:'legacy',certificatePolicy:'undetermined',certificateReceived:false});
  assert.throws(()=>validateGuest({...couple,marriageCertificate:'data:application/pdf;base64,AA=='},sample),/désactivé/);
});

test('capacités, champs facultatifs, documents et anciens liens',()=>{
  assert.doesNotThrow(()=>createBooking({...sample,adults:4,children:1},[]));
  assert.throws(()=>createBooking({...sample,adults:5,children:1},[]),/Capacité/);
  assert.doesNotThrow(()=>createBooking({...sample,propertyId:'marchica',adults:3,children:1},[]));
  assert.throws(()=>createBooking({...sample,propertyId:'marchica',adults:4,children:1},[]),/Capacité/);
  const booking=createBooking(sample,[]);
  assert.deepEqual(primaryIssues(guest.primary),{});
  for (const key of ['firstName','lastName','nationality','birthDate','residenceCountry','phone','documentType']) assert.equal(primaryIssues({...guest.primary,[key]:''})[`primary.${key}`],'required');
  assert.equal(primaryIssues({...guest.primary,phone:'0600000000'})['primary.phone'],'phone');
  assert.equal(primaryIssues({...guest.primary,email:'wrong'})['primary.email'],'email');
  assert.equal(primaryIssues({...guest.primary,documentType:'other'})['primary.documentType'],'documentType');
  assert.deepEqual(validateGuest(guest,booking),guest);
  assert.throws(()=>validateGuest({...guest,adults:Array.from({length:5},()=>({firstName:'F',lastName:'F'}))},booking),e=>e.stage===1&&e.fields.occupants==='occupants');
  assert.throws(()=>validateGuest({...guest,documentFile:'synthetic.pdf'},booking),/désactivé/);
  const {invitation,token}=createInvitation(booking,24,new Date('2027-01-01T00:00:00Z'));
  assert.equal(verifyInvitation(invitation,token,'',new Date('2027-01-01T01:00:00Z')),true);
  assert.equal(verifyInvitation(invitation,token,'',new Date('2027-01-02T01:00:00Z')),false);
  const legacy={...invitation,accessMode:undefined,codeHash:createHash('sha256').update('123456').digest('hex')};
  assert.equal(verifyInvitation(legacy,token,'',new Date('2027-01-01T01:00:00Z')),false);
  assert.equal(verifyInvitation(legacy,token,'123456',new Date('2027-01-01T01:00:00Z')),true);
});

test('création rapide : cinq champs, provenance, disponibilité et contrat sans montant inventé',()=>{
  const input={propertyId:'harhoura',source:'booking',firstName:'  Salma  ',arrival:'2027-08-10',departure:'2027-08-14'};
  const booking=createQuickBooking(input,[]);
  assert.equal(booking.firstName,'Salma');assert.equal(booking.lastName,'');assert.equal(booking.adults,null);assert.equal(booking.totalMad,null);
  assert.equal(booking.quickCheckin,true);assert.ok(booking.reference.startsWith('RAB-'));
  for(const lang of ['fr','en','ar']){
    const contract=contractFor({...booking,adults:1,children:0},{primary:{firstName:'Nadia',lastName:'Fictive'}},{name:'Ryad Al Bahr',place:'Harhoura'},lang);
    assert.ok(contract.text.every(line=>!line.includes('null')&&!line.includes('undefined')));
    assert.ok(contract.text.some(line=>line.includes({fr:'non renseigné',en:'not specified',ar:'غير مذكور'}[lang])));
  }
  assert.throws(()=>createQuickBooking(input,[booking]),/déjà réservé/);
  assert.doesNotThrow(()=>createQuickBooking({...input,propertyId:'marchica'},[booking]));
  assert.doesNotThrow(()=>createQuickBooking({...input,arrival:booking.departure,departure:'2027-08-16'},[booking]));
  for(const key of ['propertyId','source','firstName','arrival','departure'])assert.throws(()=>validateQuickBooking({...input,[key]:''},[]));
  assert.throws(()=>validateQuickBooking({...input,source:'unknown'},[]),/Provenance/);
});

test('API : lien direct, compteurs côté serveur et persistance fictive',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'v05-echeckin-'));const port=48000+Math.floor(Math.random()*1000);const origin=`http://127.0.0.1:${port}`;
  const child=spawn(process.execPath,['mini/server.mjs'],{cwd:join(import.meta.dirname,'..'),env:{...process.env,V05_MINI_HOST:'127.0.0.1',V05_MINI_PORT:String(port),V05_MINI_DATA_PATH:join(dir,'data.json')},stdio:'ignore'});
  t.after(async()=>{child.kill('SIGINT');await rm(dir,{recursive:true,force:true})});
  for(let i=0;i<200;i++){try{if((await fetch(`${origin}/api/mini/health`)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  async function req(path,body,method='POST'){const r=await fetch(`${origin}/api/mini/${path}`,{method,headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}}
  const booking=(await req('bookings',sample)).data.booking;
  const quickInput={propertyId:'marchica',source:'other',firstName:'Nadia',arrival:'2027-08-10',departure:'2027-08-12'};
  const quick=await req('checkin-links',quickInput);
  assert.equal(quick.status,201);assert.equal(quick.data.code,null);assert.equal(quick.data.booking.lastName,'');
  assert.equal(quick.data.booking.adults,null);assert.equal(quick.data.invitation.status,'prepared');
  assert.equal('tokenHash' in quick.data.invitation,false);
  const before=JSON.parse(await readFile(join(dir,'data.json'),'utf8'));
  assert.equal(before.bookings.length,2);assert.equal(before.invitations.length,1);
  assert.equal((await req('checkin-links',quickInput)).status,400);
  const after=JSON.parse(await readFile(join(dir,'data.json'),'utf8'));
  assert.equal(after.bookings.length,2);assert.equal(after.invitations.length,1);
  assert.equal((await req('open',{token:quick.data.token})).data.booking.reference,quick.data.booking.reference);
  assert.equal((await req('guest/complete',{token:quick.data.token,guest:{...guest,primary:{...guest.primary,firstName:'Nadia'}}})).status,200);
  assert.equal((await req('open',{token:quick.data.token})).data.booking.adults,1);
  const ownerAfter=await fetch(`${origin}/api/mini`).then(r=>r.json());assert.deepEqual(ownerAfter.invitations.find(i=>i.id===quick.data.invitation.id).group,{composition:'solo',certificatePolicy:'not_requested',certificateReceived:false});
  assert.equal((await req(`invitations/${quick.data.invitation.id}/revoke`,{},'PATCH')).status,200);
  assert.equal((await req('open',{token:quick.data.token})).status,403);
  const renewed=await req(`invitations/${quick.data.invitation.id}/renew`,{hours:72});
  assert.equal(renewed.status,201);assert.notEqual(renewed.data.token,quick.data.token);
  assert.equal((await req('open',{token:renewed.data.token})).status,200);
  const first=(await req('invitations',{bookingId:booking.id,hours:24})).data;
  const second=(await req('invitations',{bookingId:booking.id,hours:24})).data;
  const old=(await req('invitations',{bookingId:booking.id,hours:24})).data;
  const path=join(dir,'data.json');const oldData=JSON.parse(await readFile(path,'utf8'));
  const oldInvitation=oldData.invitations.find(i=>i.id===old.invitation.id);
  delete oldInvitation.accessMode;oldInvitation.codeHash=createHash('sha256').update('123456').digest('hex');
  await writeFile(path,JSON.stringify(oldData));
  assert.equal((await req('open',{token:old.token})).data.codeRequired,true);
  assert.equal((await req('open',{token:old.token,code:'123456'})).status,200);
  assert.equal(first.code,null);
  assert.equal((await req('open',{token:first.token})).status,200);
  assert.equal((await req('open',{token:second.token})).status,200);
  assert.equal((await req('open',{token:first.token.slice(1)})).status,403);
  const invalid=await req('guest/save',{token:first.token,guest:{...guest,primary:{...guest.primary,phone:'0600000000'}}});
  assert.equal(invalid.status,422);assert.equal(invalid.data.fields['primary.phone'],'phone');
  assert.equal((await req('guest/save',{token:first.token,guest})).status,200);
  const over=await req('guest/complete',{token:first.token,guest:{...guest,adults:Array.from({length:5},()=>({firstName:'A',lastName:'B'}))}});
  assert.equal(over.status,422);assert.equal(over.data.stage,1);
  const done=await req('guest/complete',{token:first.token,guest,lang:'fr'});
  assert.equal(done.status,200);assert.equal(done.data.progress,'information_completed');
  assert.equal((await req('open',{token:first.token})).data.booking.adults,1);
  assert.equal((await req('open',{token:first.token})).data.booking.children,0);
  assert.equal((await req('open',{token:second.token})).data.guest,null);
  const stored=await readFile(join(dir,'data.json'),'utf8');assert.equal(stored.includes('documentFile'),false);
});
