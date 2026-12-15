const readHash='__READ_HASH__',writeHash='__WRITE_HASH__';
const root=Deno.env.get('SUPABASE_URL')+'/storage/v1/object/';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={Authorization:'Bearer '+service,apikey:service};
const bucket='desk-masters';
const valid=/^[1-8]\/[a-zA-Z0-9][a-zA-Z0-9._() -]{0,140}\.(xlsx|pdf)$/i;
Deno.serve(async req=>{
 const token=req.headers.get('x-library-key')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return new Response(null,{status:403});
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
 const hash=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==readHash&&hash!==writeHash)return new Response(null,{status:403});
 const file=new URL(req.url).searchParams.get('file');
 if(!file&&req.method==='GET'){
  const items=await Promise.all(Array.from({length:8},async(_,i)=>{
   const prefix=String(i+1),all:string[]=[];
   for(let offset=0;;offset+=100){
    const res=await fetch(root+'list/'+bucket,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({prefix:prefix+'/',limit:100,offset,sortBy:{column:'name',order:'asc'}})});
    if(!res.ok)throw Error('List unavailable');
    const batch=await res.json();
    for(const obj of batch)if(obj.id&&valid.test(prefix+'/'+obj.name))all.push(prefix+'/'+obj.name);
    if(batch.length<100)return all;
   }
  }));
  return Response.json(items.flat(),{headers:{'cache-control':'no-store'}});
 }
 if(!file||!valid.test(file))return new Response(null,{status:400});
 const endpoint=root+bucket+'/'+file.split('/').map(encodeURIComponent).join('/');
 if(req.method==='GET'){
  const res=await fetch(endpoint,{headers});
  return new Response(res.ok?res.body:null,{status:res.status,headers:{'cache-control':'no-store','content-type':'application/octet-stream'}});
 }
 if(req.method!=='POST'||hash!==writeHash)return new Response(null,{status:403});
 const mime=/\.pdf$/i.test(file)?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 const res=await fetch(endpoint,{method:'POST',headers:{...headers,'Content-Type':mime,'x-upsert':'false'},body:req.body});
 return new Response(null,{status:res.ok?201:res.status});
});
