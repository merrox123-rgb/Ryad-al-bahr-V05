import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { properties } from './properties.mjs';
export { properties } from './properties.mjs';

export const statuses = ['confirmed', 'pending', 'cancelled'];
const hex = () => randomBytes(16).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const safeEqual = (a, b) => timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
const validDate = value => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const date = new Date(`${value}T00:00:00Z`); return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value; };
const sources = ['airbnb', 'booking', 'direct', 'other'];
const available = (data, bookings, editingId) => {
  if (bookings.some(b => b.id !== editingId && b.status !== 'cancelled' && b.propertyId === data.propertyId && data.arrival < b.departure && b.arrival < data.departure)) throw Error('Ce logement est déjà réservé sur ces dates.');
};
const referenceFor = (bookings, now) => {
  let reference;
  do { reference = `RAB-${now.toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(4).toString('hex').toUpperCase()}`; } while (bookings.some(b => b.reference === reference));
  return reference;
};

export function validateQuickBooking(input, bookings, editingId) {
  const data = { propertyId:String(input.propertyId || ''), source:String(input.source || ''), firstName:String(input.firstName || '').trim(), arrival:String(input.arrival || ''), departure:String(input.departure || '') };
  if (!properties.some(p => p.id === data.propertyId)) throw Error('Logement invalide.');
  if (!sources.includes(data.source)) throw Error('Provenance invalide.');
  if (!data.firstName) throw Error('Prénom du voyageur requis.');
  if (!validDate(data.arrival) || !validDate(data.departure) || data.arrival >= data.departure) throw Error('Dates de séjour invalides.');
  available(data, bookings, editingId);
  return data;
}

export function createQuickBooking(input, bookings, now = new Date()) {
  const data = validateQuickBooking(input, bookings);
  return { ...data, id:hex(), reference:referenceFor(bookings, now), lastName:'', phone:'', email:'', adults:null, children:null, totalMad:null, depositMad:null, cancellation:'', status:'confirmed', quickCheckin:true, createdAt:now.toISOString(), updatedAt:now.toISOString() };
}

export function validateBooking(input, bookings, editingId) {
  const data = {
    propertyId: String(input.propertyId || ''), source: String(input.source || ''),
    firstName: String(input.firstName || '').trim(), lastName: String(input.lastName || '').trim(),
    phone: String(input.phone || '').trim(), email: String(input.email || '').trim(),
    arrival: String(input.arrival || ''), departure: String(input.departure || ''),
    adults: Number(input.adults), children: Number(input.children),
    totalMad: Number(input.totalMad), depositMad: Number(input.depositMad || 0),
    cancellation: String(input.cancellation || '').trim(), status: String(input.status || 'confirmed'),
  };
  if (!properties.some(p => p.id === data.propertyId)) throw Error('Logement invalide.');
  if (!sources.includes(data.source)) throw Error('Provenance invalide.');
  if (!data.firstName || !data.lastName || !data.phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw Error('Coordonnées incomplètes ou invalides.');
  if (!validDate(data.arrival) || !validDate(data.departure) || data.arrival >= data.departure) throw Error('Dates de séjour invalides.');
  if (!Number.isInteger(data.adults) || data.adults < 1 || !Number.isInteger(data.children) || data.children < 0) throw Error('Nombre de voyageurs invalide.');
  if (data.adults + data.children > properties.find(p => p.id === data.propertyId).maxOccupants) throw Error('Capacité maximale du logement dépassée.');
  if (!Number.isFinite(data.totalMad) || data.totalMad < 0 || !Number.isFinite(data.depositMad) || data.depositMad < 0) throw Error('Montants invalides.');
  if (!data.cancellation || !statuses.includes(data.status)) throw Error('Conditions ou statut invalides.');
  if (data.status !== 'cancelled') available(data, bookings, editingId);
  return data;
}

export function createBooking(input, bookings, now = new Date()) {
  const data = validateBooking(input, bookings);
  return { ...data, id: hex(), reference:referenceFor(bookings, now), createdAt: now.toISOString(), updatedAt: now.toISOString() };
}

export function createInvitation(booking, hours, now = new Date()) {
  if (!Number.isInteger(hours) || hours < 1 || hours > 720) throw Error('Expiration : entre 1 et 720 heures.');
  if (booking.status === 'cancelled') throw Error('Réservation annulée.');
  const token = randomBytes(32).toString('base64url');
  // Keep a random hash in the legacy NOT NULL column; no access code is issued for new links.
  const codeHash = hash(randomBytes(32).toString('base64url'));
  return { invitation: { id: hex(), bookingId: booking.id, tokenHash: hash(token), codeHash, accessMode:'link', createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + hours * 3600000).toISOString(), sentAt: null, openedAt: null, revokedAt: null }, token, code: null };
}

export function invitationStatus(invitation, now = new Date()) {
  if (invitation.revokedAt) return 'revoked';
  if (now.toISOString() >= invitation.expiresAt) return 'expired';
  if (invitation.openedAt) return 'opened';
  if (invitation.sentAt) return 'sent';
  return 'prepared';
}

export function verifyInvitation(invitation, token, code, now = new Date()) {
  return invitationStatus(invitation, now) !== 'revoked' && invitationStatus(invitation, now) !== 'expired' && safeEqual(invitation.tokenHash, hash(token)) && (invitation.accessMode === 'link' || safeEqual(invitation.codeHash, hash(code)));
}

export function publicInvitation(invitation, now = new Date()) {
  const { tokenHash, codeHash, guest, signed, events, acceptance, signatureIntent, ...safe } = invitation;
  return { ...safe, status: invitationStatus(invitation, now), progress: signed ? 'completed' : invitation.rulesAcceptedAt ? 'rules_accepted' : invitation.informationCompletedAt ? 'information_completed' : invitation.guestStartedAt ? 'started' : invitation.openedAt ? 'opened' : 'prepared', signedAt:signed?.signedAt||null, milestones:{prepared:true,opened:!!invitation.openedAt,started:!!invitation.guestStartedAt,information:!!invitation.informationCompletedAt,rules:!!invitation.rulesAcceptedAt,signed:!!signed,completed:!!signed} };
}
