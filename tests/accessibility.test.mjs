import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blankState,validState} from '../src/model.mjs';
import {pack,unpack} from '../src/portableBackup.mjs';
import {accessibilityDefaults,reducedMotion} from '../src/accessibility.mjs';
import {menuSearchItems} from '../src/menuSearch.mjs';

test('accessibility controls are optional on legacy profiles and survive backups',()=>{
 const state=validState(blankState());
 const catalog={workbooks:[],pdfs:[]};
 const choices={textSize:'large',reduceMotion:true,highContrast:true,largeControls:true};
 Object.assign(state.preferences,choices);
 const saved=unpack(pack(state,catalog),catalog);
 for(const [key,value] of Object.entries(choices))assert.equal(saved.data.preferences[key],value);
 for(const key of ['reduceMotion','highContrast','largeControls']){
  assert.throws(()=>validState({...state,preferences:{...state.preferences,[key]:'false'}}));
 }
 assert.equal(accessibilityDefaults.textSize,'comfortable');
 assert.equal(reducedMotion(),false);
 assert.ok(menuSearchItems().find(item=>item.url==='#view=settings&section=accessibility'));
});