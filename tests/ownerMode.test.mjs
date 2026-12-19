import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {profiles} from '../profiles.mjs';
import {classroom} from '../classroom.mjs';
import {connectBoard} from '../coursework.mjs';

test('owner-only keeps the original session and excludes secondary logins and new accounts',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'owner-only-'));
 await assert.rejects(profiles(root,true,true),/Owner registration/);
 const old=await profiles(root,true);
 const user=name=>{
  const req={headers:{}},res={setHeader(_,key){req.headers.cookie=key}};
  return {req,run:(db,action)=>db.account(req,res,{action,name,password:'example-only',remember:true})};
 };
 const owner=user('Original'),other=user('Second');
 await owner.run(old,'create');await other.run(old,'create');
 const db=await profiles(root,true,true);
 assert(db.current(owner.req).owner);
 assert.equal(db.current(other.req),undefined);
 await assert.rejects(other.run(db,'login'),/Incorrect/);
 await assert.rejects(user('New').run(db,'create'),/existing owner/);
 await owner.run(db,'login');
});
test('managed installation never inherits neighboring publisher configuration',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'member-')),app=path.join(root,'app');
 await mkdir(app);await mkdir(path.join(root,'Credentials'));
 const opts={app,dir:app,owner:true,managed:true};
 const data=JSON.stringify({url:'https://example.supabase.co/functions/v1/desk-library',read:'example',write:'publisher'});
 await writeFile(path.join(root,'Credentials/desk-library.json'),data);
 assert.equal(await connectBoard(opts),null);
 assert.equal(await classroom(opts),null);
 await writeFile(path.join(app,'board-access.json'),data);
 await assert.rejects(connectBoard(opts),/Invalid class/);
 await assert.rejects(classroom(opts),/Invalid class/);
});