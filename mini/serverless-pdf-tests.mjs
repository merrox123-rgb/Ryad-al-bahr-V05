import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PNG } from 'pngjs';
import { createBooking, createInvitation, properties } from './domain.mjs';
import { contractFor, defaultRules, makeReceipt } from './agreement.mjs';
import { attachPdf, signedRecord } from './evidence.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const names = { fr:['Amina','Fictive'], ar:['أمينة','اختبار'], en:['Amina','Example'] };

for (const lang of ['fr','ar','en']) test(`PDF serverless ${lang} : langue et empreinte`, async () => {
  const booking = createBooking({ propertyId:'harhoura', source:'direct', firstName:'Amina', lastName:'Fictive', phone:'+212600000000', email:'amina@example.invalid', arrival:'2027-05-10', departure:'2027-05-13', adults:1, children:0, totalMad:3000, depositMad:500, cancellation:'Annulation gratuite 48 h avant.', status:'confirmed' }, []);
  const invitation = createInvitation(booking, 72).invitation;
  const [firstName,lastName] = names[lang];
  const guest = {primary:{firstName,lastName,email:'amina@example.invalid'},adults:[],children:[]};
  const property = properties.find(p => p.id === 'harhoura');
  invitation.guest = guest;
  invitation.acceptance = { contract:contractFor(booking,guest,property,lang), rules:defaultRules[0], checks:{accuracy:true}, acceptedAt:'2027-01-01T12:00:00.000Z' };
  const png = new PNG({width:220,height:80}); png.data.fill(255);
  for (let x=30;x<180;x++) for (let y=25;y<35;y++) {
    const n=(y*220+x)*4; png.data[n]=30; png.data[n+1]=30; png.data[n+2]=30;
  }
  invitation.signed = makeReceipt(invitation,booking,guest,property,'data:image/png;base64,'+PNG.sync.write(png).toString('base64'),`${firstName} ${lastName}`);
  invitation.events = [{type:'signature_confirmed',at:invitation.signed.signedAt}];
  const data = {bookings:[booking],invitations:[invitation],rules:defaultRules};
  const pdf = await attachPdf(data,invitation);
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
  assert.equal(invitation.signed.pdfSha256,sha(pdf));
  assert.equal(signedRecord(data,invitation).signed.contract.lang,lang);
});
