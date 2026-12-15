import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
const MAX_BYTES=1000000;
const fail=(status,message)=>Object.assign(new Error(message),{status});
export function validateCrop(image){
 if(typeof image!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(image))throw fail(400,'Select a PNG image area first.');
 const encoded=image.slice(image.indexOf(',')+1);
 if(encoded.length>Math.ceil(MAX_BYTES/3)*4)throw fail(413,'The selection is too large. Draw a smaller box.');
 const bytes=Buffer.from(encoded,'base64');
 if(bytes.length<33||bytes.length>MAX_BYTES||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.toString('ascii',12,16)!=='IHDR')throw fail(400,'The selected image is not a valid PNG.');
 const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
 if(!width||!height||width*height>16000000)throw fail(413,'The selection is too large. Draw a smaller box.');
 return bytes;
}
export async function readOcrSpaceKey(){
 if(process.env.STUDY_OCR_SPACE_API_KEY)return process.env.STUDY_OCR_SPACE_API_KEY.trim();
 const dir=process.env.STUDY_CREDENTIALS_DIR||path.join(import.meta.dirname,'Credentials');
 try{const key=(await fs.readFile(path.join(dir,'OCR_Space_API.txt'),'utf8')).trim();if(key&&key.length<256&&!/\s/.test(key))return key;}catch{}
 throw fail(503,'Add your OCR.space API key to OCR_Space_API.txt in the Credentials folder.');
}
export function createOcrService({getKey=readOcrSpaceKey,fetchImpl=fetch,now=Date.now}={}){
 const cache=new Map(),pending=new Map();let starts=[];
 return async image=>{
  const bytes=validateCrop(image),hash=createHash('sha256').update(bytes).digest('hex'),at=now();
  const saved=cache.get(hash);if(saved&&at-saved.at<600000)return {text:saved.text};
  if(pending.has(hash))return pending.get(hash);
  starts=starts.filter(t=>at-t<60000);
  if(pending.size>=2||starts.length>=10)throw fail(429,'OCR is busy. Wait a moment before trying another selection.');
  starts.push(at);
  const job=(async()=>{
   const key=await getKey();let response,data;
   const body=new FormData();body.append('file',new Blob([bytes],{type:'image/png'}),'selection.png');body.append('OCREngine','2');body.append('isOverlayRequired','false');body.append('detectOrientation','true');body.append('scale','true');
   try{response=await fetchImpl('https://api.ocr.space/parse/image',{method:'POST',headers:{apikey:key},body,signal:AbortSignal.timeout(25000)});data=await response.json();}
   catch{throw fail(502,'OCR.space did not respond. Check your connection and try again.');}
   const details=JSON.stringify([data.ErrorMessage,data.ErrorDetails]||[]);
   if(!response.ok||data.IsErroredOnProcessing||[3,4].includes(Number(data.OCRExitCode))){
    if(response.status===429||/limit|quota|maximum.*request/i.test(details))throw fail(429,'OCR.space quota is unavailable. Try again later.');
    if([401,403].includes(response.status)||/api.?key|apikey|unauthori/i.test(details))throw fail(503,'OCR.space access was denied. Check your API key in the Credentials folder.');
    throw fail(502,'OCR.space could not read this selection. Try a clearer, smaller box.');
   }
   if(data.ParsedResults?.some(r=>r.FileParseExitCode&&Number(r.FileParseExitCode)!==1))throw fail(502,'OCR.space could not finish reading this selection. Please retry.');
   const text=(data.ParsedResults||[]).map(r=>String(r.ParsedText||'')).join('\n').trim().slice(0,20000);
   if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(hash,{text,at:now()});return {text};
  })();pending.set(hash,job);try{return await job;}finally{pending.delete(hash);}
 };
}
