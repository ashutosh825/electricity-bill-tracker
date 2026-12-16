import {round,energyReading,householdConsumption} from './ledger.js';

// Maintainer-supplied urban domestic reference rates, not a verified tariff order.
export const puvvnlSlabs=[{units:150,rate:5.5},{units:150,rate:6},{units:Infinity,rate:6.5}];
export const isPuvvnl=distributor=>/\bpuvvnl\b|purvanchal\s+vidyut\s+vitran\s+nigam/i.test(distributor||'');
export function slabEnergyCharge(units){
 const valid=energyReading(units);if(valid===null)return null;
 let remaining=valid,total=0;
 for(const slab of puvvnlSlabs){const count=Math.min(remaining,slab.units);total+=count*slab.rate;remaining-=count;if(remaining<=0)break}
 return round(total);
}
export function monthlySolarSavings(b){
 const consumption=householdConsumption(b);
 if(consumption===null)return null;
 const withoutSolar=slabEnergyCharge(consumption);
 let withSolar=energyReading(b.energyCharges),source='reported';
 if(withSolar===null){
  const imp=energyReading(b.import),exp=energyReading(b.export),opening=energyReading(b.opening);
  if(imp===null||exp===null||opening===null)return null;
  withSolar=slabEnergyCharge(Math.max(0,round(imp-exp-opening)));source='estimated';
 }
 return {consumption,withoutSolar,withSolar,savings:round(withoutSolar-withSolar),source};
}
export function solarSavingsSummary(bills){
 const months=bills.map(b=>({month:b.month,result:monthlySolarSavings(b)}));
 const complete=months.filter(m=>m.result!==null);
 return {months,total:complete.length?round(complete.reduce((sum,m)=>sum+m.result.savings,0)):null,count:complete.length,estimated:complete.filter(m=>m.result.source==='estimated').length,recorded:bills.length};
}
