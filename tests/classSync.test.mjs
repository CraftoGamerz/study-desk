import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {classroom} from '../classroom.mjs';
import {newer,version} from '../src/release.mjs';

test('release notices respect numeric version order',()=>{
 assert.ok(newer('1.10.0','1.2.12'));
 for(const v of [null,'','2x','1.0.0','1.2.12','1.2.3.4'])assert.equal(newer(v,'1.2.12'),false);
});

test('deferred or interrupted replacement preserves a permitted version only',async t=>{
 const app=await fs.mkdtemp(path.join(os.tmpdir(),'desk-sync-'));
 const dir=path.join(app,'data'),base=path.join(dir,'class');
 const start={id:'math',file:'3/Example.xlsx',current:'a'.repeat(36)+'.xlsx'};
 const target=path.join(base,start.current);
 const next={id:'local',revision:2,policy:{boardReadOnly:true},resources:[{...start,current:'b'.repeat(36)+'.xlsx'}]};
 const original=global.fetch;
 t.after(async()=>{global.fetch=original;await fs.rm(app,{recursive:true,force:true})});
 await fs.mkdir(target,{recursive:true});
 await fs.writeFile(path.join(app,'board-access.json'),JSON.stringify({url:'https://example.supabase.co/functions/v1/desk-library',read:'a'.repeat(64)}));
 await fs.writeFile(path.join(dir,'coursework.key'),'b'.repeat(64));
 await fs.writeFile(path.join(base,'manifest.json'),JSON.stringify({id:'local',revision:1,resources:[start]}));
 await fs.writeFile(path.join(target,'Example.xlsx'),'fixture');
 await fs.writeFile(target+'.json',JSON.stringify({workbooks:[{id:'cached'}],pdfs:[],files:{book:{mime:'application/test'}}}));
 const create=()=>classroom({app,dir,managed:true,owner:true});
 let room=await create(),downloads=0,report;
 const view=()=>room.merge({workbooks:[],pdfs:[],files:{}});
 global.fetch=async(url,o)=>{
  if(url.searchParams.get('op')==='sync'){report=JSON.parse(o.body);return Response.json(next)}
  downloads++;return new Response(null,{status:503});
 };
 assert.equal(room.admin,false);
 assert.deepEqual((await room.sync(false)).deferred,[start.file]);
 assert.ok(view().classroom.policy.boardReadOnly);
 assert.equal(report.version,version);assert.ok(report.deferred);
 assert.equal(downloads,0);assert.equal(view().workbooks[0].id,'cached');
 assert.ok((await room.sync()).failed);assert.ok(report.error);
 assert.equal(downloads,1);
 room=await create();
 assert.equal(view().workbooks[0].id,'cached');assert.ok(room.locate('book'));
 assert.ok((await room.sync()).failed);assert.equal(downloads,2);
 next.resources=[];next.revision++;
 await room.sync(false);
 assert.equal(view().workbooks.length,0);assert.equal(room.locate('book'),undefined);
 assert.deepEqual(view().classroom.failed,[]);assert.deepEqual(view().classroom.deferred,[]);
 room=await create();assert.equal(view().workbooks.length,0);
});
