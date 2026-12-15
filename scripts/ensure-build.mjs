import fs from 'node:fs/promises';
import path from 'node:path';
import {safeRoot} from './paths.mjs';
const pending=new Map();
async function newest(file){
 try{const stat=await fs.stat(file);if(!stat.isDirectory())return stat.mtimeMs;const children=await fs.readdir(file);return Math.max(stat.mtimeMs,...await Promise.all(children.map(name=>newest(path.join(file,name)))));}catch(e){if(e.code==='ENOENT')return 0;throw e;}
}
export async function needsBuild(app){
 const output=path.join(app,'dist/index.html');let built;try{built=(await fs.stat(output)).mtimeMs;}catch(e){if(e.code==='ENOENT')return true;throw e;}
 const inputs=['.env.local','src','public','index.html','package.json','package-lock.json','vite.config.js','vite.config.mjs','vite.config.ts'];
 return Math.max(...await Promise.all(inputs.map(name=>newest(path.join(app,name)))))>built;
}
export function ensureProductionBuild(app,buildFn){
 const key=path.resolve(app);if(pending.has(key))return pending.get(key);
 const job=(async()=>{if(!await needsBuild(key))return false;console.log('Updating Study Desk from saved source files…');
  if(buildFn)await buildFn();else {const {build}=await import('vite');await build({root:safeRoot(key),configFile:path.join(safeRoot(key),'vite.config.js'),build:{emptyOutDir:false}});}
  return true;
 })().finally(()=>pending.delete(key));pending.set(key,job);return job;
}
