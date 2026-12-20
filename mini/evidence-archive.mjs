import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export function verifyEvidenceArchive(bundle, expectedPdfSha256) {
  const raw = gunzipSync(bundle, { maxOutputLength: 50_000_000 });
  const files = new Map();
  for (let offset = 0; offset + 512 <= raw.length;) {
    const header = raw.subarray(offset, offset + 512);
    if (header.every(byte => byte === 0)) break;
    const name = header.subarray(0, 100).toString('utf8').split('\0')[0];
    const sizeText = header.subarray(124, 136).toString('ascii').split('\0')[0].trim();
    const size = /^[0-7]+$/.test(sizeText) ? Number.parseInt(sizeText, 8) : NaN;
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) || !Number.isSafeInteger(size) || size < 0 || files.has(name)) throw Error('Archive de preuves invalide.');
    const begin = offset + 512, end = begin + size;
    if (end > raw.length) throw Error('Archive de preuves tronquée.');
    files.set(name, raw.subarray(begin, end));
    offset = begin + Math.ceil(size / 512) * 512;
  }
  const manifest = JSON.parse(files.get('manifest.json')?.toString('utf8') || 'null');
  if (manifest?.schema !== 'ryad-v05-mini-manifest-1') throw Error('Manifeste de preuves absent.');
  for (const [name, digest] of Object.entries(manifest.files || {})) {
    if (!files.has(name) || sha(files.get(name)) !== digest) throw Error('Empreinte de preuve incorrecte.');
  }
  if (files.size !== Object.keys(manifest.files).length + 1) throw Error('Fichiers de preuves inattendus.');
  const dossier = JSON.parse(files.get('dossier.json')?.toString('utf8') || 'null');
  if (dossier?.schema !== 'ryad-v05-mini-evidence-1' || !Array.isArray(dossier.records) || dossier.records.length === 0) throw Error('Dossier de preuves absent.');
  if (!dossier.records.some(record => record.signed?.pdfSha256 === expectedPdfSha256 &&
      files.has(record.pdfFile) && sha(files.get(record.pdfFile)) === expectedPdfSha256)) throw Error('PDF signé absent de l’archive.');
  return { records: dossier.records.length, files: files.size };
}
