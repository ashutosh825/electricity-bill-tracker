import test from 'node:test';
import assert from 'node:assert/strict';
import {recorded,billMetrics,difference,choosePair,chartDomain,comparisonBills} from '../src/comparison.js';
test('missing values stay missing, actual zero is preserved',()=>{assert.equal(recorded(''),null);assert.equal(recorded(null),null);assert.equal(recorded('0'),0);assert.equal(billMetrics({import:10}).net,null);assert.equal(billMetrics({amount:0}).amount,0)});
test('net and billable energy',()=>{const m=billMetrics({import:189.71,export:260.26,opening:778.49,closing:849.04});assert.equal(m.net,-70.55);assert.equal(m.billable,0);assert.equal(m.closing,849.04);assert.equal(billMetrics({import:300,export:100,opening:50}).billable,150)});
test('deltas handle zero and negative bases',()=>{assert.deepEqual(difference(100,80),{delta:-20,percent:-20});assert.deepEqual(difference(0,10),{delta:10,percent:null});assert.deepEqual(difference(-20,-10),{delta:10,percent:null});assert.deepEqual(difference(null,10),{delta:null,percent:null})});
test('comparison is restricted to final bills in the selected cycle',()=>{
 const bills=['2026-11','2026-02','2026-03'].map(month=>({month}));
 bills.push({month:'2026-04',provisional:true});
 assert.deepEqual(comparisonBills(bills,['2026-02','2026-03','2026-04']).map(b=>b.month),['2026-02','2026-03']);
 assert.deepEqual(choosePair(bills,['2026-02','2026-03','2026-04']),['2026-02','2026-03']);
 assert.deepEqual(choosePair(bills,['2026-02']),['2026-02','2026-02']);
 assert.deepEqual(choosePair(bills,['2025-01']),['','']);
 assert.deepEqual(choosePair([],[]),['','']);
});
test('signed chart domain always includes zero',()=>{assert.deepEqual(chartDomain([-20,30,null]),[-20,30]);assert.deepEqual(chartDomain([null,0]),[0,1]);assert.deepEqual(chartDomain([-7,-2]),[-7,0])});
