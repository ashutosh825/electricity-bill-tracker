import test from 'node:test';
import assert from 'node:assert/strict';
import {provisionalMinimumErrors} from '../src/provisionalReadings.js';

const saved={importCurrent:110.125,exportCurrent:80,generation:32};

test('each decrease reports its exact saved minimum and clears independently',()=>{
 const form={importCurrent:'110.124',exportCurrent:'79',generation:'0'};
 assert.deepEqual(provisionalMinimumErrors(form,saved),saved);
 form.importCurrent='110.125';
 assert.deepEqual(provisionalMinimumErrors(form,saved),{exportCurrent:80,generation:32});
 assert.deepEqual(provisionalMinimumErrors({...form,exportCurrent:'81',generation:'32'},saved),{});
});

test('meter minima use the higher of opening and saved readings',()=>{
 const form={importPrevious:'120',exportPrevious:60,importCurrent:119,exportCurrent:60};
 assert.deepEqual(provisionalMinimumErrors(form),{importCurrent:120});
 assert.deepEqual(provisionalMinimumErrors(form,saved),{importCurrent:120,exportCurrent:80});
});

test('blank required inputs are not zero and a zero minimum is reported',()=>{
 assert.deepEqual(provisionalMinimumErrors({importCurrent:'',exportCurrent:null},saved),{});
 assert.deepEqual(provisionalMinimumErrors({generation:'-1',importCurrent:0}),{generation:0});
});
