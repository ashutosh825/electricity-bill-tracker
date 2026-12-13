// Read PDF.js positioned text rather than assuming PDF text is in reading order.
const N='[-−]?(?:\\d[\\d,]*)(?:\\.\\d+)?';
const number=s=>Number(s.replace(/[, ]/g,'').replace('−','-'));
const numeric=s=>new RegExp('^\\s*('+N+')\\s*$').test(s);
const norm=s=>s.replace(/\s+/g,' ').trim();
const months='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
const dateRE='(\\d{1,2})[-/ ]([A-Z]{3})[-/ ](\\d{4})';
function iso(s){const m=s?.match(new RegExp(dateRE,'i'));if(!m)return;const k=months.indexOf(m[2].toUpperCase())+1;if(k&&+m[1]>0&&+m[1]<=31)return m[3]+'-'+String(k).padStart(2,'0')+'-'+m[1].padStart(2,'0')}
const round=n=>Math.round(n*100)/100;
export function layoutPage(content,width,height){return {width,height,items:content.items.filter(i=>i.str?.trim()&&i.transform).map(i=>({text:i.str,x:i.transform[4],y:height-i.transform[5],w:i.width||0}))}}
function rows(page){const list=[];for(const item of [...page.items].sort((a,b)=>a.y-b.y||a.x-b.x)){const last=list.at(-1);if(last&&Math.abs(last.y-item.y)<=2.8)last.items.push(item);else list.push({y:item.y,items:[item]})}return list.map(r=>({...r,items:r.items.sort((a,b)=>a.x-b.x),text:norm(r.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' '))}))}
function valueOnSide(row,pattern,width,side){const items=row.items.filter(i=>side==='left'?i.x<width*.515:i.x>=width*.515);const t=norm(items.map(i=>i.text).join(' '));if(!pattern.test(t))return;const standalone=items.filter(i=>numeric(i.text));if(standalone.length)return number(standalone.at(-1).text);const m=t.match(new RegExp('('+N+')\\s*$'));if(m)return number(m[1])}
function nearSurplus(page,rs,pattern,side){for(const row of rs){if(!pattern.test(row.text))continue;const labelItems=row.items.filter(i=>side==='opening'?i.x<page.width*.61:i.x>=page.width*.61);if(!pattern.test(norm(labelItems.map(i=>i.text).join(' '))))continue;const [lo,hi]=side==='opening'?[.46,.61]:[.83,1];const choices=page.items.filter(i=>i.x>=page.width*lo&&i.x<page.width*hi&&Math.abs(i.y-row.y)<=13&&numeric(i.text)).sort((a,b)=>Math.abs(a.y-row.y)-Math.abs(b.y-row.y));if(choices.length)return number(choices[0].text);const m=norm(labelItems.map(i=>i.text).join(' ')).match(new RegExp(pattern.source+'\\s*[:]?\\s*('+N+')','i'));if(m)return number(m[1])}}
export function parseBillPages(pages){
 const values={},issues=[],sources={};const put=(k,v,source)=>{if(v!==undefined&&v!==null&&v!==''&&!(typeof v==='number'&&!Number.isFinite(v))){values[k]=v;sources[k]=source}};
 const date=(t,re)=>iso(t.match(re)?.[1]);
 for(let i=0;i<pages.length;i++){const p=pages[i],rs=rows(p),src='Page '+(i+1),joined=rs.map(r=>r.text).join('\n');
  for(const r of rs){const t=r.text;
   if(!values.periodStart&&/Bill\s+Duration/i.test(t)){const m=t.match(new RegExp(dateRE+'\\s+To\\s+'+dateRE,'i'));if(m){put('periodStart',iso(m[0]),src+' · Bill Duration');put('periodEnd',iso(m[4]+'-'+m[5]+'-'+m[6]),src+' · Bill Duration')}}
   if(!values.issueMonth&&/Bill\s+Month/i.test(t)){const m=t.match(/Bill\s+Month\s*[:\s]*([A-Z]{3})[- ](\d{4})/i);if(m){const j=months.indexOf(m[1].toUpperCase())+1;if(j)put('issueMonth',m[2]+'-'+String(j).padStart(2,'0'),src+' · Bill Month')}}
   if(!values.billDate&&/Bill\s+Date/i.test(t))put('billDate',date(t,new RegExp('Bill\\s+Date\\s*[:\\s]*('+dateRE+')','i')),src);
   if(!values.dueDate&&/Due\s+Date\s*:/i.test(t))put('dueDate',date(t,new RegExp('Due\\s+Date\\s*:\\s*('+dateRE+')','i')),src);
   if(values.netBilled===undefined){const m=t.match(new RegExp('Net\\s+Billed\\s+Units?\\s*(?:\\d+\\s*)?:\\s*('+N+')\\s*(?:KWH|KVAH)','i'));if(m)put('netBilled',number(m[1]),src+' · Net Billed Unit')}
   if(values.meter===undefined){const m=t.match(/Connection\s+Type\s*:\s*(SMART\s+POSTPAID|SMART\s+PREPAID|POSTPAID|PREPAID)/i);if(m)put('meter',norm(m[1]).toUpperCase(),src+' · Connection Type')}
   if(values.powerFactor===undefined){const m=t.match(new RegExp('Power\\s+Factor\\s*(?:\\d+\\s*)?:\\s*('+N+')','i'));if(m)put('powerFactor',number(m[1]),src)}
   if(values.billedDemand===undefined){const m=t.match(new RegExp('Billed\\s+Demand\\s*\\(Load\\)\\s*\\d*\\s*:\\s*('+N+')','i'));if(m)put('billedDemand',number(m[1]),src)}
  }
  // Only exact KWH / KWHE rows, not KVAH or the historical consumption table.
  if(/Meter\s+Reading\s+Details|Meter\s+Make\s*&?\s*Number|Meter\s+Units/i.test(joined)){for(const r of rs){const t=r.text;const m=t.match(new RegExp('\\b(KWHE|KWH)\\s+('+dateRE+')\\s*(?:\\d{1,2}:\\d{2})?\\s+('+N+')\\s+('+dateRE+')\\s*(?:\\d{1,2}:\\d{2})?\\s+('+N+')\\s+('+N+')\\s+('+N+')\\s+('+N+')\\s+\\1\\b','i'));if(!m)continue;const k=m[1].toUpperCase()==='KWH'?'import':'export';const ds=iso(m[2]),de=iso(m[7]),prev=number(m[6]),curr=number(m[11]),diff=number(m[12]),mf=number(m[13]),cons=number(m[14]);if(values[k]!==undefined){issues.push('Multiple '+m[1]+' meter rows found; verify manually.');continue}put(k,cons,src+' · '+m[1]+' consumption');put(k+'Previous',prev,src);put(k+'Current',curr,src);if(Math.abs(round(curr-prev)-diff)>.02||Math.abs(round(diff*mf)-cons)>.02)issues.push(m[1]+' reading difference or multiplier does not reconcile.');if(!values.periodStart){put('periodStart',ds,src+' · Meter readings');put('periodEnd',de,src+' · Meter readings')}}
   put('opening',nearSurplus(p,rs,/Opening\s+Surplus\s+Solar\s+Units/i,'opening'),src+' · Opening Surplus');put('closing',nearSurplus(p,rs,/Closing\s+Surplus\s+Solar\s+Units/i,'closing'),src+' · Closing Surplus');
  }
  // First charge table only; never match explanatory notes or rates in Table 2.
  let inTable=false;const map=[['energyCharges',/\/\s*Energy Charges\b/i,'left'],['demand',/\/\s*Demand Charges\b/i,'left'],['minimumCharges',/\/\s*Minimum Charges\b/i,'left'],['electricityDuty',/\/\s*Electricity Duty\b/i,'left'],['excessDemand',/\/\s*Excess Demand Penalty\b/i,'left'],['lowPF',/\/\s*Low PF Surcharge\b/i,'left'],['fppa',/\/\s*FPPA Surcharge\b/i,'left'],['otherTable',/\/\s*Other Charges\b/i,'left'],['currentLpsc',/\/\s*Current LPSC\b/i,'right'],['amount',/\/\s*Current Bill Amount\b/i,'right'],['subsidy',/\/\s*Subsidy by Govt\b/i,'right'],['arrears',/\/\s*Arrear Amount\b/i,'right'],['payable',/\/\s*Payable Amount\b/i,'right']];
  for(const r of rs){if(/Table\s*1\s*:/i.test(r.text)&&/Bill Details/i.test(r.text))inTable=true;if(/Table\s*[2-9]\s*:/.test(r.text))inTable=false;if(inTable)for(const [k,re,side] of map)if(values[k]===undefined)put(k,valueOnSide(r,re,p.width,side),src+' · Table 1')}
 }
 if(values.periodStart)put('month',values.periodStart.slice(0,7),sources.periodStart);
 const chargeKeys=['minimumCharges','electricityDuty','excessDemand','lowPF','fppa','otherTable','currentLpsc'];
 if(chargeKeys.every(k=>values[k]!==undefined))put('other',round(chargeKeys.reduce((s,k)=>s+values[k],0)),'Table 1 · sum of duty, FPPA and other non-energy charges');
 const required=['month','import','export','opening','closing','demand','subsidy','other','amount'];const missing=required.filter(k=>values[k]===undefined);
 if(['import','export','opening','closing'].every(k=>values[k]!==undefined)&&Math.abs(round(Math.max(0,values.opening+values.export-values.import))-values.closing)>.02)issues.push('Reported closing surplus does not reconcile; check utility adjustments.');
 if(['energyCharges','demand','other','amount','subsidy'].every(k=>values[k]!==undefined)&&Math.abs(round(values.energyCharges+values.demand+values.other)-values.amount)>.02)issues.push('Table 1 charges do not add up to current bill amount; verify before saving.');
 return {values,missing,issues,sources};
}
