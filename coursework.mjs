import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';

export async function connectBoard({app,dir,owner,managed=false}){
 const config=process.env.STUDY_LIBRARY_CONFIG||path.resolve(app,'../Credentials/desk-library.json');
 const student=managed||!!await fs.stat(path.join(app,'board-access.json')).catch(()=>null);
 const cfg=await fs.readFile(student?path.join(app,'board-access.json'):config,'utf8').then(JSON.parse).catch(()=>null);
 if(student&&cfg?.write)throw Error('Invalid class credentials.');
 if(!cfg?.read||!/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/desk-library$/.test(cfg.url))return null;
 const file=path.join(dir,'coursework.key');
 await fs.writeFile(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600}).catch(e=>{if(e.code!=='EEXIST')throw e});
 const author=await fs.readFile(file,'utf8');
 return async input=>{
  const res=await fetch(cfg.url.replace(/desk-library$/,'desk-coursework'),{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
   headers:{'Content-Type':'application/json','x-library-key':!student&&owner&&cfg.write?cfg.write:cfg.read,'x-author':author},
   body:JSON.stringify(input)
  });
  if(!res.ok)throw Error(res.status===403?'Shared work is read-only or access has changed.':res.status===423?'This profile is on hold.':res.status===409?'Already changed or permission denied. Refresh before editing.':res.status===400?'Check the title, date and Drive link.':'Shared board unavailable.');
  return res.json();
 };
}
