import test from 'node:test';import assert from 'node:assert/strict';import {calculate,cycleMonths,validate,empty,parseText,warnings,energyFlowScale} from '../src/ledger.js';
test('surplus and billable energy',()=>{assert.equal(calculate({import:230.96,export:405.8,opening:287.01}).closing,461.85);assert.equal(calculate({import:300,export:100,opening:50},{energy:5}).estimate,750)});
test('cycle spans years',()=>{const m=cycleMonths(2026,4);assert.equal(m[0],'2026-04');assert.equal(m[11],'2027-03')});
test('backup validation',()=>{assert.deepEqual(validate(empty()),empty());assert.throws(()=>validate({}));});
test('PDF text is draft only',()=>assert.deepEqual(parseText('Opening Surplus Solar Units 287.01 Closing Surplus Solar Units 461.85'),{opening:287.01,closing:461.85}));
test('carry-forward warning',()=>assert.equal(warnings({opening:0,closing:0},{closing:40}).length,1));
test('installation preferences and tariff overrides validate without changing legacy backups',()=>{
 const data=empty();
 assert.doesNotThrow(()=>validate(data));
 const prefs={...data,settings:{...data.settings,solarCapacity:4.25,location:'Varanasi, Uttar Pradesh',tariffOverride:{slab1:0,slab2:6,slab3:7,fixed:110}}};
 assert.deepEqual(validate(prefs),prefs);
 for(const settings of [{solarCapacity:0},{solarCapacity:Infinity},{location:'  '},{tariffOverride:{slab1:-1,slab2:6,slab3:7,fixed:110}},{tariffOverride:{slab1:5}}]){
  assert.throws(()=>validate({...data,settings:{...data.settings,...settings}}));
 }
 assert.doesNotThrow(()=>validate({...prefs,settings:{...prefs.settings,tariffOverride:null}}));
});
test('energy flow chart uses 500 kWh baseline and auto-expands above 500 kWh',()=>{
 assert.deepEqual(energyFlowScale([]),{step:125,top:500});
 assert.deepEqual(energyFlowScale([{import:180,export:340}]),{step:125,top:500});
 assert.deepEqual(energyFlowScale([{import:500,export:220}]),{step:125,top:500});
 assert.deepEqual(energyFlowScale([{import:520,export:220}]),{step:150,top:600});
 assert.deepEqual(energyFlowScale([{import:300,export:640}]),{step:175,top:700});
});
