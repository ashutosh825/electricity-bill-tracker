import test from 'node:test';
import assert from 'node:assert/strict';
import {slabEnergyCharge,monthlySolarSavings,solarSavingsSummary,isPuvvnl} from '../src/solarSavings.js';
test('progressive slabs and fractional units',()=>{assert.equal(slabEnergyCharge(150),825);assert.equal(slabEnergyCharge(300),1725);assert.equal(slabEnergyCharge(301),1731.5);assert.equal(slabEnergyCharge(243.25),1384.5)});
test('November savings excludes surplus, demand and other benefits',()=>{assert.deepEqual(monthlySolarSavings({import:189.71,export:260.26,generation:313.8,opening:778.49,closing:849.04,energyCharges:0,amount:251.24,payout:2}),{consumption:243.25,withoutSolar:1384.5,withSolar:0,savings:1384.5,source:'reported'})});
test('estimates only residual billable energy if actual charge absent',()=>{assert.deepEqual(monthlySolarSavings({import:300,export:50,generation:100,opening:50}),{consumption:350,withoutSolar:2050,withSolar:1125,savings:925,source:'estimated'})});
test('missing readings not zero and annual totals sum monthly slabs',()=>{assert.equal(monthlySolarSavings({import:100,export:0}),null);assert.equal(monthlySolarSavings({import:100,export:0,generation:100}),null);const b={import:100,export:0,generation:50,energyCharges:550};const r=solarSavingsSummary([{...b,month:'2026-10'},{...b,month:'2026-11'},{month:'2026-12'}]);assert.equal(r.total,550);assert.equal(r.count,2);assert.equal(r.recorded,3);assert.equal(solarSavingsSummary([]).total,null)});
test('tariff restricted to matching distributor',()=>{assert.equal(isPuvvnl('PuVVNL'),true);assert.equal(isPuvvnl('Purvanchal Vidyut Vitran Nigam Ltd.'),true);assert.equal(isPuvvnl('Tata Power'),false)});
test('custom tariff changes estimates across all slabs, not reported charges or fixed charges',()=>{
 const rates={slab1:4,slab2:7,slab3:9,fixed:999};
 assert.equal(slabEnergyCharge(350,rates),2100);
 const bill={month:'2026-11',import:300,export:50,generation:100,opening:50,energyCharges:250,amount:600};
 const result=monthlySolarSavings(bill,rates);
 assert.equal(result.withoutSolar,2100);assert.equal(result.withSolar,250);assert.equal(result.savings,1850);
 const estimated={...bill,energyCharges:null};
 assert.equal(monthlySolarSavings(estimated,rates).withSolar,950);
 assert.equal(solarSavingsSummary([bill,estimated],rates).total,3000);
 assert.equal(bill.amount,600);assert.equal(bill.energyCharges,250);
});
