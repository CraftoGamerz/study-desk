import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {classroom} from '../classroom.mjs';
import {bookLabel,isBookPdf,markPdfRead,resumePage} from '../src/bookFiles.mjs';

test('old class caches expose only authorized book releases on the shelf',async t=>{
 const app=await fs.mkdtemp(path.join(os.tmpdir(),'shelf-'));
 const base=path.join(app,'class'),resources=[];
 const original=global.fetch;
 t.after(async()=>{global.fetch=original;await fs.rm(app,{recursive:true,force:true})});
 await fs.writeFile(path.join(app,'board-access.json'),JSON.stringify({url:'https://example.supabase.co/functions/v1/desk-library',read:'a'.repeat(64)}));
 await fs.writeFile(path.join(app,'coursework.key'),'b'.repeat(64));
 for(const [id,file] of ['3/Book - Volume - Part One - Author.pdf','5/Workbook - Part One.pdf','7/Book - Untitled.pdf'].entries()){
  const current=String(id).repeat(36)+'.pdf',folder=path.join(base,current);
  resources.push({id:String(id),file,current});
  await fs.mkdir(folder,{recursive:true});
  await fs.writeFile(path.join(folder,file.slice(2)),'fixture');
  const pdf={id:String(id),title:file.slice(2,-4),pageCount:8};
  await fs.writeFile(folder+'.json',JSON.stringify({workbooks:[],pdfs:[pdf],files:{[id]:{mime:'application/pdf'}}}));
 }
 await fs.writeFile(path.join(base,'manifest.json'),JSON.stringify({revision:1,resources}));
 const room=await classroom({app,dir:app,managed:true,owner:false});
 const view=()=>room.merge({workbooks:[],pdfs:[{id:'local',title:'Book - Local'}],files:{}}).pdfs.filter(p=>p.classBook);
 const books=view();
 assert.deepEqual(books.map(p=>p.id),['0','2']);
 assert.deepEqual(bookLabel(books[0]),{title:'Volume - Part One',author:'Author'});
 assert.equal(bookLabel(books[1]).author,'');
 const state={reading:{'0':{stopPage:4}},pages:{}};
 assert.equal(resumePage(books[0],state),4);
 assert.equal(Object.keys(markPdfRead(state,books[0],4,true,isBookPdf(books[0],state)).pages).length,4);
 global.fetch=async()=>Response.json({revision:2,resources:resources.slice(1)});
 await room.sync(false);
 assert.deepEqual(view().map(p=>p.id),['2']);
 assert.equal(room.locate('0'),undefined);
});
