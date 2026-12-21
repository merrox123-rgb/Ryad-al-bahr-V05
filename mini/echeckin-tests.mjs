import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBooking, createInvitation, verifyInvitation } from './domain.mjs';
import { primaryIssues, validateGuest } from './guest.mjs';

const sample = { propertyId:'harhoura',source:'direct',firstName:'Test',lastName:'Fictif',phone:'+212600000000',email:'test@example.invalid',arrival:'2027-07-10',departure:'2027-07-12',adults:2,children:1,totalMad:1000,depositMad:0,cancellation:'Conditions fictives.',status:'confirmed' };
const guest = { primary:{firstName:'Test',lastName:'Fictif',nationality:'Marocaine',birthDate:'1990-01-02',residenceCountry:'Maroc',residenceCity:'',phone:'+212 600 000 000',email:'',documentType:'cin'},adults:[],children:[] };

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

test('API : lien direct, compteurs côté serveur et persistance fictive',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'v05-echeckin-'));const port=48000+Math.floor(Math.random()*1000);const origin=`http://127.0.0.1:${port}`;
  const child=spawn(process.execPath,['mini/server.mjs'],{cwd:join(import.meta.dirname,'..'),env:{...process.env,V05_MINI_HOST:'127.0.0.1',V05_MINI_PORT:String(port),V05_MINI_DATA_PATH:join(dir,'data.json')},stdio:'ignore'});
  t.after(async()=>{child.kill('SIGINT');await rm(dir,{recursive:true,force:true})});
  for(let i=0;i<200;i++){try{if((await fetch(`${origin}/api/mini/health`)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  async function req(path,body){const r=await fetch(`${origin}/api/mini/${path}`,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}}
  const booking=(await req('bookings',sample)).data.booking;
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
