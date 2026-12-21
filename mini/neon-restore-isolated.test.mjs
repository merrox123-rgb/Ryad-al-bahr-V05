import test from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { createBooking, createInvitation, properties } from './domain.mjs';
import { contractFor, defaultRules, makeReceipt } from './agreement.mjs';
import { attachPdf } from './evidence.mjs';
import { sealBackup } from './secure-backup.mjs';
import { restoreArchiveIsolated } from './neon-restore-isolated.mjs';

test('restauration isolée : deux logements, contrat signé et invitation non signée', async t => {
  if (process.env.V05_RESTORE_TEST !== '1') { t.skip('Exécution Docker explicite requise.'); return; }
  const base = { source:'direct', firstName:'Amina', lastName:'Fictive', phone:'+212600000000', email:'amina@example.invalid',
    arrival:'2027-05-10', departure:'2027-05-13', adults:1, children:0, totalMad:1500, depositMad:0,
    cancellation:'Conditions fictives.', status:'confirmed' };
  const first = createBooking({ ...base, propertyId:'harhoura' }, []);
  const second = createBooking({ ...base, propertyId:'marchica', firstName:'Karim' }, [first]);
  const signed = createInvitation(first,72).invitation;
  const unsigned = createInvitation(second,72).invitation;
  const guest = { primary:{firstName:'Amina',lastName:'Fictive',email:'amina@example.invalid'},adults:[],children:[] };
  const property = properties.find(p => p.id === 'harhoura');
  signed.guest = guest;
  signed.acceptance = { contract:contractFor(first,guest,property,'fr'),rules:defaultRules[0],checks:{accuracy:true},acceptedAt:'2027-01-01T12:00:00.000Z' };
  const png = new PNG({width:220,height:80}); png.data.fill(255);
  for(let x=30;x<180;x++)for(let y=25;y<35;y++){const n=(y*220+x)*4;png.data[n]=30;png.data[n+1]=30;png.data[n+2]=30;}
  signed.signed = makeReceipt(signed,first,guest,property,'data:image/png;base64,'+PNG.sync.write(png).toString('base64'),'Amina Fictive');
  signed.events = [{type:'signature_confirmed',at:signed.signed.signedAt}];
  const snapshot = { ownerId:'05000000-0000-4000-8000-000000000005', bookings:[first,second], invitations:[signed,unsigned], rules:defaultRules };
  await attachPdf(snapshot,signed);
  const phrase = 'Phrase synthétique de restauration isolée V05';
  const result = await restoreArchiveIsolated({archive:sealBackup(snapshot,phrase),passphrase:phrase});
  assert.equal(result.bookings,2);
  assert.equal(result.invitations,2);
});
