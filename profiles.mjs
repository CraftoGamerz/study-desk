import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import path from 'node:path';
import fs from 'node:fs/promises';
const derive=promisify(scrypt),sessions=new Map(),attempts=new Map();
const token=()=>randomBytes(32).toString('hex');
export async function profiles(root,legacy){
 const home=path.join(root,'accounts');
 await fs.mkdir(home,{recursive:true});
 const cookie=req=>req.headers.cookie?.match(/(?:^|; )desk_session=([a-f0-9]{64})/)?.[1];
 function current(req){
  const id=cookie(req),s=sessions.get(id);
  if(s?.expires>Date.now())return s;
  sessions.delete(id);
 }
 async function account(req,res,input){
  const {action,password}=input,name=String(input.name||'').trim();
  if(action==='logout'){sessions.delete(cookie(req));res.setHeader('Set-Cookie','desk_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return {}}
  if(!/^[\p{L}\p{N} _.-]{2,40}$/u.test(name)||typeof password!=='string'||password.length<8||password.length>256)throw Error('Use a 2–40 character name and an 8–256 character password.');
  const id=createHash('sha256').update(name.normalize('NFKC').toLowerCase()).digest('hex');
  const file=path.join(home,id+'.json'),now=Date.now();
  const recent=(attempts.get(id)||[]).filter(n=>now-n<60000);
  if(recent.length>=8)throw Error('Try again in one minute.');
  attempts.set(id,[...recent,now]);
  let info;
  try{info=JSON.parse(await fs.readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  const salt=info?.salt||token();
  const hash=await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
  if(action==='create'){
   if(info)throw Error('Name already taken.');
   info={name,id,salt,hash:hash.toString('hex')};
   await fs.writeFile(file,JSON.stringify(info),{flag:'wx',mode:0o600});
   if(legacy)try{await fs.writeFile(path.join(home,'owner'),id,{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  }else if(!info||!timingSafeEqual(hash,Buffer.from(info.hash,'hex')))throw Error('Incorrect name or password.');
  const owner=legacy&&await fs.readFile(path.join(home,'owner'),'utf8')===id;
  const sid=token();sessions.delete(cookie(req));
  sessions.set(sid,{name:info.name,id,owner,expires:now+86400000});
  res.setHeader('Set-Cookie','desk_session='+sid+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400');
  return {name:info.name,id};
 }
 return {account,current,first:async()=>legacy&&!(await fs.readdir(home)).includes('owner')};
}
