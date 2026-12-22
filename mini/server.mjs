import http from 'node:http';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createBooking, createInvitation, createQuickBooking, invitationStatus, properties, publicInvitation, validateBooking, validateQuickBooking, verifyInvitation } from './domain.mjs';
import { validatePrimary, validateGuest, rejectIdentityFields, groupSummary } from './guest.mjs';
import { activeRules, contractFor, contractDigest, currentDigest, confirmSignature, defaultRules, newRuleVersion, prepareSignature, validatePledges } from './agreement.mjs';
import { attachPdf, contractReference, evidenceBundle, pdfFor, signedRecord } from './evidence.mjs';
import { ownerAuth } from './owner-auth.mjs';
import { ownerAuthDb } from './owner-auth-db.mjs';
import { runtimeConfig } from './runtime-config.mjs';
import { createPostgresStorage } from './postgres-storage.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = process.env.V05_MINI_DATA_PATH || resolve(root, '.ryad-local/v05-mini/data.json');
const { port, allowedOrigin, allowedHosts, secureCookie } = runtimeConfig();
const staticMode = process.env.V05_MINI_STATIC === '1';
const secureMode = process.env.V05_OWNER_AUTH === '1';
if (!secureMode && !['127.0.0.1','localhost','::1'].includes(process.env.V05_MINI_HOST || '127.0.0.1') && process.env.V05_MINI_DOCKER_LOOPBACK !== '1') throw Error('Mode MINI sans authentification : liaison publique refusée.');
const postgresMode = !!process.env.V05_DATABASE_URL;
if (postgresMode && (!secureMode || process.env.V05_MINI_SEED === '1')) throw Error('PostgreSQL distant exige authentification propriétaire et refuse les données de démonstration automatiques.');
const storage = postgresMode ? createPostgresStorage({ databaseUrl:process.env.V05_DATABASE_URL, ownerId:process.env.V05_OWNER_ID, empty:()=>({ bookings:[], invitations:[], rules:structuredClone(defaultRules) }) }) : null;
if (storage) await storage.assertSafeRole();
const owner = secureMode ? (storage ? ownerAuthDb({ sql:storage.sql, ownerId:process.env.V05_OWNER_ID, passwordRecord:process.env.V05_OWNER_PASSWORD_SCRYPT, totpSecret:process.env.V05_OWNER_TOTP_BASE32 }) : ownerAuth({ passwordRecord:process.env.V05_OWNER_PASSWORD_SCRYPT, totpSecret:process.env.V05_OWNER_TOTP_BASE32 })) : null;
const guestPaths = new Set(['/api/mini/open','/api/mini/guest/save','/api/mini/guest/complete','/api/mini/guest/context','/api/mini/guest/accept','/api/mini/guest/sign','/api/mini/guest/prepare-sign','/api/mini/companion/accept','/api/mini/companion/sign','/api/mini/companion/prepare-sign']);
const empty = () => ({ bookings: [], invitations: [], rules: structuredClone(defaultRules) });
async function readData() { if (storage) return storage.readData(); try { return JSON.parse(await readFile(dataPath, 'utf8')); } catch (error) { if (error.code === 'ENOENT') return empty(); throw error; } }
async function saveData(data) { if (storage) return storage.saveData(data); await mkdir(dirname(dataPath), { recursive: true, mode: 0o700 }); const temp = `${dataPath}.tmp`; await writeFile(temp, JSON.stringify(data, null, 2), { mode: 0o600 }); await rename(temp, dataPath); }
let queue = Promise.resolve();
const responseContext = new AsyncLocalStorage();
async function serialized(action) {
  if (storage) {
    const pending = [];
    const result = await storage.serialized(() => responseContext.run(pending, action));
    for (const send of pending) send();
    return result;
  }
  const next = queue.then(action); queue = next.catch(() => {}); return next;
}
function respond(res, code, body) {
  const send = () => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(body)); };
  const pending = responseContext.getStore();
  if (pending) pending.push(send); else send();
}
async function body(req) { let value = ''; for await (const chunk of req) { value += chunk; if (value.length > 600000) throw Error('Requête trop grande.'); } return JSON.parse(value || '{}'); }
function complete(data,invitation) { if (!invitation.signed) return false; if (invitation.kind==='companion') return true; return (invitation.guest?.adults||[]).every((a,index)=>!a.signatureRequired||data.invitations.some(child=>child.kind==='companion'&&child.parentId===invitation.id&&child.adultIndex===index&&child.signed)); }
function view(data) { return { properties, bookings: data.bookings, invitations: data.invitations.map(i=>({ ...publicInvitation(i), progress:i.signed?(complete(data,i)?'completed':'signed'):publicInvitation(i).progress, milestones:{...publicInvitation(i).milestones,completed:complete(data,i)}, identityStates:{declared:!!i.informationCompletedAt||!!i.acceptance,documentProvided:false,identityVerified:false,emailVerified:false,contractSigned:!!i.signed}, group:i.kind==='companion'?undefined:groupSummary(i.guest), timeline:(i.events||[]).map(e=>({type:e.type,at:e.at})), recipient:i.kind==='companion'?(()=>{const a=data.invitations.find(p=>p.id===i.parentId)?.guest?.adults?.[i.adultIndex];return a?{firstName:a.firstName,lastName:a.lastName,email:a.email}:null})():undefined, companions:i.kind==='companion'?undefined:(i.guest?.adults||[]).map((a,index)=>({index,firstName:a.firstName,lastName:a.lastName,email:a.email,signatureRequired:a.signatureRequired,invited:data.invitations.some(child=>child.kind==='companion'&&child.parentId===i.id&&child.adultIndex===index&&!child.revokedAt) })) })), rules:properties.map(p=>activeRules(data,p.id)) }; }
function context(data, invitation, booking, property, lang='fr') { const currentRules=activeRules(data,booking.propertyId);const currentContract=contractFor(booking,invitation.guest,property,invitation.acceptance?.contract?.lang||lang);const stale=!!invitation.acceptance?.contentSha256&&!invitation.signed&&contractDigest(currentContract,currentRules)!==invitation.acceptance.contentSha256;const rules=stale?currentRules:invitation.acceptance?.rules||currentRules; const contract=stale?currentContract:invitation.acceptance?.contract||contractFor(booking,invitation.guest,property,['fr','ar','en'].includes(lang)?lang:'fr'); return {rules,contract,acceptance:stale?null:invitation.acceptance||null,stale,receipt:invitation.signed?{id:invitation.signed.id,signedAt:invitation.signed.signedAt,sha256:invitation.signed.sha256}:null}; }
async function api(req, res) {
  try {
    const url = new URL(req.url, allowedOrigin);
    if (req.method === 'GET' && url.pathname === '/api/mini/health') return respond(res, 200, { status: 'ok' });
    if (req.method !== 'GET' && req.headers.origin !== allowedOrigin) return respond(res, 403, { error: 'Origine refusée.' });
    if (url.pathname === '/api/mini/owner/session' && req.method === 'GET') return respond(res,200,{secure:secureMode,authenticated:!owner||!!(await owner.session(req)),fresh:!!(await owner?.fresh(req))});
    if (url.pathname === '/api/mini/owner/login' && req.method === 'POST') {
      if (!owner) return respond(res,404,{error:'Mode SECURE inactif.'});
      const input=await body(req);const result=await owner.login(input.password,input.code,req.socket.remoteAddress);
      if (!result.ok) return respond(res,result.limited?429:403,{error:'Identifiants incorrects ou accès temporairement limité.'});
      res.setHeader('Set-Cookie',`v05_owner=${result.token}; HttpOnly; SameSite=Strict; ${secureCookie?'Secure; ':''}Path=/api/mini; Max-Age=3600`);
      return respond(res,200,{authenticated:true});
    }
    if (url.pathname === '/api/mini/owner/logout' && req.method === 'POST') {
      await owner?.logout(req);res.setHeader('Set-Cookie',`v05_owner=; HttpOnly; SameSite=Strict; ${secureCookie?'Secure; ':''}Path=/api/mini; Max-Age=0`);return respond(res,200,{authenticated:false});
    }
    if (url.pathname === '/api/mini/owner/reauth' && req.method === 'POST') {
      if (!(await owner?.session(req))) return respond(res,401,{error:'Session expirée.'});
      const input=await body(req);return await owner.reauth(req,input.password,input.code)?respond(res,200,{fresh:true}):respond(res,403,{error:'Vérification refusée.'});
    }
    if (owner && !guestPaths.has(url.pathname) && !(await owner.session(req))) return respond(res,401,{error:'Connexion propriétaire requise.'});
    if (url.pathname.startsWith('/api/mini/identity')) return respond(res, 403, { error: 'Le dépôt de justificatifs est désactivé.' });
    if (req.method === 'GET' && url.pathname === '/api/mini') return respond(res, 200, view(await readData()));
    const evidencePath = url.pathname.match(/^\/api\/mini\/evidence\/([a-f0-9]{32})\/(pdf|bundle|check)$/);
    if (req.method === 'GET' && evidencePath) {
      if(owner && evidencePath[2]==='bundle' && !(await owner.fresh(req))) return respond(res,403,{error:'Réauthentification récente requise.'});
      const data=await readData();const invitation=data.invitations.find(i=>i.id===evidencePath[1]&&i.signed);
      if(!invitation) return respond(res,404,{error:'Dossier signé introuvable.'});
      const record=signedRecord(data,invitation);
      if(evidencePath[2]==='check') return respond(res,200,{valid:true,reference:record.reference,receiptSha256:record.signed.sha256,pdfSha256:record.signed.pdfSha256||null,legacy:!record.signed.pdfBase64});
      if(evidencePath[2]==='pdf') {const pdf=await pdfFor(data,invitation);res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':`${url.searchParams.has('download')?'attachment':'inline'}; filename="${record.reference}.pdf"`,'Content-Length':pdf.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Document-SHA256':record.signed.pdfSha256||''});res.end(pdf);return;}
      const result=await evidenceBundle(data,invitation);
      res.writeHead(200,{'Content-Type':'application/gzip','Content-Disposition':`attachment; filename="${result.reference}-preuves.tar.gz"`,'Content-Length':result.bundle.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Evidence-SHA256':result.sha256});res.end(result.bundle);return;
    }
    if (req.method !== 'POST' && req.method !== 'PATCH') return respond(res, 405, { error: 'Méthode refusée.' });
    const input = await body(req);
    return await serialized(async () => {
      const data = await readData();
      const parts = url.pathname.split('/').filter(Boolean);
      if (req.method === 'POST' && url.pathname === '/api/mini/checkin-links') {
        const booking = createQuickBooking(input, data.bookings);
        const created = createInvitation(booking, 72);
        data.bookings.unshift(booking);
        data.invitations.unshift(created.invitation);
        await saveData(data);
        return respond(res, 201, { booking, invitation:publicInvitation(created.invitation), token:created.token, code:null });
      }
      if (req.method === 'POST' && url.pathname === '/api/mini/bookings') {
        const booking = createBooking(input, data.bookings); data.bookings.unshift(booking); await saveData(data); return respond(res, 201, { booking });
      }
      if (req.method === 'PATCH' && parts.length === 4 && parts[2] === 'bookings') {
        const booking = data.bookings.find(b => b.id === parts[3]); if (!booking) return respond(res, 404, { error: 'Réservation introuvable.' });
        if (data.invitations.some(i=>i.bookingId===booking.id&&i.signed)) return respond(res,409,{error:'Un dossier signé verrouille cette réservation.'});
        Object.assign(booking, booking.quickCheckin ? validateQuickBooking(input, data.bookings, booking.id) : validateBooking(input, data.bookings, booking.id), { updatedAt: new Date().toISOString() });
        for(const invitation of data.invitations.filter(i=>i.bookingId===booking.id&&!i.signed&&i.signatureIntent)){invitation.signatureIntent=null;invitation.events||=[];invitation.events.push({type:'confirmation_invalidated',at:new Date().toISOString(),reason:'booking_updated'});}
        if (booking.status === 'cancelled') for (const invitation of data.invitations.filter(i => i.bookingId === booking.id && !i.revokedAt)) invitation.revokedAt = new Date().toISOString();
        await saveData(data); return respond(res, 200, { booking });
      }
      if (req.method === 'POST' && url.pathname === '/api/mini/invitations') {
        const booking = data.bookings.find(b => b.id === input.bookingId); if (!booking) return respond(res, 404, { error: 'Réservation introuvable.' });
        const created = createInvitation(booking, Number(input.hours)); data.invitations.unshift(created.invitation); await saveData(data);
        return respond(res, 201, { invitation: publicInvitation(created.invitation), token: created.token, code: created.code });
      }
      if (req.method === 'POST' && url.pathname === '/api/mini/companions/invite') {
        const parent=data.invitations.find(i=>i.id===input.parentId&&i.kind!=='companion');
        const index=Number(input.index);const adult=parent?.guest?.adults?.[index];
        if (!parent||!parent.informationCompletedAt||!Number.isInteger(index)||!adult?.signatureRequired||!adult.email) throw Error('Adulte à inviter introuvable ou sans adresse e-mail.');
        if (data.invitations.some(i=>i.kind==='companion'&&i.parentId===parent.id&&i.adultIndex===index&&!i.revokedAt&&invitationStatus(i)!=='expired')) throw Error('Une invitation active existe déjà pour cet adulte.');
        const booking=data.bookings.find(b=>b.id===parent.bookingId);const created=createInvitation(booking,Number(input.hours));
        Object.assign(created.invitation,{kind:'companion',parentId:parent.id,adultIndex:index});data.invitations.unshift(created.invitation);await saveData(data);
        return respond(res,201,{invitation:publicInvitation(created.invitation),token:created.token,code:created.code,recipient:{firstName:adult.firstName,lastName:adult.lastName,email:adult.email}});
      }
      if (req.method === 'POST' && url.pathname === '/api/mini/rules') {
        if(owner && !(await owner.fresh(req))) return respond(res,403,{error:'Réauthentification récente requise.'});
        const rules=newRuleVersion(data,String(input.propertyId||''),input.articles);for(const invitation of data.invitations.filter(i=>!i.signed&&i.acceptance&&data.bookings.some(b=>b.id===i.bookingId&&b.propertyId===rules.propertyId)&&i.signatureIntent)){invitation.signatureIntent=null;invitation.events||=[];invitation.events.push({type:'confirmation_invalidated',at:new Date().toISOString(),reason:'rules_updated'});}await saveData(data);return respond(res,201,{rules});
      }
      if (parts.length === 5 && parts[2] === 'invitations') {
        const invitation = data.invitations.find(i => i.id === parts[3]); if (!invitation) return respond(res, 404, { error: 'Invitation introuvable.' });
        if (req.method === 'PATCH' && parts[4] === 'sent') {
          if (invitationStatus(invitation) !== 'prepared') throw Error('Seule une invitation préparée peut être marquée envoyée.');
          invitation.sentAt = new Date().toISOString(); await saveData(data); return respond(res, 200, { invitation: publicInvitation(invitation) });
        }
        if (req.method === 'PATCH' && parts[4] === 'revoke') {
          if (['revoked', 'expired'].includes(invitationStatus(invitation))) throw Error('Invitation déjà inactive.');
          invitation.revokedAt = new Date().toISOString();
          for(const child of data.invitations.filter(i=>i.parentId===invitation.id&&!i.revokedAt))child.revokedAt=invitation.revokedAt;
          await saveData(data); return respond(res, 200, { invitation: publicInvitation(invitation) });
        }
        if (req.method === 'POST' && parts[4] === 'renew') {
          if (invitation.signed) return respond(res,409,{error:'Le dossier signé ne peut pas être renouvelé.'});
          invitation.revokedAt = new Date().toISOString();for(const child of data.invitations.filter(i=>i.parentId===invitation.id&&!i.revokedAt))child.revokedAt=invitation.revokedAt;
          const booking = data.bookings.find(b => b.id === invitation.bookingId);
          const created = createInvitation(booking, Number(input.hours)); data.invitations.unshift(created.invitation);
          if(invitation.kind==='companion') Object.assign(created.invitation,{kind:'companion',parentId:invitation.parentId,adultIndex:invitation.adultIndex});
          await saveData(data);const adult=data.invitations.find(i=>i.id===invitation.parentId)?.guest?.adults?.[invitation.adultIndex];
          return respond(res, 201, { invitation: publicInvitation(created.invitation), token: created.token, code: created.code, recipient:adult?{firstName:adult.firstName,lastName:adult.lastName,email:adult.email}:undefined });
        }
      }
      if (req.method === 'POST' && ['/api/mini/open','/api/mini/guest/save','/api/mini/guest/complete','/api/mini/guest/context','/api/mini/guest/accept','/api/mini/guest/sign','/api/mini/guest/prepare-sign','/api/mini/companion/accept','/api/mini/companion/sign','/api/mini/companion/prepare-sign'].includes(url.pathname)) {
        const tokenHash = createHash('sha256').update(String(input.token || '')).digest('hex');
        const invitation = data.invitations.find(i => i.tokenHash === tokenHash);
        if (invitation && invitation.accessMode !== 'link' && !input.code && invitationStatus(invitation) !== 'revoked' && invitationStatus(invitation) !== 'expired' && url.pathname === '/api/mini/open') return respond(res, 409, { error: 'Code requis pour cette ancienne invitation.', codeRequired:true });
        if (!invitation || !verifyInvitation(invitation, String(input.token || ''), String(input.code || ''))) return respond(res, 403, { error: 'Lien ou validité incorrect.' });
        const booking = data.bookings.find(b => b.id === invitation.bookingId);
        if (!booking || booking.status === 'cancelled') return respond(res, 403, { error: 'Réservation indisponible.' });
        const property=properties.find(p=>p.id===booking.propertyId);
        if (invitation.kind==='companion') {
          const parent=data.invitations.find(i=>i.id===invitation.parentId);const adult=parent?.guest?.adults?.[invitation.adultIndex];
          if (!parent||!adult?.signatureRequired) return respond(res,403,{error:'Invitation adulte inactive.'});
          if (url.pathname==='/api/mini/open') {const currentRules=parent.acceptance?.rules||activeRules(data,booking.propertyId);const stale=!!invitation.acceptance?.contentSha256&&!invitation.signed&&currentDigest(invitation,booking,{primary:adult},property,currentRules)!==invitation.acceptance.contentSha256;if(!invitation.signed){invitation.openedAt ||= new Date().toISOString();await saveData(data);}return respond(res,200,{kind:'companion',booking:{reference:booking.reference,arrival:booking.arrival,departure:booking.departure,propertyId:booking.propertyId},property,adult:{firstName:adult.firstName,lastName:adult.lastName},rules:stale?currentRules:invitation.acceptance?.rules||currentRules,contract:stale?contractFor(booking,{primary:adult},property,invitation.acceptance.contract.lang):invitation.acceptance?.contract||contractFor(booking,{primary:adult},property,input.lang),acceptance:stale?null:invitation.acceptance||null,receipt:invitation.signed?{id:invitation.signed.id,signedAt:invitation.signed.signedAt}:null});}
          if (url.pathname==='/api/mini/companion/accept') {if(invitation.signed)return respond(res,409,{error:'Déjà signé.'});if(!['fr','ar','en'].includes(input.lang))throw Error('Langue invalide.');const rules=parent.acceptance?.rules||activeRules(data,booking.propertyId);if(input.ruleId!==rules.id)return respond(res,409,{error:'Le règlement a changé.'});const checks=validatePledges(input.checks);const contract=contractFor(booking,{primary:adult},property,input.lang);invitation.acceptance={rules:structuredClone(rules),contract,checks,contentSha256:contractDigest(contract,rules),acceptedAt:new Date().toISOString()};invitation.signatureIntent=null;invitation.rulesAcceptedAt=invitation.acceptance.acceptedAt;invitation.events||=[];invitation.events.push({type:'rules_accepted',at:invitation.rulesAcceptedAt,contentSha256:invitation.acceptance.contentSha256});await saveData(data);return respond(res,200,{accepted:true,contentSha256:invitation.acceptance.contentSha256});}
          if (url.pathname==='/api/mini/companion/prepare-sign') {const rules=parent.acceptance?.rules||activeRules(data,booking.propertyId);const intent=prepareSignature(invitation,booking,{primary:adult},property,rules,input);invitation.signatureIntent=intent;invitation.events||=[];invitation.events.push({type:'signature_prepared',at:intent.preparedAt,contentSha256:intent.contentSha256});await saveData(data);return respond(res,200,{intent});}
          if (url.pathname==='/api/mini/companion/sign') {if(invitation.signed)return respond(res,409,{error:'Déjà signé.'});const rules=parent.acceptance?.rules||activeRules(data,booking.propertyId);const receipt=confirmSignature(invitation,booking,{primary:adult},property,rules,input);invitation.signed=receipt;invitation.events||=[];invitation.events.push({type:'signature_confirmed',at:receipt.signedAt,id:receipt.id,contentSha256:receipt.contentSha256});await attachPdf(data,invitation);await saveData(data);return respond(res,201,{receipt:{id:receipt.id,signedAt:receipt.signedAt,contentSha256:receipt.contentSha256}});}
          return respond(res,403,{error:'Accès limité à cet adulte.'});
        }
        if (url.pathname === '/api/mini/guest/save' || url.pathname === '/api/mini/guest/complete') {
          if (invitation.signed||invitation.acceptance||data.invitations.some(i=>i.parentId===invitation.id)) return respond(res, 409, { error: 'Dossier verrouillé.' });
          rejectIdentityFields(input.guest);
          const guest = url.pathname.endsWith('complete') ? validateGuest(input.guest, booking) : validatePrimary(input.guest, booking);
          if (url.pathname.endsWith('complete')) {
            const adults=guest.adults.length+1,children=guest.children.length;
            if ((adults!==booking.adults||children!==booking.children) && data.invitations.some(i=>i.bookingId===booking.id&&i.id!==invitation.id&&(i.informationCompletedAt||i.acceptance||i.signed))) return respond(res,409,{error:'Un autre dossier a déjà fixé le nombre de voyageurs.'});
            booking.adults=adults;booking.children=children;booking.updatedAt=new Date().toISOString();
          }
          invitation.guest = guest;
          invitation.guestStartedAt ||= new Date().toISOString();
          if (url.pathname.endsWith('complete')) invitation.informationCompletedAt = new Date().toISOString();
          else invitation.informationCompletedAt = null;
          invitation.events ||= []; invitation.events.push({ type:url.pathname.endsWith('complete')?'information_completed':'saved', at:new Date().toISOString() });
          await saveData(data); return respond(res, 200, { guest:invitation.guest, progress:publicInvitation(invitation).progress, ...(url.pathname.endsWith('complete')?context(data,invitation,booking,property,input.lang):{}) });
        }
        if (url.pathname === '/api/mini/guest/context') {
          if (!invitation.informationCompletedAt) throw Error('Informations à compléter avant le contrat.');
          return respond(res,200,context(data,invitation,booking,property,input.lang));
        }
        if (url.pathname === '/api/mini/guest/accept') {
          if (invitation.signed) return respond(res,409,{error:'Dossier signé et verrouillé.'});
          if (!invitation.informationCompletedAt) throw Error('Informations à compléter avant le règlement.');
          const rules=activeRules(data,booking.propertyId);
          if (input.ruleId!==rules.id) return respond(res,409,{error:'Le règlement a changé. Relisez sa dernière version.'});
          if (!['fr','ar','en'].includes(input.lang)) throw Error('Langue invalide.');
          const checks=validatePledges(input.checks);
          const contract=contractFor(booking,invitation.guest,property,input.lang);
          invitation.acceptance={rules:structuredClone(rules),contract,checks,contentSha256:contractDigest(contract,rules),acceptedAt:new Date().toISOString()};
          invitation.signatureIntent=null;
          invitation.rulesAcceptedAt=invitation.acceptance.acceptedAt;
          invitation.events ||= [];invitation.events.push({type:'rules_accepted',at:invitation.rulesAcceptedAt,ruleId:rules.id,contentSha256:invitation.acceptance.contentSha256});
          await saveData(data);return respond(res,200,context(data,invitation,booking,property,input.lang));
        }
        if (url.pathname === '/api/mini/guest/prepare-sign') {
          const rules=activeRules(data,booking.propertyId);const intent=prepareSignature(invitation,booking,invitation.guest,property,rules,input);
          invitation.signatureIntent=intent;invitation.events||=[];invitation.events.push({type:'signature_prepared',at:intent.preparedAt,contentSha256:intent.contentSha256});
          await saveData(data);return respond(res,200,{intent});
        }
        if (url.pathname === '/api/mini/guest/sign') {
          if (invitation.signed) return respond(res,409,{error:'Ce dossier est déjà signé.'});
          const receipt=confirmSignature(invitation,booking,invitation.guest,property,activeRules(data,booking.propertyId),input);
          invitation.signed=receipt;invitation.events ||= [];invitation.events.push({type:'signature_confirmed',at:receipt.signedAt,id:receipt.id,sha256:receipt.sha256,contentSha256:receipt.contentSha256});
          await attachPdf(data,invitation);await saveData(data);return respond(res,201,{receipt:{id:receipt.id,signedAt:receipt.signedAt,sha256:receipt.sha256,contentSha256:receipt.contentSha256},progress:complete(data,invitation)?'completed':'signed'});
        }
        if (!invitation.signed) { invitation.openedAt ||= new Date().toISOString(); invitation.events ||= []; invitation.events.push({ type:'opened', at:new Date().toISOString() }); await saveData(data); }
        return respond(res, 200, { booking, property, guest:invitation.guest || null, progress:invitation.signed?(complete(data,invitation)?'completed':'signed'):publicInvitation(invitation).progress, ...(invitation.informationCompletedAt?context(data,invitation,booking,property,input.lang):{}) });
      }
      return respond(res, 404, { error: 'Route inconnue.' });
    });
  } catch (error) {
    if (storage && (error.code || error.name === 'PostgresError')) return respond(res, 500, { error: 'Erreur de stockage. Réessayez ultérieurement.' });
    return respond(res, error.fields ? 422 : 400, { error: error.message || 'Erreur.', ...(error.fields ? { stage:error.stage, fields:error.fields } : {}) });
  }
}

const vite = staticMode ? null : await (await import('vite')).createServer({ root, configFile: resolve(root, 'vite.config.ts'), server: { middlewareMode: true, hmr: { port: port + 1 }, host: '127.0.0.1' }, appType: 'custom' });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
async function staticFile(res, path) {
  try {
    const content = await readFile(resolve(root, 'dist', path));
    const extension = path.slice(path.lastIndexOf('.'));
    res.writeHead(200, { 'Content-Type': `${mime[extension] || 'application/octet-stream'}; charset=utf-8`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': path === 'mini.html' ? 'no-store' : 'public, max-age=31536000, immutable' });
    res.end(content);
  } catch { res.writeHead(404); res.end('Introuvable.'); }
}
export async function handleRequest(req, res) {
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  if (secureCookie) res.setHeader('Strict-Transport-Security','max-age=31536000');
  if(!allowedHosts.has(req.headers.host)){res.writeHead(403,{'Cache-Control':'no-store'});res.end('Hôte refusé.');return;}
  if (req.url?.startsWith('/api/mini')) return api(req, res);
  if (staticMode) {
    const path = new URL(req.url, allowedOrigin).pathname;
    if (req.method === 'GET' && (path === '/mini.html' || /^\/assets\/[a-zA-Z0-9._-]+$/.test(path))) return staticFile(res, path.slice(1));
    res.writeHead(404); res.end('Introuvable.'); return;
  }
  if (req.url?.startsWith('/mini.html')) {
    try { const html = await vite.transformIndexHtml(req.url, await readFile(resolve(root, 'mini.html'), 'utf8')); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html); } catch (error) { vite.ssrFixStacktrace(error); res.writeHead(500); res.end('Erreur de chargement.'); }
    return;
  }
  vite.middlewares(req, res, () => { res.writeHead(404); res.end('Introuvable.'); });
}
const server = process.env.V05_SERVERLESS === '1' ? null : http.createServer(handleRequest);
if (process.env.V05_MINI_SEED === '1') {
  const existing = await readData();
  if (existing.bookings.length === 0) {
    const common = { phone: '+212600000000', email: 'demo@example.invalid', adults: 2, children: 0, depositMad: 500, cancellation: 'Annulation gratuite jusqu’à 48 h avant arrivée.', status: 'confirmed' };
    existing.bookings.push(createBooking({ ...common, propertyId: 'harhoura', source: 'direct', firstName: 'Amina', lastName: 'Exemple', arrival: '2027-02-12', departure: '2027-02-16', totalMad: 3600 }, existing.bookings));
    existing.bookings.push(createBooking({ ...common, propertyId: 'marchica', source: 'airbnb', firstName: 'Youssef', lastName: 'Démo', arrival: '2027-03-04', departure: '2027-03-09', children: 1, totalMad: 5200 }, existing.bookings));
    await saveData(existing);
  }
}
if (server) server.listen(port, process.env.V05_MINI_HOST || '127.0.0.1', () => console.log(`V05 MINI : ${allowedOrigin}/mini.html`));
process.on('SIGINT', async () => { await vite?.close(); server?.close(); await storage?.close(); });
