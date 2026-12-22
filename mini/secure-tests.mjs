import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ownerAuth, passwordDigest, totpCode } from './owner-auth.mjs';
import { openBackup, sealBackup } from './secure-backup.mjs';
import { chromium } from 'playwright-core';
import { runtimeConfig } from './runtime-config.mjs';
import http from 'node:http';

const password='MotDePasseFictif-PourTests-Uniquement';
const totpSecret='JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const salt='11223344556677889900aabbccddeeff';
const passwordRecord=`scrypt:${salt}:${passwordDigest(password,salt)}`;

test('configuration distante : HTTPS, propriétaire et données fictives obligatoires',()=>{
  const local=runtimeConfig({V05_MINI_PORT:'4305'});
  assert.equal(local.allowedOrigin,'http://127.0.0.1:4305');
  assert.equal(local.secureCookie,false);
  const remote=runtimeConfig({V05_MINI_PORT:'4305',V05_PUBLIC_ORIGIN:'https://v05.example.invalid',V05_OWNER_AUTH:'1'});
  assert.equal(remote.secureCookie,true);
  assert.ok(remote.allowedHosts.has('v05.example.invalid'));
  assert.throws(()=>runtimeConfig({V05_PUBLIC_ORIGIN:'http://v05.example.invalid',V05_OWNER_AUTH:'1'}));
  assert.throws(()=>runtimeConfig({V05_PUBLIC_ORIGIN:'https://v05.example.invalid'}));
  assert.throws(()=>runtimeConfig({V05_PUBLIC_ORIGIN:'https://v05.example.invalid',V05_OWNER_AUTH:'1',V05_MINI_SEED:'1'}));
  assert.throws(()=>runtimeConfig({V05_PUBLIC_ORIGIN:'https://v05.example.invalid/path',V05_OWNER_AUTH:'1'}));
});

test('mode distant simulé : cookie Secure, hôte et origine vérifiés',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'v05-remote-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const port=50000+Math.floor(Math.random()*1000);
  const origin='https://v05.example.invalid';
  const server=spawn(process.execPath,['mini/server.mjs'],{cwd:join(import.meta.dirname,'..'),env:{...process.env,V05_MINI_STATIC:'1',V05_MINI_PORT:String(port),V05_MINI_DATA_PATH:join(dir,'data.json'),V05_PUBLIC_ORIGIN:origin,V05_OWNER_AUTH:'1',V05_OWNER_PASSWORD_SCRYPT:passwordRecord,V05_OWNER_TOTP_BASE32:totpSecret},stdio:'ignore'});
  t.after(()=>server.kill('SIGINT'));
  const request=(path,method='GET',payload=null,host='v05.example.invalid',requestOrigin=origin)=>new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port,path,method,headers:{Host:host,...(method==='POST'?{Origin:requestOrigin,'Content-Type':'application/json'}:{})}},res=>{let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:data}));});
    req.on('error',reject);if(payload)req.write(JSON.stringify(payload));req.end();
  });
  let ready=false;
  for(let i=0;i<100;i++){try{if((await request('/api/mini/health')).status===200){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}
  assert.ok(ready,'Le serveur distant simulé doit démarrer.');
  assert.equal((await request('/api/mini')).status,401);
  assert.equal((await request('/api/mini/health','GET',null,'incorrect.example.invalid')).status,403);
  assert.equal((await request('/api/mini/owner/login','POST',{password,code:totpCode(totpSecret)},'v05.example.invalid','https://incorrect.example.invalid')).status,403);
  const login=await request('/api/mini/owner/login','POST',{password,code:totpCode(totpSecret)});
  assert.equal(login.status,200);
  assert.match(login.headers['set-cookie'][0],/HttpOnly.*SameSite=Strict.*Secure/);
  assert.equal(login.headers['strict-transport-security'],'max-age=31536000');
});

test('sauvegarde chiffrée portable : restauration, mot de passe incorrect et altération',()=>{
  const snapshot={bookings:[{id:'fictif'}],invitations:[{signed:{pdfBase64:'JVBERi0xLjQ='}}],rules:[]};
  const passphrase='Phrase synthétique longue pour la recette uniquement';
  const archive=sealBackup(snapshot,passphrase);
  assert.deepEqual(openBackup(archive,passphrase).snapshot,snapshot);
  assert.throws(()=>openBackup(archive,'Autre phrase de sauvegarde synthétique'));
  const changed=JSON.parse(archive);changed.ciphertext='A'+changed.ciphertext.slice(1);
  assert.throws(()=>openBackup(Buffer.from(JSON.stringify(changed)),passphrase));
  const changedDate=JSON.parse(archive);changedDate.createdAt='2000-01-01T00:00:00.000Z';
  assert.throws(()=>openBackup(Buffer.from(JSON.stringify(changedDate)),passphrase));
});

test('session propriétaire : TOTP, temporisation, inactivité, expiration et réauthentification',()=>{
  let time=Date.UTC(2027,0,1,12);
  const auth=ownerAuth({passwordRecord,totpSecret,now:()=>time});
  assert.equal(auth.login('incorrect',totpCode(totpSecret,time)).ok,false);
  assert.equal(auth.login(password,totpCode(totpSecret,time)).limited,true);
  time+=3000;
  const result=auth.login(password,totpCode(totpSecret,time));assert.equal(result.ok,true);
  const req={headers:{cookie:`v05_owner=${result.token}`}};
  assert.ok(auth.session(req));assert.ok(auth.fresh(req));
  time+=6*60_000;assert.equal(auth.fresh(req),false);
  assert.equal(auth.reauth(req,password,totpCode(totpSecret,time)),true);assert.equal(auth.fresh(req),true);
  time+=16*60_000;assert.equal(auth.session(req),null);
  const next=auth.login(password,totpCode(totpSecret,time));const req2={headers:{cookie:`v05_owner=${next.token}`}};
  for(let i=0;i<5;i++){time+=12*60_000;auth.session(req2)}
  time+=1;assert.equal(auth.session(req2),null);
  const last=auth.login(password,totpCode(totpSecret,time));const req3={headers:{cookie:`v05_owner=${last.token}`}};auth.logout(req3);assert.equal(auth.session(req3),null);
});

test('API SECURE locale : démarrage fermé, propriétaire protégé et voyageur séparé',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'v05-secure-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const failed=spawnSync(process.execPath,['mini/server.mjs'],{cwd:join(import.meta.dirname,'..'),env:{...process.env,V05_OWNER_AUTH:'1',V05_OWNER_PASSWORD_SCRYPT:'',V05_OWNER_TOTP_BASE32:''},encoding:'utf8',timeout:10000});
  assert.notEqual(failed.status,0);
  const publicMini=spawnSync(process.execPath,['mini/server.mjs'],{cwd:join(import.meta.dirname,'..'),env:{...process.env,V05_OWNER_AUTH:'0',V05_MINI_HOST:'0.0.0.0',V05_MINI_DOCKER_LOOPBACK:''},encoding:'utf8',timeout:10000});
  assert.notEqual(publicMini.status,0);
  const port=49000+Math.floor(Math.random()*1000);const origin=`http://127.0.0.1:${port}`;
  const server=spawn(process.execPath,['mini/server.mjs'],{cwd:join(import.meta.dirname,'..'),env:{...process.env,V05_MINI_PORT:String(port),V05_MINI_DATA_PATH:join(dir,'data.json'),V05_OWNER_AUTH:'1',V05_OWNER_PASSWORD_SCRYPT:passwordRecord,V05_OWNER_TOTP_BASE32:totpSecret},stdio:'ignore'});t.after(()=>server.kill('SIGINT'));
  for(let i=0;i<100;i++){try{if((await fetch(`${origin}/api/mini/health`)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
  const get=(path,cookie)=>fetch(`${origin}/api/mini${path}`,{headers:cookie?{Cookie:cookie}:{}});
  const post=(path,data,cookie)=>fetch(`${origin}/api/mini${path}`,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(data)});
  assert.equal((await get('')).status,401);
  assert.equal((await post('/checkin-links',{propertyId:'harhoura',source:'direct',firstName:'Test',arrival:'2027-10-01',departure:'2027-10-02'})).status,401);
  const hostStatus=await new Promise((resolve,reject)=>http.get(`${origin}/api/mini/health`,{headers:{Host:'autre.example.invalid'}},res=>{res.resume();resolve(res.statusCode)}).on('error',reject));
  assert.equal(hostStatus,403);
  assert.equal((await get('/owner/session')).status,200);
  assert.equal((await post('/open',{token:'bad',code:'000000'})).status,403);
  assert.equal((await post('/owner/login',{password:'bad',code:'000000'})).status,403);
  await new Promise(r=>setTimeout(r,2200));
  const login=await post('/owner/login',{password,code:totpCode(totpSecret)});assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];assert.match(login.headers.get('set-cookie'),/HttpOnly.*SameSite=Strict/);
  assert.equal((await get('',cookie)).status,200);
  assert.equal((await post('/owner/reauth',{password,code:totpCode(totpSecret)},cookie)).status,200);
  assert.equal((await post('/owner/logout',{},cookie)).status,200);
  assert.equal((await get('',cookie)).status,401);
  const browser=await chromium.launch({executablePath:process.env.V05_MINI_CHROMIUM_PATH || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'),headless:true});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844}});await page.goto(`${origin}/mini.html`);
  await page.getByRole('heading',{name:'Accès propriétaire V05'}).waitFor();
  await page.getByLabel('Mot de passe').fill(password);await page.getByLabel('Code TOTP').fill(totpCode(totpSecret));
  await page.getByRole('button',{name:'Se connecter'}).click();
  await page.getByText('Bienvenue au Ryad Al Bahr').waitFor();
  await page.getByRole('button',{name:'Déconnexion'}).click();
  await page.getByRole('heading',{name:'Accès propriétaire V05'}).waitFor();
});
