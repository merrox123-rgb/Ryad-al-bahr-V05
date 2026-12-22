import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { contractDigest } from './agreement.mjs';
import { properties } from './domain.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const assetPath = name => process.env.V05_SERVERLESS === '1'
  ? resolve(process.env.LAMBDA_TASK_ROOT || process.cwd(), 'mini', name)
  : resolve(dirname(fileURLToPath(import.meta.url)), name);
export const contractReference = (booking, signed) => `CONTRAT-${booking.reference}-${signed.id.toUpperCase()}`;

export function signedRecord(data, invitation) {
  if (!invitation?.signed) throw Error('Dossier non signé.');
  const booking = data.bookings.find(b => b.id === invitation.bookingId);
  const property = properties.find(p => p.id === booking?.propertyId);
  const parent = invitation.kind === 'companion' ? data.invitations.find(i => i.id === invitation.parentId) : null;
  const adult = parent?.guest?.adults?.[invitation.adultIndex];
  const guest = parent ? { primary: adult } : invitation.guest;
  if (!booking || !property || !guest?.primary || !invitation.acceptance) throw Error('Dossier signé incomplet.');
  const signed = invitation.signed;
  if (JSON.stringify(signed.contract)!==JSON.stringify(invitation.acceptance.contract) || JSON.stringify(signed.rules)!==JSON.stringify(invitation.acceptance.rules)) throw Error('Instantané du contrat signé différent du texte accepté.');
  if (signed.contentSha256 && signed.contentSha256!==invitation.acceptance.contentSha256) throw Error('Empreinte acceptée différente du contrat signé.');
  const payload = { booking, guest, property, acceptance: invitation.acceptance, signatureSha256:signed.signatureSha256, signer:signed.signer, signedAt:signed.signedAt, ...(signed.confirmation ? { confirmation:signed.confirmation } : {}) };
  if (sha(JSON.stringify(payload)) !== signed.sha256) throw Error('Empreinte du reçu signé incorrecte.');
  if (signed.contentSha256 && contractDigest(signed.contract,signed.rules) !== signed.contentSha256) throw Error('Empreinte du contrat signé incorrecte.');
  if (signed.signaturePng && sha(Buffer.from(signed.signaturePng.split(',')[1], 'base64')) !== signed.signatureSha256) throw Error('Empreinte de la signature incorrecte.');
  if (!!signed.pdfBase64 !== !!signed.pdfSha256) throw Error('PDF signé incomplet.');
  if (signed.pdfBase64 && sha(Buffer.from(signed.pdfBase64,'base64')) !== signed.pdfSha256) throw Error('Empreinte du PDF incorrecte.');
  if (signed.eventsSha256 && sha(JSON.stringify(invitation.events||[])) !== signed.eventsSha256) throw Error('Empreinte du journal incorrecte.');
  return { booking, property, guest, invitation, signed, reference:contractReference(booking,signed) };
}

function html(record, embeddedArabicFont = '') {
  const {booking,property,guest,invitation,signed,reference} = record;
  const lang=['fr','ar','en'].includes(signed.contract?.lang)?signed.contract.lang:'fr';
  const ar = lang === 'ar';
  const labels={
    fr:{demo:'Démonstration locale · signature électronique simple · horodatage serveur non certifié',booking:'Réservation',reference:'Référence',property:'Logement',stay:'Séjour',source:'Provenance',occupants:'Occupants',total:'Prix total',deposit:'Caution',responsible:'Responsable',adults:'Autres adultes',children:'Enfants',contract:'Contrat accepté',rules:'Règlement accepté',version:'Version',exact:'texte exact accepté',acceptance:'Acceptations et consentement',acceptedAt:'Règlement accepté le',pledges:'Engagements individuels acceptés',general:'Déclarations générales',consent:'Consentement électronique explicite',final:'Confirmation finale',signature:'Signature et empreintes',signer:'Signataire déclaré',signedAt:'Signé le (serveur)',events:'Journal des événements',yes:'Oui',unknown:'Non documenté dans cet ancien dossier',missing:'Image de signature absente dans ce dossier ancien.'},
    en:{demo:'Local demonstration · simple electronic signature · uncertified server timestamp',booking:'Booking',reference:'Reference',property:'Property',stay:'Stay',source:'Source',occupants:'Guests',total:'Total price',deposit:'Deposit',responsible:'Responsible guest',adults:'Other adults',children:'Children',contract:'Accepted agreement',rules:'Accepted house rules',version:'Version',exact:'exact accepted text',acceptance:'Acceptances and consent',acceptedAt:'Rules accepted at',pledges:'Individual pledges accepted',general:'General declarations',consent:'Explicit electronic signature consent',final:'Final confirmation',signature:'Signature and hashes',signer:'Declared signer',signedAt:'Signed at (server)',events:'Event log',yes:'Yes',unknown:'Not recorded in this older file',missing:'Signature image unavailable in this older file.'},
    ar:{demo:'عرض محلي · توقيع إلكتروني بسيط · وقت الخادم غير معتمد',booking:'الحجز',reference:'المرجع',property:'السكن',stay:'الإقامة',source:'المصدر',occupants:'الشاغلون',total:'السعر الإجمالي',deposit:'التأمين',responsible:'المسافر المسؤول',adults:'البالغون الآخرون',children:'الأطفال',contract:'العقد المقبول',rules:'النظام الداخلي المقبول',version:'الإصدار',exact:'النص المقبول كما هو',acceptance:'القبول والموافقة',acceptedAt:'قبول النظام في',pledges:'التعهدات الفردية المقبولة',general:'الإقرارات العامة',consent:'الموافقة الصريحة على التوقيع الإلكتروني',final:'التأكيد النهائي',signature:'التوقيع والبصمات',signer:'الموقع المصرح به',signedAt:'تاريخ التوقيع (الخادم)',events:'سجل الأحداث',yes:'نعم',unknown:'غير موثق في هذا الملف القديم',missing:'صورة التوقيع غير متوفرة في هذا الملف القديم.'}
  }[lang];
  const row = (label,value) => `<p><strong>${esc(label)}</strong> ${esc(value)}</p>`;
  const rules = signed.rules?.articles || [];
  const text = signed.contract?.text || [];
  const adults = (guest.adults || []).map(a => `${a.firstName} ${a.lastName}`).join(' · ');
  const children = (guest.children || []).map(c => c.firstName).join(' · ');
  const checks = invitation.acceptance?.checks || {};
  const signature = signed.signaturePng?.startsWith('data:image/png;base64,') ? `<img class="signature" src="${signed.signaturePng}" alt="Signature"/>` : `<p>${esc(labels.missing)}</p>`;
  return `<!doctype html><html lang="${esc(signed.contract?.lang||'fr')}" dir="${ar?'rtl':'ltr'}"><head><meta charset="utf-8"><style>
    ${embeddedArabicFont ? `@font-face{font-family:'V05 Naskh Arabic';src:url(data:font/ttf;base64,${embeddedArabicFont}) format('truetype')}` : ''}
    @page{size:A4;margin:18mm 17mm 20mm}body{font:11pt/1.55 'V05 Naskh Arabic','Noto Sans Arabic','Noto Sans',sans-serif;color:#143646}h1,h2{color:#143646;break-after:avoid}h1{font-size:21pt}h2{font-size:13pt;margin-top:18pt}p{margin:4pt 0;white-space:pre-wrap;overflow-wrap:anywhere}section{break-inside:avoid}.muted{color:#667680;font-size:9pt}.signature{max-width:220px;max-height:90px;border:1px solid #ccd8db;padding:8px}.hash{font:8pt/1.5 monospace;overflow-wrap:anywhere;direction:ltr;text-align:left}.rule{break-inside:avoid}.head{border-bottom:2px solid #b77e4c;padding-bottom:12px;margin-bottom:18px}
  </style></head><body><div class="head"><h1>RYAD AL BAHR · ${esc(property.name)}</h1><p>${esc(property.place)} · ${esc(reference)}</p><p class="muted">${esc(labels.demo)}</p></div>
  <section><h2>${esc(labels.booking)}</h2>${row(labels.reference,booking.reference)}${row(labels.property,`${property.name} — ${property.place}`)}${row(labels.stay,`${booking.arrival} → ${booking.departure}`)}${row(labels.source,booking.source)}${row(labels.occupants,`${booking.adults} / ${booking.children}`)}${row(labels.total,`${booking.totalMad ?? "—"} MAD`)}${row(labels.deposit,`${booking.depositMad ?? "—"} MAD`)}${row(labels.responsible,`${guest.primary.firstName} ${guest.primary.lastName}`)}${adults?row(labels.adults,adults):''}${children?row(labels.children,children):''}</section>
  <section><h2>${esc(labels.contract)} · ${esc(lang)}</h2>${text.map(line=>`<p>${esc(line)}</p>`).join('')}</section>
  <h2>${esc(labels.rules)} · ${esc(signed.rules?.id||'')}</h2><p class="muted">${esc(labels.version)} ${esc(signed.rules?.version)} · ${esc(signed.rules?.createdAt)} · ${esc(labels.exact)}</p>${rules.map(a=>`<p class="rule"><strong>${esc(a.number)}.</strong> ${esc(a.text)}</p>`).join('')}
  <section><h2>${esc(labels.acceptance)}</h2>${row(labels.acceptedAt,invitation.acceptance.acceptedAt)}${row(labels.pledges,Object.entries(checks).filter(([,v])=>v===true).map(([k])=>k).join(', '))}${row(labels.general,signed.confirmation ? Object.entries(signed.confirmation.generalChecks||{}).filter(([,v])=>v===true).map(([k])=>k).join(', ') : labels.unknown)}${row(labels.consent,signed.confirmation?.electronicConsent===true?labels.yes:labels.unknown)}${row(labels.final,signed.confirmation?.preparedAt||labels.unknown)}</section>
  <section><h2>${esc(labels.signature)}</h2>${row(labels.signer,signed.signer)}${row(labels.signedAt,signed.signedAt)}${signature}<p class="hash">SHA-256 receipt: ${esc(signed.sha256)}<br>SHA-256 content: ${esc(signed.contentSha256||labels.unknown)}<br>SHA-256 signature: ${esc(signed.signatureSha256)}<br>SHA-256 events: ${esc(signed.eventsSha256||labels.unknown)}</p></section>
  <h2>${esc(labels.events)}</h2>${(invitation.events||[]).map(e=>`<p>${esc(e.at)} · ${esc(e.type)}${e.contentSha256?` · ${esc(e.contentSha256)}`:''}</p>`).join('')}</body></html>`;
}

export async function renderPdf(record) {
  const serverless = process.env.V05_SERVERLESS === '1';
  const binary = serverless ? (await import('@sparticuz/chromium')).default : null;
  const embeddedArabicFont = serverless ? (await readFile(assetPath('fonts/NotoNaskhArabic-Regular.ttf'))).toString('base64') : '';
  const browser = await chromium.launch({
    executablePath: serverless ? await binary.executablePath() : process.env.V05_MINI_CHROMIUM_PATH || (process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium'),
    ...(serverless ? { args: binary.args } : {}),
    headless:true,
    chromiumSandbox:!serverless,
    timeout:20000,
  });
  try {
    const page = await browser.newPage({ javaScriptEnabled:false, offline:true });
    await page.setContent(html(record, embeddedArabicFont), { waitUntil:'load' });
    if (serverless) await page.evaluate(() => document.fonts.ready);
    return Buffer.from(await page.pdf({ format:'A4', printBackground:true, preferCSSPageSize:true, displayHeaderFooter:true, headerTemplate:'<span></span>', footerTemplate:`<div style="font:8px sans-serif;width:100%;text-align:center;color:#667680">${esc(record.reference)} · <span class="pageNumber"></span> / <span class="totalPages"></span></div>` }));
  } finally { await browser.close(); }
}

export async function attachPdf(data, invitation) {
  invitation.signed.eventsSha256 = sha(JSON.stringify(invitation.events||[]));
  const record = signedRecord(data, invitation);
  const pdf = await renderPdf(record);
  invitation.signed.pdfBase64 = pdf.toString('base64');
  invitation.signed.pdfSha256 = sha(pdf);
  return pdf;
}

export async function pdfFor(data, invitation) {
  const record = signedRecord(data, invitation);
  return record.signed.pdfBase64 ? Buffer.from(record.signed.pdfBase64,'base64') : renderPdf(record);
}

function tar(files) {
  const blocks=[];
  for(const [name,bytes] of Object.entries(files)) {
    const data=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);
    const h=Buffer.alloc(512);
    h.write(name,0,100,'utf8');h.write('0000600\0',100);h.write('0000000\0',108);h.write('0000000\0',116);
    h.write(data.length.toString(8).padStart(11,'0')+'\0',124);h.write('00000000000\0',136);h.fill(32,148,156);h.write('0',156);h.write('ustar\0',257);h.write('00',263);
    const sum=h.reduce((a,b)=>a+b,0);h.write(sum.toString(8).padStart(6,'0')+'\0 ',148);
    blocks.push(h,data,Buffer.alloc((512-data.length%512)%512));
  }
  blocks.push(Buffer.alloc(1024));return gzipSync(Buffer.concat(blocks));
}

export async function evidenceBundle(data, invitation) {
  const root=invitation.kind==='companion'?data.invitations.find(i=>i.id===invitation.parentId):invitation;
  if(!root?.signed) throw Error('Dossier principal non signé.');
  const members=[root,...data.invitations.filter(i=>i.kind==='companion'&&i.parentId===root.id&&i.signed)];
  const files={};const records=[];
  for(const member of members) {
    const record=signedRecord(data,member);
    const base=record.reference;
    const pdf=await pdfFor(data,member);
    files[`${base}.pdf`]=pdf;
    if(record.signed.signaturePng) files[`${base}-signature.png`]=Buffer.from(record.signed.signaturePng.split(',')[1],'base64');
    const {signaturePng,pdfBase64,...signed}=record.signed;
    records.push({reference:base,kind:member.kind||'primary',booking:record.booking,property:record.property,guest:record.guest,acceptance:member.acceptance,signed,events:member.events||[],pdfFile:`${base}.pdf`,signatureFile:signaturePng?`${base}-signature.png`:null});
  }
  files['dossier.json']=JSON.stringify({schema:'ryad-v05-mini-evidence-1',complete:members.length===1+(root.guest?.adults||[]).filter(a=>a.signatureRequired).length,records},null,2)+'\n';
  files['README.txt']='RYAD AL BAHR V05 MINI — DOSSIER DE PREUVES LOCAL\nDonnées fictives uniquement. Signature électronique simple ; aucun horodatage certifié ni vérification d’identité.\nLes PDF contiennent les versions acceptées. dossier.json conserve les instantanés et événements.\nAprès extraction, exécuter : node verifier.mjs\nConserver séparément l’empreinte SHA-256 de l’archive pour détecter un remplacement complet.\n';
  files['verifier.mjs']=await readFile(assetPath('verify-export.mjs'));
  const manifest={schema:'ryad-v05-mini-manifest-1',files:Object.fromEntries(Object.entries(files).map(([name,bytes])=>[name,sha(bytes)]))};
  files['manifest.json']=JSON.stringify(manifest,null,2)+'\n';
  const bundle=tar(files);
  return {bundle,sha256:sha(bundle),complete:JSON.parse(files['dossier.json']).complete,reference:contractReference(data.bookings.find(b=>b.id===root.bookingId),root.signed)};
}
