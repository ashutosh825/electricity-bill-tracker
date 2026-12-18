import {round,energyReading,householdConsumption,defaultTariff} from './ledger.js';

// Maintainer-supplied urban domestic reference rates, not a verified tariff order.
const tariffSlabs=rates=>[{units:150,rate:rates.slab1},{units:150,rate:rates.slab2},{units:Infinity,rate:rates.slab3}];
export const puvvnlSlabs=tariffSlabs(defaultTariff);
export const isPuvvnl=distributor=>/\bpuvvnl\b|purvanchal\s+vidyut\s+vitran\s+nigam/i.test(distributor||'');
export function slabEnergyCharge(units,rates=defaultTariff){
 const valid=energyReading(units);if(valid===null)return null;
 let remaining=valid,total=0;
 for(const slab of tariffSlabs(rates)){const count=Math.min(remaining,slab.units);total+=count*slab.rate;remaining-=count;if(remaining<=0)break}
 return round(total);
}
export function monthlySolarSavings(b,rates=defaultTariff){
 const consumption=householdConsumption(b);
 if(consumption===null)return null;
 const withoutSolar=slabEnergyCharge(consumption,rates);
 let withSolar=energyReading(b.energyCharges),source='reported';
 if(withSolar===null){
  const imp=energyReading(b.import),exp=energyReading(b.export),opening=energyReading(b.opening);
  if(imp===null||exp===null||opening===null)return null;
  withSolar=slabEnergyCharge(Math.max(0,round(imp-exp-opening)),rates);source='estimated';
 }
 return {consumption,withoutSolar,withSolar,savings:round(withoutSolar-withSolar),source};
}
export function solarSavingsSummary(bills,rates=defaultTariff){
 const months=bills.map(b=>({month:b.month,result:monthlySolarSavings(b,rates)}));
 const complete=months.filter(m=>m.result!==null);
 return {months,total:complete.length?round(complete.reduce((sum,m)=>sum+m.result.savings,0)):null,count:complete.length,estimated:complete.filter(m=>m.result.source==='estimated').length,recorded:bills.length};
}
