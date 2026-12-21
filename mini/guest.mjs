import { properties } from './properties.mjs';
const text = (value, max = 120) => String(value ?? '').trim().slice(0, max);
const isoDate = value => { const date = new Date(`${value}T00:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value; };
const email = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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
  });
  children.forEach((child, index) => { if (!String(child.firstName ?? '').trim()) issues[`children.${index}.firstName`] = 'required'; });
  return issues;
}
export class GuestFieldsError extends Error {
  constructor(stage, fields) { super('Veuillez corriger les champs indiqués.'); this.name='GuestFieldsError'; this.stage=stage; this.fields=fields; }
}
const forbidden = /cin|passportnumber|documentnumber|identityimage|identityphoto|recto|verso|upload|file|base64|photo|picture/i;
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
    primary: { firstName:text(primary.firstName), lastName:text(primary.lastName), nationality:text(primary.nationality), birthDate:text(primary.birthDate,10), residenceCountry:text(primary.residenceCountry), residenceCity:text(primary.residenceCity), phone:text(primary.phone,40), email:text(primary.email,160), documentType:text(primary.documentType,20) },
    adults:adults.map(a=>({ firstName:text(a.firstName), lastName:text(a.lastName), email:text(a.email,160), signatureRequired:Boolean(a.signatureRequired) })),
    children:children.map(c=>({ firstName:text(c.firstName) })),
  };
  if (JSON.stringify(result).length > 12000) throw Error('Formulaire trop long.');
  return result;
}
export function validateGuest(guest, booking) {
  const value = normalizeGuest(guest, booking);
  const primary = primaryIssues(value.primary);
  if (Object.keys(primary).length) throw new GuestFieldsError(2, primary);
  const companions = companionIssues(value, booking);
  if (Object.keys(companions).length) throw new GuestFieldsError(3, companions);
  return value;
}
export function validatePrimary(guest, booking) {
  const value = normalizeGuest(guest, booking);
  const issues = primaryIssues(value.primary);
  if (Object.keys(issues).length) throw new GuestFieldsError(2, issues);
  return value;
}
