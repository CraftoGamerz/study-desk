import test from 'node:test';
import assert from 'node:assert/strict';
import {blankState,validState,today} from '../src/model.mjs';
import {moduleSubjects,setModules,holdKey,subjectQueues} from '../src/videoStudy.mjs';
const scope='Semester 4',mode='classes';
const sheet=(id,name,labels)=>({id,name,rows:labels.map((module,i)=>({id:id.repeat(15)+i,task:true,module,title:module,cells:[{link:{type:'web',url:'https://youtu.be/'+id.repeat(10)+(i===4?0:i)}}]}))});
const catalog={workbooks:[{id:'book',collection:scope,sheets:[sheet('a','DBMS',['1','2','3','4','5','6']),sheet('b','AI',['A','B']),sheet('c','AI Lab',['A','B'])]}]};
const groups=moduleSubjects(catalog,scope,mode);
const select=(s,id,mods)=>setModules(s,groups,scope,mode,id,mods);
const queue=s=>subjectQueues(catalog,s,scope);
test('held reviews and ongoing videos stay out, even after reload',()=>{
 const s=blankState();s.progress.aaaaaaaaaaaaaaa0={status:'doing',reviewDate:today()};
 const held=validState(JSON.parse(JSON.stringify(select(s,'a',['3','4','6']))));
 const group=queue(held).find(g=>g.id==='a');
 assert.deepEqual(group.choices.map(c=>c.row.module),['3','4','6']);
 assert.equal(group.total,5);
 assert.deepEqual(held.progress,s.progress);
 assert.equal(queue(select(held,'a',null))[0].next.id,'aaaaaaaaaaaaaaa0');
});
test('bypass is scoped, reversible and does not erase choices',()=>{
 const held=select(select(blankState(),'a',[]),'b',['B']);
 const bypass={...held,preferences:{...held.preferences,moduleBypass:{[holdKey(scope,mode)]:true}}};
 assert.equal(queue(held).filter(g=>g.next).length,1);
 assert.equal(queue(bypass).filter(g=>g.next).length,2);
 assert.equal(queue(held)[0].next.module,'B');
 assert.equal(subjectQueues(catalog,held,scope,'labs')[0].next.module,'A');
 assert.deepEqual(queue(select(bypass,null,null)),queue(blankState()));
});
test('module selection resolves shared videos, skips playing and completed lessons',()=>{
 const s=select(blankState(),'a',['5','6']);
 const first=queue(s)[0].next;
 assert.equal(first.module,'5');
 assert.equal(subjectQueues(catalog,s,scope,mode,first).find(g=>g.id==='a').next.module,'6');
 s.progress.aaaaaaaaaaaaaaa5={status:'done'};
 assert.equal(subjectQueues(catalog,s,scope,mode,first).find(g=>g.id==='a').next,undefined);
 assert.throws(()=>validState({...s,preferences:{moduleHolds:{a:42}}}));
});
