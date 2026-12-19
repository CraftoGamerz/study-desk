import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function apiRevision(app){
 const hash=createHash('sha256');
 for(const name of ['server.mjs','sources.mjs','profiles.mjs','library.mjs','classroom.mjs','coursework.mjs','src/routine.mjs','src/model.mjs','src/portableBackup.mjs','src/release.mjs','src/accessibility.mjs','sync.mjs','ocr.mjs','scripts/index_catalog.py','scripts/workbook_sync.py','package.json']){
  hash.update(name);
  hash.update('\0');
  hash.update(await fs.readFile(path.join(app,name)));
  hash.update('\0');
 }
 return hash.digest('hex').slice(0,16);
}
