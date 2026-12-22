import { createHash, randomBytes } from 'node:crypto';
import { PNG } from 'pngjs';

export const pledges = ['accuracy','houseRules','noParties','neighbors','noSmoking','noVisitors','pool','cameras','reportIssues','damage','contract'];
const hash = value => createHash('sha256').update(value).digest('hex');
export const contractDigest = (contract, rules) => hash(JSON.stringify({ contract, rules }));
export function currentDigest(invitation, booking, guest, property, rules) {
  return contractDigest(contractFor(booking, guest, property, invitation.acceptance.contract.lang), rules);
}
export function prepareSignature(invitation, booking, guest, property, rules, input, now = new Date()) {
  if (invitation.signed) throw Error('Dossier déjà signé.');
  if (!invitation.acceptance?.contentSha256) throw Error('Relisez et acceptez la version actuelle du contrat.');
  const current = currentDigest(invitation, booking, guest, property, rules);
  if (current !== invitation.acceptance.contentSha256) throw Error('Le contrat a changé. Relisez-le avant de signer.');
  if (input.contentSha256 !== current) throw Error('Le contrat affiché a changé. Relisez-le avant de signer.');
  if (!input.generalChecks || ['identityDeclared','contractRead','rulesRead'].some(key => input.generalChecks[key] !== true)) throw Error('Confirmez les trois déclarations générales.');
  if (input.electronicConsent !== true) throw Error('Le consentement à la signature électronique est requis.');
  const full = `${guest.primary.firstName} ${guest.primary.lastName}`.replace(/\s+/g,' ').trim();
  if (String(input.signer||'').trim().toLocaleLowerCase('fr') !== full.toLocaleLowerCase('fr')) throw Error('Le nom du signataire ne correspond pas.');
  const signatureSha256 = inspectSignature(input.signature);
  return { id:randomBytes(16).toString('hex'), contentSha256:current, signatureSha256, signer:full, preparedAt:now.toISOString(), generalChecks:{identityDeclared:true,contractRead:true,rulesRead:true}, electronicConsent:true, emailOtp:{enabled:false,status:'not_configured'} };
}
export function confirmSignature(invitation, booking, guest, property, rules, input, now = new Date()) {
  const intent = invitation.signatureIntent;
  if (!intent || input.confirm !== true || input.intentId !== intent.id) throw Error('Confirmation finale invalide ou contrat changé. Relisez-le.');
  if (input.contentSha256 !== intent.contentSha256 || currentDigest(invitation, booking, guest, property, rules) !== intent.contentSha256) throw Error('Le contrat a changé. Relisez-le avant de signer.');
  if (inspectSignature(input.signature) !== intent.signatureSha256) throw Error('La signature a changé. Recommencez la confirmation.');
  if (String(input.signer||'').trim().toLocaleLowerCase('fr') !== intent.signer.toLocaleLowerCase('fr')) throw Error('Le signataire a changé. Recommencez la confirmation.');
  const receipt = makeReceipt(invitation, booking, guest, property, input.signature, input.signer, now);
  receipt.confirmation = structuredClone(intent);
  receipt.contentSha256 = intent.contentSha256;
  return receipt;
}
export const defaultRules = ['harhoura','marchica'].map(propertyId=>({ propertyId, version:1, id:`${propertyId}-v1`, createdAt:'2026-12-18T00:00:00.000Z', demo:true, articles:Array.from({length:28},(_,i)=>({number:i+1,text:`Texte de démonstration — article ${i+1}. À remplacer par le règlement définitif du logement.`})) }));
export function activeRules(data, propertyId) { const rules=(data.rules||defaultRules).filter(r=>r.propertyId===propertyId); return rules.at(-1); }
export function newRuleVersion(data, propertyId, articles, now=new Date()) {
  if (!['harhoura','marchica'].includes(propertyId) || !Array.isArray(articles) || articles.length!==28 || articles.some(a=>typeof a!=='string'||!a.trim()||a.length>3000)) throw Error('Le règlement doit contenir 28 articles renseignés.');
  data.rules ||= structuredClone(defaultRules);
  const version=activeRules(data,propertyId).version+1;
  const rule={propertyId,version,id:`${propertyId}-v${version}`,createdAt:now.toISOString(),demo:false,articles:articles.map((text,i)=>({number:i+1,text:text.trim()}))};
  data.rules.push(rule);return rule;
}
export function contractFor(booking, guest, property, lang='fr') {
  const name=`${guest.primary.firstName} ${guest.primary.lastName}`;
  const locale={fr:'fr-MA',en:'en-GB',ar:'ar-MA'}[lang]||'fr-MA';
  const formatDate=value=>new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${value}T00:00:00Z`));
  const arrival=formatDate(booking.arrival),departure=formatDate(booking.departure);
  const priceText=booking.totalMad == null ? {fr:'non renseigné',en:'not specified',ar:'غير مذكور'}[lang] : booking.totalMad;
  const depositText=booking.depositMad == null ? {fr:'non renseignée',en:'not specified',ar:'غير مذكور'}[lang] : booking.depositMad;
  const cancellationText=booking.cancellation || {fr:'voir les conditions de la réservation confirmée séparément',en:'see the separately confirmed booking terms',ar:'راجع شروط الحجز المؤكدة بشكل منفصل'}[lang];
  const channel={fr:{booking:'Booking.com',direct:'directe',other:'autre canal'},en:{booking:'Booking.com',direct:'direct',other:'another channel'},ar:{booking:'Booking.com',direct:'مباشر',other:'عبر قناة أخرى'}}[lang]?.[booking.source] || booking.source;
  const common={reference:booking.reference,source:booking.source,property:property.name,place:property.place,guest:name,arrival:booking.arrival,departure:booking.departure,adults:booking.adults,children:booking.children,totalMad:booking.totalMad,depositMad:booking.depositMad,cancellation:booking.cancellation};
  const text={
    fr:[`Contrat de location saisonnière — ${booking.reference}`,`Parties : Ryad Al Bahr (propriétaire ou gestionnaire) et ${name} (voyageur responsable).`,`Logement : ${property.name}, ${property.place}. Séjour du ${arrival} au ${departure}. Occupants : ${booking.adults} adulte(s) et ${booking.children} enfant(s).`,`Prix total : ${priceText} MAD. Caution éventuelle : ${depositText} MAD.`,booking.source==='airbnb'?'Annulation : les conditions de la réservation Airbnb s’appliquent.':`Annulation : ${cancellationText}`,booking.source==='airbnb'?'Réservation Airbnb : les conditions convenues sur Airbnb restent applicables. Ce document ne les remplace ni ne les modifie.':booking.source==='direct'&&!booking.quickCheckin?'Réservation directe : les conditions indiquées dans la réservation s’appliquent.':`Réservation ${channel} : les conditions convenues lors de la réservation restent applicables. Ce document ne les remplace ni ne les modifie.`,`Le gestionnaire met le logement à disposition pour le séjour convenu. Le voyageur respecte le règlement intérieur et restitue le logement dans l’état d’usage normal.`,`Toute dégradation imputable est signalée et examinée contradictoirement ; aucune retenue automatique n’est créée par ce document.`,`Le départ a lieu à la date prévue. Les modalités pratiques sont communiquées séparément par le gestionnaire.`],
    en:[`Seasonal rental agreement — ${booking.reference}`,`Parties: Ryad Al Bahr (owner or manager) and ${name} (responsible guest).`,`Property: ${property.name}, ${property.place}. Stay from ${arrival} to ${departure}. Guests: ${booking.adults} adult(s) and ${booking.children} child(ren).`,`Total price: ${priceText} MAD. Possible deposit: ${depositText} MAD.`,booking.source==='airbnb'?'Cancellation: the terms of the Airbnb reservation apply.':`Cancellation: ${cancellationText}`,booking.source==='airbnb'?'Airbnb booking: the terms agreed on Airbnb continue to apply. This document does not replace or change them.':booking.source==='direct'&&!booking.quickCheckin?'Direct booking: the cancellation terms in the booking apply.':`${channel} booking: the terms agreed when booking remain applicable. This document does not replace or change them.`,`The manager makes the property available for the agreed stay. The guest follows the house rules and returns the property in normal condition.`,`Any attributable damage is reported and assessed with both parties; this document creates no automatic deduction.`,`Departure is on the agreed date. Practical details are provided separately by the manager.`],
    ar:[`عقد كراء موسمي — ${booking.reference}`,`الأطراف: رياض البحر (المالك أو المسير) و${name} (المسافر المسؤول).`,`السكن: ${property.name}، ${property.place}. الإقامة من ${arrival} إلى ${departure}. الشاغلون: ${booking.adults} بالغ و${booking.children} طفل.`,`السعر الإجمالي: ${priceText} درهم. التأمين المحتمل: ${depositText} درهم.`,booking.source==='airbnb'?'الإلغاء: تطبق شروط حجز Airbnb.':`الإلغاء: ${cancellationText}`,booking.source==='airbnb'?'حجز Airbnb: تبقى الشروط المتفق عليها عبر Airbnb سارية. هذه الوثيقة لا تستبدلها ولا تغيّرها.':booking.source==='direct'&&!booking.quickCheckin?'حجز مباشر: تُطبق شروط الحجز المذكورة.':`حجز ${channel}: تبقى الشروط المتفق عليها عند الحجز سارية. هذه الوثيقة لا تستبدلها ولا تغيّرها.`,`يوفر المسير السكن للمدة المتفق عليها. يحترم المسافر النظام الداخلي ويعيد السكن في حالته العادية.`,`يُبلغ عن أي ضرر منسوب إلى المستأجر ويُفحص بمشاركة الطرفين؛ لا تنشئ هذه الوثيقة اقتطاعاً تلقائياً.`,`تكون المغادرة في التاريخ المحدد. تُرسل التفاصيل العملية بشكل منفصل.`]
  }[lang]||[];
  return {...common,lang,text};
}
export function validatePledges(checks) { if (!checks || typeof checks!=='object'||pledges.some(key=>checks[key]!==true)) throw Error('Chaque engagement doit être accepté individuellement.'); return Object.fromEntries(pledges.map(key=>[key,true])); }
export function inspectSignature(dataUrl) {
  if (typeof dataUrl!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)||dataUrl.length>500000) throw Error('Signature invalide.');
  let png;try{png=PNG.sync.read(Buffer.from(dataUrl.split(',')[1],'base64'));}catch{throw Error('Signature invalide.');}
  if (png.width<100||png.height<40||png.width>3000||png.height>1500) throw Error('Signature invalide.');
  let ink=0,minX=png.width,maxX=0,minY=png.height,maxY=0;
  for(let y=0;y<png.height;y++)for(let x=0;x<png.width;x++){const i=(y*png.width+x)*4;if(png.data[i+3]>100&&png.data[i]<160&&png.data[i+1]<160&&png.data[i+2]<160){ink++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}}
  if(ink<40||maxX-minX<15||maxY-minY<4) throw Error('La signature est vide ou trop courte.');
  return hash(Buffer.from(dataUrl.split(',')[1],'base64'));
}
export function makeReceipt(invitation, booking, guest, property, signature, signer, now=new Date()) {
  if(invitation.signed) throw Error('Ce dossier est déjà signé.');
  if(!invitation.acceptance) throw Error('Le règlement doit être accepté avant la signature.');
  const full=`${guest.primary.firstName} ${guest.primary.lastName}`.replace(/\s+/g,' ').trim();
  if(String(signer||'').trim().toLocaleLowerCase('fr')!==full.toLocaleLowerCase('fr')) throw Error('Le nom du signataire doit correspondre au voyageur principal.');
  const signatureSha256=inspectSignature(signature);
  const payload={booking,guest,property,acceptance:invitation.acceptance,signatureSha256,signer:full,signedAt:now.toISOString(),...(invitation.signatureIntent?{confirmation:invitation.signatureIntent}:{})};
  return {id:randomBytes(16).toString('hex'),signedAt:now.toISOString(),sha256:hash(JSON.stringify(payload)),signatureSha256,signaturePng:signature,signer:full,contract:invitation.acceptance.contract,rules:invitation.acceptance.rules};
}
