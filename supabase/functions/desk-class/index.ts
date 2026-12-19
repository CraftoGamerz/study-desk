const url=Deno.env.get('SUPABASE_URL')!;
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const auth={apikey:service,Authorization:'Bearer '+service};
const store=url+'/storage/v1/object/';
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const fail=(status:number)=>new Response(null,{status});
async function db(route:string,method='GET',body?:unknown){
 const result=await fetch(url+'/rest/v1/'+route,{method,headers:{...auth,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=representation'},body:body?JSON.stringify(body):undefined});
 if(!result.ok)throw Error('Storage unavailable');
 return result.json();
}
const menus=['continue','reading','planner','focus','insights','routine','assignments','sources'];
const short=(x:unknown,n:number)=>typeof x==='string'&&x.length<=n;
const valid=(name:string)=>/^[1-8]\/[a-z0-9][a-z0-9_ ().-]{0,140}\.(xlsx|pdf)$/i.test(name);
type Resource={id:string,file:string,state:string,current:string,versions:{key:string,date:string}[]};
Deno.serve(async req=>{
 try{
  const input=new URL(req.url).searchParams,op=input.get('op');
  const token=req.headers.get('x-library-key')||'';
  if(req.method!=='POST'||!/^[0-9a-f]{64}$/.test(token))return fail(403);
  const digest=await hash(token),admin=digest===Deno.env.get('DESK_ADMIN_HASH');
  if(!admin&&digest!==Deno.env.get('DESK_BOARD_HASH')&&digest!==Deno.env.get('DESK_MEMBER_HASH'))return fail(403);
  if(!admin&&op!=='sync'&&op!=='download'&&op!=='access')return fail(403);
  const [{revision,document:doc}]=await db('desk_class?id=eq.1');
  const resources:Resource[]=doc.resources;
  if(op==='sync'||op==='download'||op==='access'){
   const secret=req.headers.get('x-profile')||'';
   if(!/^[0-9a-f]{64}$/.test(secret))return fail(403);
   const id=(await hash(secret)).slice(0,24),profile=doc.profiles[id]||{};
   const active=[doc.access?.[id],doc.access?.class].filter(h=>h&&(!h.until||h.until>Date.now()));
   if(op==='access')return Response.json({id,holds:active});
   if(active.length&&op==='download')return fail(403);
   const policy={...doc.policy,...profile,paused:!!(doc.policy.paused||profile.paused)};
   const available=resources.filter(r=>!active.length&&!policy.paused&&r.state==='live'&&!policy.excluded?.includes(r.id));
   if(op==='download'){
    const entry=available.find(r=>r.current===input.get('key'));
    if(!entry)return fail(403);
    const file=await fetch(store+'desk-class/'+entry.current,{headers:auth});
    return file.ok?new Response(file.body):fail(502);
   }
   const report=await req.json();
   const applied=Number.isInteger(report.applied)&&report.applied>=0&&report.applied<=revision?report.applied:-1;
   await db('desk_checkins','POST',{id,seen:new Date().toISOString(),applied,status:report.error?'error':applied===revision?'current':'pending'});
   delete policy.alias;
   return Response.json({revision,id,policy,resources:available.map(({id,file,current})=>({id,file,current})),maintenance:resources.filter(r=>r.state==='maintenance'&&!policy.excluded?.includes(r.id)).map(r=>r.file)});
  }
  if(!admin)return fail(403);
  if(op==='list')return Response.json({revision,...doc,clients:await db('desk_checkins?order=seen.desc')});
  if(Number(input.get('revision'))!==revision)return fail(409);
  if(op==='set-access'){
   const {target,minutes,reason}=await req.json();
   if(typeof target!=='string'||(target!=='class'&&!/^[a-f0-9]{24}$/.test(target)))return fail(400);
   if(![0,5,15,30,60,120,360,1440,10080,-1].includes(minutes)||!short(reason,240)||
      (target==='class'&&minutes===-1))return fail(400);
   if(target!=='class'&&!(await db('desk_checkins?select=id&id=eq.'+target)).length)return fail(400);
   doc.access??={};
   if(minutes===0)delete doc.access[target];
   else doc.access[target]={target,reason:reason.trim(),until:minutes===-1?null:Date.now()+minutes*60000};
  }else if(op==='upload'){
   const file=input.get('file')||'';
   if(!valid(file))return fail(400);
   const bytes=new Uint8Array(await req.arrayBuffer()),pdf=/\.pdf$/i.test(file);
   if(bytes.length>52428800||!new TextDecoder().decode(bytes.slice(0,5)).startsWith(pdf?'%PDF-':'PK'))return fail(400);
   let item=resources.find(r=>r.file.toLowerCase()===file.toLowerCase());
   if(!item){
    item={id:crypto.randomUUID(),file,state:'paused',current:'',versions:[]};
    resources.push(item);
   }
   const key=crypto.randomUUID()+(pdf?'.pdf':'.xlsx');
   const saved=await fetch(store+'desk-class/'+key,{method:'POST',headers:{...auth,'Content-Type':pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},body:bytes});
   if(!saved.ok)return fail(502);
   item.versions.unshift({key,date:new Date().toISOString()});
   if(!item.current)item.current=key;
  }else if(op==='save'){
   const {id,state,current,target,policy}=await req.json();
   if(id){
    const r=resources.find(r=>r.id===id);
    if(!r||!['live','paused','maintenance'].includes(state)||!r.versions.some(v=>v.key===current))return fail(400);
    Object.assign(r,{state,current});
   }else{
    if(target&&!(typeof target==='string'&&/^[a-f0-9]{24}$/.test(target)))return fail(400);
    if(!policy||Array.isArray(policy)||typeof policy!=='object')return fail(400);
    for(const [k,v] of Object.entries(policy)){
     const ok=k==='theme'?['light','dark','personal'].includes(String(v))&&typeof v==='string':
      k==='density'?['compact','normal','personal'].includes(String(v))&&typeof v==='string':
      k==='notice'?short(v,300):k==='paused'?typeof v==='boolean':
      k==='hidden'?Array.isArray(v)&&v.every(x=>menus.includes(x)):
      k==='alias'?target&&short(v,60):
      k==='excluded'?target&&Array.isArray(v)&&v.every(x=>resources.some(r=>r.id===x)):false;
     if(!ok)return fail(400);
    }
    if(target)doc.profiles[target]=policy;
    else doc.policy=policy;
   }
  }else return fail(400);
  const rows=await db('desk_class?id=eq.1&revision=eq.'+revision,'PATCH',{revision:revision+1,document:doc});
  return rows.length?Response.json({revision:revision+1}):fail(409);
 }catch{return fail(502)}
});
