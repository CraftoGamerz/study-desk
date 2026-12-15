import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profiles} from '../profiles.mjs';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

test('rename preserves original owner, password rotation and session revocation',async()=>{
 const store=await profiles(await mkdtemp(path.join(tmpdir(),'profile-check-')),true);
 const client=()=>{
  const req={headers:{}},res={setHeader(_,v){req.headers.cookie=v}};
  return {session:()=>store.current(req),run:async input=>{
   const r=await store.account(req,res,input);req.headers['x-desk-id']=r.id;return r;
  }};
 };
 const a=client(),b=client(),other=client();
 const input={name:'My profile',password:'local-fixture',action:'create'};
 const {id}=await a.run(input);
 await b.run({...input,action:'login'});
 await other.run({...input,name:'Taken'});
 await assert.rejects(a.run({...input,action:'rename',newName:'TAKEN'}));
 await assert.rejects(a.run({...input,action:'rename',newName:'New name',password:'incorrect'}));
 await a.run({...input,action:'rename',newName:'New name'});
 assert.equal(a.session().id,id);assert.equal(a.session().owner,true);
 assert.equal(b.session(),undefined);
 const reused=await b.run(input);assert.notEqual(reused.id,id);assert.equal(b.session().owner,false);
 const login={...input,action:'login',name:'New name'};
 await a.run({...input,action:'password',newPassword:'changed-fixture'});
 await assert.rejects(client().run(login));
 const fresh=client();await fresh.run({...login,password:'changed-fixture'});
 assert.equal(fresh.session().id,id);
 await a.run({action:'revoke',password:'changed-fixture'});
 assert.equal(fresh.session(),undefined);assert.equal(a.session().owner,true);assert.ok(other.session());
});

test('only remembered sessions survive restart and logout removes them',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'remember-'));
 let store=await profiles(root,true);
 const a={headers:{}},b={headers:{}};
 const run=(req,action,remember)=>store.account(req,{setHeader(_,v){req.headers.cookie=v}},{name:'Reader',password:'local-fixture',action,remember});
 const {id}=await run(a,'create','on');
 a.headers['x-desk-id']=id;
 await run(b,'login',false);
 store=await profiles(root,true);
 assert.equal(store.current(a).owner,true);
 assert.equal(store.current(b),undefined);
 await run(b,'login',true);
 await run(a,'revoke');
 store=await profiles(root,true);
 assert.equal(store.current(b),undefined);
 assert.equal(store.current(a).id,id);
 const old=a.headers.cookie;
 await run(a,'logout');
 a.headers.cookie=old;
 assert.equal((await profiles(root,true)).current(a),undefined);
});
