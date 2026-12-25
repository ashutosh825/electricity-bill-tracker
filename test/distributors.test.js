import test from 'node:test';
import assert from 'node:assert/strict';
import {distributorNames} from '../src/billParser.js';
import {distributorSelection,selectedDistributor,otherDistributor} from '../src/distributors.js';

test('known and PDF-detected distributors map to listed choices',()=>{
 for(const name of distributorNames){
  assert.deepEqual(distributorSelection(name),{choice:name,other:''});
  assert.equal(selectedDistributor(distributorSelection(name)),name);
 }
 assert.equal(new Set(distributorNames).size,distributorNames.length);
});
test('custom and blank distributor names remain editable and never save the Other sentinel',()=>{
 assert.deepEqual(distributorSelection('Custom Power'),{choice:otherDistributor,other:'Custom Power'});
 assert.equal(selectedDistributor(distributorSelection('Custom Power')),'Custom Power');
 assert.equal(selectedDistributor({choice:otherDistributor,other:'  Custom Power  '}),'Custom Power');
 assert.equal(selectedDistributor({choice:otherDistributor,other:'   '}),'');
 assert.equal(selectedDistributor(distributorSelection('')),'');
});
