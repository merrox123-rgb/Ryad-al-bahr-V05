import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'node:crypto';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const context = 'RYAD-V05-PORTABLE-BACKUP-v1';
const aad = value => Buffer.from(JSON.stringify({ context, format:value.format, createdAt:value.createdAt, sha256:value.sha256 }));
export function sealBackup(snapshot, passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length < 20) throw Error('Phrase de sauvegarde trop courte.');
  const raw = Buffer.from(JSON.stringify(snapshot));
  if (raw.length > 100_000_000) throw Error('Sauvegarde trop grande.');
  const salt = randomBytes(16), iv = randomBytes(12);
  const result = { format:'RYAD-V05-BACKUP-v1', createdAt:new Date().toISOString(), sha256:digest(raw), salt:salt.toString('base64'), iv:iv.toString('base64') };
  const key = scryptSync(passphrase, salt, 32, { N: 1 << 15, maxmem: 64 * 1024 * 1024 });
  const cipher = createCipheriv('aes-256-gcm', key, iv); cipher.setAAD(aad(result));
  const encrypted = Buffer.concat([cipher.update(raw), cipher.final()]);
  result.tag=cipher.getAuthTag().toString('base64');result.ciphertext=encrypted.toString('base64');
  key.fill(0); raw.fill(0);
  return Buffer.from(JSON.stringify(result));
}
export function openBackup(archive, passphrase) {
  const value = JSON.parse(Buffer.from(archive).toString('utf8'));
  if (value?.format !== 'RYAD-V05-BACKUP-v1' || !/^[a-f0-9]{64}$/.test(value.sha256)) throw Error('Format de sauvegarde invalide.');
  const salt=Buffer.from(value.salt,'base64'),iv=Buffer.from(value.iv,'base64'),tag=Buffer.from(value.tag,'base64'),encrypted=Buffer.from(value.ciphertext,'base64');
  if (salt.length!==16 || iv.length!==12 || tag.length!==16 || encrypted.length>100_000_000) throw Error('Sauvegarde invalide.');
  const key=scryptSync(passphrase,salt,32,{N:1<<15,maxmem:64*1024*1024});
  const decipher=createDecipheriv('aes-256-gcm',key,iv);decipher.setAAD(aad(value));decipher.setAuthTag(tag);
  let raw;
  try { raw=Buffer.concat([decipher.update(encrypted),decipher.final()]); }
  finally { key.fill(0); }
  if(digest(raw)!==value.sha256) throw Error('Empreinte de sauvegarde incorrecte.');
  const snapshot=JSON.parse(raw.toString('utf8'));raw.fill(0);
  if(!snapshot || !Array.isArray(snapshot.bookings) || !Array.isArray(snapshot.invitations) || !Array.isArray(snapshot.rules)) throw Error('Contenu de sauvegarde invalide.');
  return { snapshot, sha256:value.sha256, createdAt:value.createdAt };
}
