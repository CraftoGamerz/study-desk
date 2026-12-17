import {test} from 'node:test';
import assert from 'node:assert/strict';
import {upsertRoutine,coursework,driveLink} from '../src/routine.mjs';
import {blankState,validState} from '../src/model.mjs';
import {combine,pack,unpack} from '../src/portableBackup.mjs';
const r={meta:{routineId:'term',routineName:'My term',batches:['A']},subjects:[{id:'math',label:'Maths'},{id:'lab',label:'Lab'}],schedule:{1:[{subj:'math',time:'10:00',batch:'A'}]}};
test('reimport keeps tracking, batch and personal marks across revised schedules',()=>{
 const b=upsertRoutine(coursework(),r);
 b.routines[0].tracked=['lab'];b.routines[0].batch='A';b.marks.task='submitted';
 const next=upsertRoutine(b,{...r,schedule:{}});
 assert.deepEqual(next.routines[0].tracked,['lab']);assert.equal(next.routines[0].batch,'A');
 assert.deepEqual(next.routines[0].schedule,{});
 const catalog={workbooks:[],pdfs:[]};
 const state=validState({...blankState(),coursework:next});
 const restored=unpack(pack(state,catalog),catalog).data;
 assert.deepEqual(combine(validState(blankState()),restored,'merge',false).coursework,next);
});
test('invalid schedule and misleading links rejected',()=>{
 assert.throws(()=>upsertRoutine(coursework(),{...r,subjects:[]}));
 assert.throws(()=>upsertRoutine(coursework(),{...r,schedule:{1:[{subj:'missing',time:'10'}]}}));
 assert(!driveLink('javascript:void(0)'));assert(!driveLink('https://drive.google.com.invalid/file'));
 assert(driveLink(''));assert(driveLink('https://drive.google.com/file/d/example'));
});
