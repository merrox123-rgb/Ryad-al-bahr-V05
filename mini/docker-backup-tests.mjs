import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const image='ryad-v05-mini:local';
const phrase='Phrase de coffre uniquement synthétique pour le test V05';
function docker(args,input){const result=spawnSync('docker',args,{input,encoding:null,maxBuffer:30_000_000});if(result.status!==0)throw Error(`Docker a échoué : ${result.stderr.toString('utf8').slice(0,500)}`);return result.stdout;}

test('Docker : sauvegarde chiffrée complète et restauration dans un autre volume',async t=>{
  if(process.env.V05_DOCKER_BACKUP_TEST!=='1'){t.skip('Exécuter avec V05_DOCKER_BACKUP_TEST=1');return}
  const id=Date.now();const source=`ryad-v05-backup-source-${id}`,target=`ryad-v05-backup-restore-${id}`;
  const dir=await mkdtemp(join(tmpdir(),'v05-backup-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  docker(['volume','create',source]);docker(['volume','create',target]);
  const snapshot={bookings:[{id:'reservation-fictive',propertyId:'harhoura'}],invitations:[{id:'invitation-fictive',signed:{pdfBase64:'JVBERi0xLjQ=',pdfSha256:'synthetique'},events:[{type:'signature_confirmed',at:'2027-01-01T00:00:00Z'}]}],rules:[]};
  const data=Buffer.from(JSON.stringify(snapshot));
  docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','-i','-v',`${source}:/data`,image,'node','mini/docker-data.mjs','restore-stdin'],data);
  const archive=docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','-i','-v',`${source}:/data:ro`,image,'node','mini/docker-data.mjs','backup-encrypted'],phrase);
  assert.equal(archive.toString('utf8').includes('reservation-fictive'),false);
  const name='v05-secure-20270101T000000Z-1.v05enc';const path=join(dir,name);await writeFile(path,archive);
  const mounted=`${path}:/backup/${name}:ro`;
  const verified=docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','-i','-v',mounted,image,'node','mini/docker-data.mjs','verify-encrypted',name],phrase).toString();
  assert.match(verified,/vérifiée/);
  assert.throws(()=>docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','-i','-v',mounted,image,'node','mini/docker-data.mjs','verify-encrypted',name],'Mauvaise phrase synthétique de contrôle'));
  const restored=docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','-i','-v',mounted,'-v',`${target}:/data`,image,'node','mini/docker-data.mjs','restore-encrypted',name],phrase).toString();
  assert.match(restored,/Restauration isolée vérifiée/);
  const digest=volume=>docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','-v',`${volume}:/data:ro`,image,'node','mini/docker-data.mjs','digest']).toString();
  assert.equal(digest(source),digest(target));
  assert.throws(()=>docker(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','-i','-v',mounted,'-v',`${target}:/data`,image,'node','mini/docker-data.mjs','restore-encrypted',name],phrase));
});
