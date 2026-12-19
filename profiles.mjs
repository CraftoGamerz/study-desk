import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import path from 'node:path';
import fs from 'node:fs/promises';
const derive=promisify(scrypt);
const token=()=>randomBytes(32).toString('hex');
const normalize=name=>name.normalize('NFKC').toLowerCase();
const validName=name=>typeof name==='string'&&/^[\p{L}\p{N} _.-]{2,40}$/u.test(name);
const validPassword=p=>typeof p==='string'&&p.length>=8&&p.length<=256;
const digest=(password,salt)=>derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
export async function profiles(root,legacy,ownerOnly=false){
 const home=path.join(root,'accounts'),sessions=new Map(),attempts=new Map();
 await fs.mkdir(home,{recursive:true});
 const cookie=req=>req.headers.cookie?.match(/(?:^|; )desk_session=([a-f0-9]{64})/)?.[1];
 const keyFor=value=>value&&createHash('sha256').update(value).digest('hex');
 const setCookie=(res,sid,remember)=>res.setHeader('Set-Cookie','desk_session='+sid+'; Path=/; HttpOnly; SameSite=Strict'+(remember?'; Max-Age=34560000':''));
 const ownerId=legacy?await fs.readFile(path.join(home,'owner'),'utf8').catch(e=>{if(e.code!=='ENOENT')throw e}):null;
 if(ownerOnly&&(!ownerId||!(/^[a-f0-9]{64}$/).test(ownerId)))throw Error('Owner registration missing. Restore your accounts backup.');
 const saved=await records();
 if(ownerOnly&&!saved.some(r=>r.id===ownerId))throw Error('Owner account missing. Restore your accounts backup.');
 for(const row of saved){
  if(ownerOnly&&row.id!==ownerId)continue;
  for(const key of row.remembered||[])sessions.set(key,{name:row.name,id:row.id,owner:row.id===ownerId,remember:true});
 }
 async function save(row){
  const file=path.join(home,row.id+'.json'),tmp=file+'.'+token()+'.tmp';
  await fs.writeFile(tmp,JSON.stringify(row),{flag:'wx',mode:0o600});
  await fs.rename(tmp,file);
 }
 async function forget(req,all){
  const key=keyFor(cookie(req)),old=sessions.get(key);
  if(old?.remember){
   const row=all.find(r=>r.id===old.id);
   if(row){row.remembered=row.remembered.filter(k=>k!==key);await save(row)}
  }
  sessions.delete(key);
 }
 function current(req,res){
  const id=keyFor(cookie(req)),s=sessions.get(id);
  if(s?.remember){if(res)setCookie(res,cookie(req),true);return s}
  if(s?.expires>Date.now())return s;
  sessions.delete(id);
 }
 async function records(){
  const files=(await fs.readdir(home)).filter(name=>/^[0-9a-f]{64}\.json$/.test(name));
  return Promise.all(files.map(async file=>{
   const row=JSON.parse(await fs.readFile(path.join(home,file),'utf8'));
   if(row.id+'.json'!==file||!validName(row.name))throw Error('Local account needs recovery.');
   return row;
  }));
 }
 async function handle(req,res,input){
  const {action,password}=input,editing=['rename','password','revoke'].includes(action);
  if(action==='logout'){await forget(req,await records());res.setHeader('Set-Cookie','desk_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return {}}
  if(ownerOnly&&action==='create')throw Error('Only the existing owner can sign in on this installation.');
  if(!editing&&!['create','login'].includes(action))throw Error('Unknown account action.');
  const session=current(req);
  if(editing&&(!session||req.headers['x-desk-id']!==session.id))throw Error('Sign in again.');
  const name=editing?session.name:String(input.name||'').trim();
  if(!validName(name)||!validPassword(password))throw Error('Use a 2–40 character name and an 8–256 character password.');
  const all=await records();
  let info=all.find(r=>(!ownerOnly||r.id===ownerId)&&normalize(r.name)===normalize(name));
  const now=Date.now(),key=normalize(name);
  const recent=(attempts.get(key)||[]).filter(n=>now-n<60000);
  if(recent.length>=8)throw Error('Try again in one minute.');
  attempts.set(key,[...recent,now]);
  const salt=info?.salt||token();
  const hash=await digest(password,salt);
  if(action==='create'){
   if(info)throw Error('Name already taken.');
   info={name,id:token(),salt,hash:hash.toString('hex')};
   await fs.writeFile(path.join(home,info.id+'.json'),JSON.stringify(info),{flag:'wx',mode:0o600});
   if(legacy)try{await fs.writeFile(path.join(home,'owner'),info.id,{flag:'wx'})}catch(e){if(e.code!=='EEXIST')throw e}
  }else if(!info||!timingSafeEqual(hash,Buffer.from(info.hash,'hex')))throw Error('Incorrect name or password.');
  attempts.delete(key);
  const id=info.id;
  if(editing){
   if(session.id!==id||current(req)!==session)throw Error('Sign in again.');
   if(action==='rename'){
    const next=String(input.newName||'').trim();
    if(!validName(next))throw Error('Use 2–40 letters, numbers, spaces, periods, underscores or hyphens.');
    if(all.some(r=>r.id!==id&&normalize(r.name)===normalize(next)))throw Error('Name already taken.');
    info.name=next;
   }
   if(action==='password'){
    if(!validPassword(input.newPassword)||input.newPassword===password)throw Error('Choose a different password of 8–256 characters.');
    info.salt=token();info.hash=(await digest(input.newPassword,info.salt)).toString('hex');
   }
   info.remembered=[];
  }
  const owner=legacy&&await fs.readFile(path.join(home,'owner'),'utf8')===id;
  const remember=editing?session.remember:(input.remember===true||input.remember==='on');
  const sid=token(),digestKey=keyFor(sid);
  if(!editing)await forget(req,all);
  if(remember){
   const keys=info.remembered??=[];
   keys.push(digestKey);
   while(keys.length>20)sessions.delete(keys.shift());
  }
  if(editing||remember)await save(info);
  if(editing)for(const [key,other] of sessions)if(other.id===id)sessions.delete(key);
  sessions.set(digestKey,{name:info.name,id,owner,remember,expires:now+86400000});
  setCookie(res,sid,remember);
  return {name:info.name,id};
 }
 let pending=Promise.resolve();
 function account(...args){
  const job=pending.then(()=>handle(...args));
  pending=job.catch(()=>{});
  return job;
 }
 return {account,current,first:async()=>legacy&&!(await fs.readdir(home)).includes('owner')};
}
