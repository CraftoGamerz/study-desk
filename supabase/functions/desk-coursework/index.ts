const digest=async (s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const root=Deno.env.get('SUPABASE_URL')+'/rest/v1/desk_coursework';
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'};
const fail=(status:number)=>new Response(null,{status});
Deno.serve(async req=>{
 const token=req.headers.get('x-library-key')||'',writer=req.headers.get('x-author')||'';
 if(req.method!=='POST'||![token,writer].every(v=>/^[0-9a-f]{64}$/.test(v)))return fail(403);
 const hash=await digest(token),admin=hash===Deno.env.get('DESK_ADMIN_HASH');
 if(!admin&&hash!==Deno.env.get('DESK_MEMBER_HASH')&&hash!==Deno.env.get('DESK_BOARD_HASH'))return fail(403);
 const author=await digest(writer);
 const data=await req.json().catch(()=>null);
 if(!data)return fail(400);
 const {op,id,version,routine,subject,label,title,kind,due,link}=data;
 let readOnly=false;
 if(!admin){
  const res=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/desk_class?id=eq.1&select=document',{headers});
  if(!res.ok)return fail(503);
  const [{document:doc}]=await res.json();
  const profile=author.slice(0,24);
  if([doc.access?.class,doc.access?.[profile]].some(h=>h&&(!h.until||h.until>Date.now())))return fail(423);
  readOnly=!!(doc.policy.boardReadOnly||doc.profiles[profile]?.boardReadOnly);
  if(readOnly&&op!=='list')return fail(403);
 }
 if(op!=='list'){
  if(!['add','edit','delete'].includes(op))return fail(400);
  const add=op==='add',remove=op==='delete';
  if(!add&&!(typeof id==='string'&&/^[0-9a-f-]{36}$/.test(id)&&Number.isSafeInteger(version)&&version>0))return fail(400);
  if(!remove){
   if(link){
    try{
     const url=new URL(link);
     if(!['https://drive.google.com','https://docs.google.com'].includes(url.origin)||url.pathname.length<2)return fail(400);
    }catch{return fail(400)}
   }
   if(![title,label].every(v=>typeof v==='string'&&v.trim()&&v.length<=180)||
    ![routine,subject].every(v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v))||
    !['Lab','Theory'].includes(kind)||typeof due!=='string'||(due&&(!/^\d{4}-\d\d-\d\d$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due).toISOString().slice(0,10)!==due))||
    typeof link!=='string'||link.length>2048||(link&&!/^https:\/\/(drive|docs)\.google\.com\/[^\s?#]+/i.test(link)))return fail(400);
  }
  const filter=add?'':'?id=eq.'+id+'&version=eq.'+version+(admin&&data.moderate===true?'':'&author=eq.'+author);
  const body=add?{author,routine,subject,label,title,kind,due,link}:{title,kind,due,link,version:version+1,updated:new Date().toISOString()};
  const res=await fetch(root+filter,{method:add?'POST':remove?'DELETE':'PATCH',headers,body:remove?undefined:JSON.stringify(body)});
  if(!res.ok)return fail(502);
  if(!(await res.json()).length)return fail(409);
  return Response.json({ok:true});
 }
 const res=await fetch(root+'?order=updated.desc,id.asc&limit=1000',{headers});
 if(!res.ok)return fail(502);
 const rows=await res.json();
 return Response.json({admin,readOnly,items:rows.map(({author:owner,...rest}:Record<string,unknown>)=>({...rest,mine:owner===author}))});
});
