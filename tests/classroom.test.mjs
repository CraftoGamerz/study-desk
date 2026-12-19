import test from 'node:test';
import assert from 'node:assert/strict';
import {stableTopics} from '../classroom.mjs';
test('class topics survive row insertion and changed links, duplicates remain distinct',()=>{
 const make=titles=>{const book={sheets:[{id:'A',rows:titles.map((title,i)=>({title,task:true,module:'1',number:i+1,cells:[{value:i}]}))}]};stableTopics(book);assert(book.managed);return book.sheets[0].rows.map(r=>r.id)};
 const original=make(['Scheduling','Trees','Trees']);
 assert.equal(new Set(original).size,3);
 assert.deepEqual(make(['Memory','Scheduling','Trees','Trees']).slice(1),original);
});