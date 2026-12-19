import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const sha = value => createHash('sha256').update(value).digest('hex');
const dir = process.argv[2] || '.';
const read = name => {
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('.')) throw Error(`Nom de fichier refusé : ${name}`);
  return readFileSync(resolve(dir,name));
};
try {
  const manifest=JSON.parse(read('manifest.json').toString('utf8'));
  if(manifest.schema!=='ryad-v05-mini-manifest-1') throw Error('Format de manifeste inconnu.');
  for(const [name,digest] of Object.entries(manifest.files)) if(sha(read(name))!==digest) throw Error(`Empreinte incorrecte : ${name}`);
  const dossier=JSON.parse(read('dossier.json').toString('utf8'));
  if(dossier.schema!=='ryad-v05-mini-evidence-1'||!Array.isArray(dossier.records)||!dossier.records.length) throw Error('Dossier invalide.');
  for(const record of dossier.records) {
    const {booking,guest,property,acceptance,signed,pdfFile,signatureFile}=record;
    if(JSON.stringify(signed.contract)!==JSON.stringify(acceptance.contract)||JSON.stringify(signed.rules)!==JSON.stringify(acceptance.rules)) throw Error(`Instantané modifié : ${record.reference}`);
    if(signed.contentSha256 && signed.contentSha256!==acceptance.contentSha256) throw Error(`Acceptation modifiée : ${record.reference}`);
    const payload={booking,guest,property,acceptance,signatureSha256:signed.signatureSha256,signer:signed.signer,signedAt:signed.signedAt,...(signed.confirmation?{confirmation:signed.confirmation}:{})};
    if(sha(JSON.stringify(payload))!==signed.sha256) throw Error(`Reçu invalide : ${record.reference}`);
    if(signed.contentSha256 && sha(JSON.stringify({contract:signed.contract,rules:signed.rules}))!==signed.contentSha256) throw Error(`Contrat modifié : ${record.reference}`);
    if(signed.pdfSha256 && sha(read(pdfFile))!==signed.pdfSha256) throw Error(`PDF modifié : ${record.reference}`);
    if(signatureFile && sha(read(signatureFile))!==signed.signatureSha256) throw Error(`Signature modifiée : ${record.reference}`);
    if(signed.eventsSha256 && sha(JSON.stringify(record.events||[]))!==signed.eventsSha256) throw Error(`Journal modifié : ${record.reference}`);
  }
  process.stdout.write(`PASS : ${dossier.records.length} contrat(s), fichiers et empreintes vérifiés.\n`);
} catch(error) { process.stderr.write(`FAIL : ${error.message}\n`); process.exitCode=1; }
