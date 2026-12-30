export const round=n=>Math.round((n+Number.EPSILON)*100)/100;
export const num=v=>Number.isFinite(Number(v))?Number(v):0;
export const monthNames=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat('en-IN',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2020,i,1))));
export function cycleMonths(year,start){return Array.from({length:12},(_,i)=>{const d=new Date(Date.UTC(year,start-1+i,1));return d.toISOString().slice(0,7)})}
export function calculate(b,rates={}){const net=round(num(b.import)-num(b.export));const available=round(net-num(b.opening));const billable=Math.max(0,available);const closing=Math.max(0,-available);return {net,billable,closing,estimate:round(billable*num(rates.energy)+num(b.demand)+num(b.other)-num(b.subsidy))}}

export function energyReading(value){
 if(value==null||(typeof value==='string'&&!value.trim())||!['number','string'].includes(typeof value))return null;
 const n=Number(value);return Number.isFinite(n)&&n>=0?n:null;
}
export function householdConsumption(b){
 const i=energyReading(b.import),e=energyReading(b.export),g=energyReading(b.generation);
 if(i===null||e===null||g===null||round(g-e)<0)return null;
 return round(i+g-e);
}
export function consumptionSummary(bills){
 const complete=bills.filter(b=>householdConsumption(b)!==null);
 return {total:complete.length?round(complete.reduce((sum,b)=>sum+householdConsumption(b),0)):null,generation:complete.length?round(complete.reduce((sum,b)=>sum+energyReading(b.generation),0)):null,count:complete.length,recorded:bills.length};
}

export function warnings(b,previous){const w=[];if(energyReading(b.generation)!==null&&energyReading(b.export)!==null&&round(energyReading(b.generation)-energyReading(b.export))<0)w.push('Solar export exceeds recorded generation; check matching meter periods or battery storage');if(['import','export','opening','closing'].some(k=>num(b[k])<0))w.push('Negative meter or surplus value');if(b.closing!==''&&b.closing!=null&&Math.abs(num(b.closing)-calculate(b).closing)>.02)w.push('Closing surplus differs from calculated balance');if(previous&&previous.closing!==''&&previous.closing!=null&&Math.abs(num(previous.closing)-num(b.opening))>.02)w.push('Opening surplus differs from previous closing');return w}
export const defaultTariff=Object.freeze({slab1:5.5,slab2:6,slab3:6.5,fixed:110});
export const defaultInstallation=Object.freeze({solarCapacity:3,location:'Mau, Uttar Pradesh'});
export function validatePreferences(settings){
 if(settings.animations!==undefined&&typeof settings.animations!=='boolean')throw Error('Invalid animation preference');
 if(settings.solarCapacity!==undefined&&(typeof settings.solarCapacity!=='number'||!Number.isFinite(settings.solarCapacity)||settings.solarCapacity<=0))throw Error('Solar array capacity must be a positive number.');
 if(settings.location!==undefined&&(typeof settings.location!=='string'||!settings.location.trim()||settings.location.length>120))throw Error('Enter a location of 1–120 characters.');
 const tariff=settings.tariffOverride;
 if(tariff!=null&&(typeof tariff!=='object'||Array.isArray(tariff)||Object.keys(defaultTariff).some(k=>typeof tariff[k]!=='number'||!Number.isFinite(tariff[k])||tariff[k]<0)))throw Error('Custom tariff rates must be finite non-negative numbers.');
 return settings;
}
export const empty=()=>({version:1,bills:[],updates:[],settings:{start:4,energy:0,payout:0}});
export const fields=[['import','Import units (kWh)'],['export','Export units (kWh)'],['opening','Opening surplus (kWh)'],['closing','Reported closing surplus (kWh)'],['demand','Demand charges (₹)'],['subsidy','Subsidy (₹)'],['other','Other charges / credits (₹)'],['amount','Actual bill amount (₹)']];
export function validate(d){if(!d||d.version!==1||!Array.isArray(d.bills)||!Array.isArray(d.updates)||!d.settings||!Number.isInteger(d.settings.start)||d.settings.start<1||d.settings.start>12)throw Error('Invalid backup format');if(d.settings.distributor!==undefined&&(typeof d.settings.distributor!=='string'||!d.settings.distributor.trim()||d.settings.distributor.length>120))throw Error('Enter a valid electricity distributor (1–120 characters)');if(![d.settings.energy,d.settings.payout].every(x=>Number.isFinite(Number(x))&&Number(x)>=0))throw Error('Invalid settings');validatePreferences(d.settings);const seen=new Set();for(const b of d.bills){if(!b||!/^\d{4}-(0[1-9]|1[0-2])$/.test(b.month)||seen.has(b.month))throw Error('Invalid or duplicate month');seen.add(b.month);if(b.generation!=null&&b.generation!==''&&energyReading(b.generation)===null)throw Error('Solar generation must be a non-negative number');for(const [k] of fields)if(b[k]!=null&&b[k]!==''&&!Number.isFinite(Number(b[k])))throw Error('Invalid numeric field');}if(d.updates.some(u=>!u||typeof u.title!=='string'||typeof u.date!=='string'||typeof u.url!=='string'||typeof u.notes!=='string'))throw Error('Invalid utility update');return d}
export function parseText(text){const result={};const labels={opening:'Opening Surplus Solar Units',closing:'Closing Surplus Solar Units',demand:'Demand Charges',subsidy:'Subsidy',amount:'(?:Net Amount Payable|Total Amount Payable|Bill Amount)',import:'(?:Import Units|Imported Units)',export:'(?:Export Units|Exported Units)'};for(const [key,label] of Object.entries(labels)){const m=text.match(new RegExp(label+'\\s*[:₹Rs.]*\\s*(-?[\\d,]+(?:\\.\\d+)?)','i'));if(m)result[key]=Number(m[1].replaceAll(',',''));}return result}

// Keep a 500 kWh minimum ceiling and 100 kWh increments for everyday use.
// For exceptionally high readings, coarsen the tick interval to keep the chart legible.
export function energyFlowScale(rows){
 let max=500;
 for(const b of rows)max=Math.max(max,energyReading(b.import)??0,energyReading(b.export)??0);
 const step=100*Math.ceil(max/1000);
 return {step,top:step*Math.ceil(max/step)};
}
