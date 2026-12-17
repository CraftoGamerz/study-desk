import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const root=path.resolve(import.meta.dirname,'..');
const port=Number(process.env.PORT||5173);
const url='http://127.0.0.1:'+port;
const action=process.argv[2];
const pidFile=path.join(root,'.cache','desktop.pid');
const log=path.join(root,'.cache','startup.log');

async function health(){
 const res=await fetch(url+'/api/health',{signal:AbortSignal.timeout(2000)}).catch(e=>{
  if(e.cause?.code==='ECONNREFUSED')return null;
  throw e;
 });
 if(!res)return null;
 const h=await res.json();
 if(h.app!=='study-desk'||!Number.isSafeInteger(h.pid)||h.pid<=0||
    path.resolve(h.root).toLowerCase()!==root.toLowerCase()){
  throw Error('Port '+port+' belongs to another app or Study Desk folder.');
 }
 return h;
}
async function main(){
 const current=await health();
 if(action==='stop'){
  if(!current)return;
  if(await fs.readFile(pidFile,'utf8').catch(()=>'')!==String(current.pid))
   throw Error('This server was started separately. Close its original terminal.');
  process.kill(current.pid);
  for(let n=0;n<30;n++){
   await sleep(150);
   if(!await health())return;
  }
  throw Error('Server still running.');
 }
 if(!current){
  await fs.access(path.join(root,'node_modules/vite/package.json'));
  const out=await fs.open(log,'a');
  const child=spawn(process.execPath,['server.mjs','--production'],{
   cwd:root,windowsHide:true,detached:true,stdio:['ignore',out.fd,out.fd],
   env:{...process.env,STUDY_PYTHON:process.env.STUDY_PYTHON||'python'}
  });
  child.unref();
  await out.close();
  for(let n=0;n<240;n++){
   await sleep(250);
   const h=await health();
   if(h){
    if(h.pid===child.pid)await fs.writeFile(pidFile,String(h.pid));
    return;
   }
   if(child.exitCode!==null&&n>4)break;
  }
  throw Error('Server did not become ready. Check the startup log.');
 }
}
try{
 await fs.mkdir(path.dirname(log),{recursive:true});
 await main();
 if(action==='open'){
  const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,windowsHide:true,stdio:'ignore'});
  browser.unref();
 }
}catch(e){
 console.error(e.message);
 await fs.appendFile(log,new Date().toISOString()+' '+e.message+'\n').catch(()=>{});
 process.exitCode=1;
}
