import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectLegacyState,prepareModernCandidate} from './data-foundation.mjs';
const legacy = () => ({trips:[{id:'trip-1',loadout:[{source:'inventory',key:'inventory:gear-1',name:'Fridge'}]}],vehicles:[{id:'car-1'}],equipment:[{id:'gear-1',name:'Fridge',status:'Owned'}]});
test('valid legacy state is accepted',()=>assert.equal(inspectLegacyState(legacy()).valid,true));
test('candidate preserves input and adds non-assumptive defaults',()=>{
 const input=legacy(),before=JSON.stringify(input),out=prepareModernCandidate(input);
 assert.equal(out.ok,true);assert.equal(JSON.stringify(input),before);
 assert.equal(out.candidate.state.equipment[0].condition,'Not Checked');
 assert.equal(out.candidate.state.trips[0].lifecycle.state,'planning');
 assert.equal(out.candidate.state.trips[0].loadout[0].inventoryItemId,'gear-1');
});
test('duplicate trip IDs prevent migration',()=>{
 const input=legacy();input.trips.push({...input.trips[0]});
 assert.equal(prepareModernCandidate(input).ok,false);
});
test('missing inventory references warn without inventing master records',()=>{
 const input=legacy();input.equipment=[];
 const out=prepareModernCandidate(input);
 assert.equal(out.ok,true);assert.equal(out.inspection.warnings.length,1);
 assert.equal(out.candidate.state.trips[0].loadout[0].inventoryItemId,undefined);
});
