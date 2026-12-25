import {round} from './ledger.js';

export function recorded(value){
 if(value===null||value===undefined||(typeof value==='string'&&!value.trim()))return null;
 if(typeof value!=='number'&&typeof value!=='string')return null;
 const n=Number(value);return Number.isFinite(n)?n:null;
}
export function billMetrics(b){
 const read=k=>recorded(b?.[k]);
 const imp=read('import'),exp=read('export'),opening=read('opening');
 const net=imp===null||exp===null?null:round(imp-exp);
 const billable=net===null||opening===null?null:round(Math.max(0,net-opening));
 return {import:imp,export:exp,net,opening,closing:read('closing'),billable,amount:read('amount'),demand:read('demand'),subsidy:read('subsidy'),other:read('other'),energyCharges:read('energyCharges'),electricityDuty:read('electricityDuty'),fppa:read('fppa'),payable:read('payable')};
}
export function difference(a,b){
 if(a===null||b===null||!Number.isFinite(a)||!Number.isFinite(b))return {delta:null,percent:null};
 return {delta:round(b-a),percent:a>0?round((b-a)/a*100):null};
}
export const metrics=[
 {key:'import',label:'Grid import',unit:'kWh',group:'energy'},
 {key:'export',label:'Solar export',unit:'kWh',group:'energy'},
 {key:'net',label:'Net usage',unit:'kWh',group:'energy',detail:'Import minus export'},
 {key:'opening',label:'Opening surplus',unit:'kWh',group:'energy'},
 {key:'closing',label:'Reported closing surplus',unit:'kWh',group:'energy'},
 {key:'billable',label:'Calculated billable energy',unit:'kWh',group:'energy',detail:'After opening surplus; estimate only'},
 {key:'amount',label:'Actual bill amount',unit:'₹',group:'charges'},
 {key:'demand',label:'Demand charges',unit:'₹',group:'charges'},
 {key:'subsidy',label:'Government subsidy',unit:'₹',group:'charges'},
 {key:'other',label:'Other charges / credits',unit:'₹',group:'charges'},
 {key:'energyCharges',label:'Reported energy charges',unit:'₹',group:'extra'},
 {key:'electricityDuty',label:'Electricity duty',unit:'₹',group:'extra'},
 {key:'fppa',label:'FPPA adjustment',unit:'₹',group:'extra'},
 {key:'payable',label:'Reported total payable',unit:'₹',group:'extra',detail:'May include arrears and rounding'}
];
export function comparisonBills(bills,cycle){
 const months=new Set(cycle);
 return bills.filter(b=>!b.provisional&&months.has(b.month)).sort((a,b)=>a.month.localeCompare(b.month));
}
export function choosePair(bills,cycle){
 const keys=[...new Set(comparisonBills(bills,cycle).map(b=>b.month))];
 return [keys.at(-2)||keys.at(-1)||'',keys.at(-1)||''];
}
export function chartDomain(values){
 const finite=values.filter(v=>v!==null&&Number.isFinite(v));
 const min=Math.min(0,...finite),max=Math.max(0,...finite);
 return min===max?[0,1]:[min,max];
}
