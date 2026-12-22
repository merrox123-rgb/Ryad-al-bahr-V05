import { properties } from './properties.mjs';
const text = (value, max = 120) => String(value ?? '').trim().slice(0, max);
const isoDate = value => { const date = new Date(`${value}T00:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value; };
const email = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const groups = ['family','couple','friends','solo'];
const nationalityKind = value => {
  const normalized=String(value||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if (!normalized) return 'unknown';
  return /maroc|morocc|مغرب|^ma$/.test(normalized) ? 'moroccan' : 'foreign';
};
export function groupIssues(guest = {}) {
  const issues={};const adults=(guest.adults||[]).length+1,children=(guest.children||[]).length;
  if (!groups.includes(guest.groupTravel)) issues.groupTravel='required';
  else if ((guest.groupTravel==='solo'&&(adults!==1||children!==0))||(guest.groupTravel==='couple'&&(adults!==2||children!==0))) issues.groupTravel='composition';
  if (guest.groupTravel==='family'&&children>0&&!['yes','no','unsure'].includes(guest.childrenOwn)) issues.childrenOwn='required';
  return issues;
}
export function marriagePolicy(guest = {}) {
  const group=guest.groupTravel,adults=guest.adults||[],children=guest.children||[];
  if (!groups.includes(group)) return 'undetermined';
  if (group==='friends'||group==='solo') return 'not_requested';
  const nationalities=[guest.primary?.nationality,...adults.map(a=>a.nationality)].map(nationalityKind);
  if (group==='couple') {
    if (adults.length!==1||children.length!==0||nationalities.includes('unknown')) return 'undetermined';
    return nationalities.every(value=>value==='moroccan')?'required_demo':'not_requested';
  }
  if (children.length===0) return 'not_requested';
  if (guest.childrenOwn!=='yes'||nationalities.includes('unknown')) return 'undetermined';
  return nationalities.every(value=>value==='moroccan')?'optional_demo':'not_requested';
}
export function groupSummary(guest) {
  return { composition:!guest?'pending':groups.includes(guest.groupTravel)?guest.groupTravel:'legacy', certificatePolicy:guest?marriagePolicy(guest):'undetermined', certificateReceived:false };
}
export function primaryIssues(primary = {}) {
  const issues = {};
  for (const key of ['firstName','lastName','nationality','residenceCountry','phone','documentType']) if (!String(primary[key] ?? '').trim()) issues[`primary.${key}`] = 'required';
  const birthDate = String(primary.birthDate ?? '').trim();
  if (!birthDate) issues['primary.birthDate'] = 'required';
  else if (!isoDate(birthDate)) issues['primary.birthDate'] = 'date';
  else if (birthDate >= new Date().toISOString().slice(0, 10)) issues['primary.birthDate'] = 'pastDate';
  if (primary.email && !email(String(primary.email).trim())) issues['primary.email'] = 'email';
  if (primary.phone && !/^\+[1-9]\d{6,14}$/.test(String(primary.phone).replace(/[\s().-]/g,''))) issues['primary.phone'] = 'phone';
  if (primary.documentType && !['cin','passport'].includes(primary.documentType)) issues['primary.documentType'] = 'documentType';
  return issues;
}
export function companionIssues(guest = {}, booking = {}) {
  const issues = {};
  const adults = Array.isArray(guest.adults) ? guest.adults : [];
  const children = Array.isArray(guest.children) ? guest.children : [];
  if (adults.length + children.length + 1 > (properties.find(p=>p.id===booking.propertyId)?.maxOccupants || 0)) issues.occupants = 'occupants';
  adults.forEach((adult, index) => {
    if (!String(adult.firstName ?? '').trim()) issues[`adults.${index}.firstName`] = 'required';
    if (!String(adult.lastName ?? '').trim()) issues[`adults.${index}.lastName`] = 'required';
    if (adult.signatureRequired && !String(adult.email ?? '').trim()) issues[`adults.${index}.email`] = 'required';
    else if (adult.email && !email(String(adult.email).trim())) issues[`adults.${index}.email`] = 'email';
    if (['couple','family'].includes(guest.groupTravel) && !String(adult.nationality ?? '').trim()) issues[`adults.${index}.nationality`] = 'required';
  });
  children.forEach((child, index) => { if (!String(child.firstName ?? '').trim()) issues[`children.${index}.firstName`] = 'required'; });
  return issues;
}
export class GuestFieldsError extends Error {
  constructor(stage, fields) { super('Veuillez corriger les champs indiqués.'); this.name='GuestFieldsError'; this.stage=stage; this.fields=fields; }
}
const forbidden = /cin|passportnumber|documentnumber|identityimage|identityphoto|recto|verso|upload|file|base64|photo|picture|marriagecertificate|certificatdemariage|marriageproof/i;
export function rejectIdentityFields(value) {
  if (!value || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value)) {
    if (forbidden.test(key)) throw Error('Le dépôt de justificatifs est désactivé.');
    if (item && typeof item === 'object') rejectIdentityFields(item);
  }
}
export function normalizeGuest(input, booking) {
  rejectIdentityFields(input);
  const primary = input.primary || {};
  const adults = Array.isArray(input.adults) ? input.adults : [];
  const children = Array.isArray(input.children) ? input.children : [];
  if (adults.length + children.length + 1 > (properties.find(p=>p.id===booking.propertyId)?.maxOccupants || 0)) throw new GuestFieldsError(1,{occupants:'occupants'});
  const result = {
    groupTravel:groups.includes(input.groupTravel)?input.groupTravel:'', childrenOwn:['yes','no','unsure'].includes(input.childrenOwn)?input.childrenOwn:'',
    primary: { firstName:text(primary.firstName), lastName:text(primary.lastName), nationality:text(primary.nationality), birthDate:text(primary.birthDate,10), residenceCountry:text(primary.residenceCountry), residenceCity:text(primary.residenceCity), phone:text(primary.phone,40), email:text(primary.email,160), documentType:text(primary.documentType,20) },
    adults:adults.map(a=>({ firstName:text(a.firstName), lastName:text(a.lastName), nationality:text(a.nationality), email:text(a.email,160), signatureRequired:Boolean(a.signatureRequired) })),
    children:children.map(c=>({ firstName:text(c.firstName) })),
  };
  if (JSON.stringify(result).length > 12000) throw Error('Formulaire trop long.');
  return result;
}
export function validateGuest(guest, booking) {
  const value = normalizeGuest(guest, booking);
  const group=groupIssues(value);if(Object.keys(group).length)throw new GuestFieldsError(1,group);
  const primary = primaryIssues(value.primary);
  if (Object.keys(primary).length) throw new GuestFieldsError(2, primary);
  const companions = companionIssues(value, booking);
  if (Object.keys(companions).length) throw new GuestFieldsError(3, companions);
  return value;
}
export function validatePrimary(guest, booking) {
  const value = normalizeGuest(guest, booking);
  const group=groupIssues(value);if(Object.keys(group).length)throw new GuestFieldsError(1,group);
  const issues = primaryIssues(value.primary);
  if (Object.keys(issues).length) throw new GuestFieldsError(2, issues);
  return value;
}
