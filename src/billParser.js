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
function parseModernBillPages(pages){
 const values={},issues=[],sources={};const put=(k,v,source)=>{if(v!==undefined&&v!==null&&v!==''&&!(typeof v==='number'&&!Number.isFinite(v))){values[k]=v;sources[k]=source}};
 const date=(t,re)=>iso(t.match(re)?.[1]);
 for(let i=0;i<pages.length;i++){const p=pages[i],rs=rows(p),src='Page '+(i+1),joined=rs.map(r=>r.text).join('\n');
  for(const r of rs){const t=r.text;
   if(!values.periodStart&&/Bill\s+Duration/i.test(t)){const m=t.match(new RegExp(dateRE+'\\s+To\\s+'+dateRE,'i'));if(m){put('periodStart',iso(m[0]),src+' · Bill Duration');put('periodEnd',iso(m[4]+'-'+m[5]+'-'+m[6]),src+' · Bill Duration')}}
   if(!values.issueMonth&&/Bill\s+Month/i.test(t)){const m=t.match(/Bill\s+Month\s*[:\s]*([A-Z]{3})[- ](\d{4})/i);if(m){const j=months.indexOf(m[1].toUpperCase())+1;if(j)put('issueMonth',m[2]+'-'+String(j).padStart(2,'0'),src+' · Bill Month')}}
   if(values.billDate===undefined&&/Bill\s+Date/i.test(t))put('billDate',date(t,new RegExp('Bill\\s+Date\\s*[:\\s]*('+dateRE+')','i')),src);
   if(!values.billNumber){const m=t.match(/\bBill\s*(?:No\.?|Number)\s*[:#]\s*([A-Z0-9\/-]{4,32})/i);if(m)put('billNumber',m[1].trim(),src)}
   if(!values.consumerNumber){const m=t.match(/\b(?:Account|Consumer|Connection)\s*(?:ID|No\.?|Number)\s*[:#]\s*([A-Z0-9\/-]{5,32})/i);if(m)put('consumerNumber',m[1].trim(),src)}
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


// Older PuVVNL prepaid bills have no numbered charge table, and meter cells wrap
// over two lines. Read column bands around the exact meter-type baseline.
function parseLegacyBillPages(pages){
 const values={},sources={},issues=[];
 const put=(k,v,s)=>{if(v!==undefined&&v!==null&&v!==''&&!(typeof v==='number'&&!Number.isFinite(v))){values[k]=v;sources[k]=s}};
 for(let i=0;i<pages.length;i++){
  const p=pages[i],rs=rows(p),src='Page '+(i+1),width=p.width,height=p.height;
  const band=(y,lo,hi,tol)=>p.items.filter(a=>a.x/width>=lo&&a.x/width<hi&&Math.abs(a.y-y)<=tol).sort((a,b)=>a.y-b.y||a.x-b.x);
  const cell=(y,lo,hi,tol)=>norm(band(y,lo,hi,tol).map(a=>a.text).join(' '));
  const cellNumber=(y,lo,hi,tol)=>{const a=band(y,lo,hi,tol);const t=a.map(x=>x.text.trim()).join('');return numeric(t)?number(t):undefined};
  const near=(r,lo,hi,tol=height*.006)=>{const a=band(r.y,lo,hi,tol).filter(x=>numeric(x.text)).sort((a,b)=>Math.abs(a.y-r.y)-Math.abs(b.y-r.y));return a.length?number(a[0].text):undefined};
  const labelRow=(re,lo,hi)=>rs.find(r=>re.test(norm(r.items.filter(a=>a.x/width>=lo&&a.x/width<hi).map(a=>a.text).join(' '))));
  const read=(k,re,ll,lh,vl,vh,tol)=>{const r=labelRow(re,ll,lh);if(r)put(k,near(r,vl,vh,tol),src+' · '+re.source)};
  const meterHeader=rs.find(r=>/Meter Make\s*&\s*Number/i.test(r.text));
  const surplusHeader=rs.find(r=>/Opening Surplus Solar Units/i.test(r.text));
  if(meterHeader){
   for(const a of p.items.filter(a=>a.y>meterHeader.y&&(!surplusHeader||a.y<surplusHeader.y)&&a.x/width>=.14&&a.x/width<.26&&/^(KWH|KWHE)$/i.test(a.text.trim()))){
    const type=a.text.trim().toUpperCase(),k=type==='KWH'?'import':'export',tol=height*.0075;
    const status=cell(a.y,.26,.32,tol);
    if(!/^[A-Z]{1,3}$/i.test(status))continue;
    const ds=iso(cell(a.y,.37,.455,tol).replace(/\s*-\s*/g,'-')),de=iso(cell(a.y,.53,.61,tol).replace(/\s*-\s*/g,'-'));
    const prev=cellNumber(a.y,.455,.53,tol),curr=cellNumber(a.y,.61,.675,tol),diff=cellNumber(a.y,.675,.735,tol),mf=cellNumber(a.y,.735,.79,tol);
    const consCell=cell(a.y,.79,.875,tol),m=consCell.match(new RegExp('^('+N+')\\s*'+type+'$','i'));
    if(!m||!ds||!de)continue;
    const cons=number(m[1]);if(values[k]!==undefined){issues.push('Multiple '+type+' rows; verify manually.');continue}
    put(k,cons,src+' · '+type+' Meter Units');put(k+'Previous',prev,src);put(k+'Current',curr,src);
    if([prev,curr,diff,mf].every(Number.isFinite)&&(Math.abs(round(curr-prev)-diff)>.02||Math.abs(round(diff*mf)-cons)>.02))issues.push(type+' meter readings do not reconcile.');
    if(values.periodStart&&(values.periodStart!==ds||values.periodEnd!==de))issues.push('Import and export reading periods differ.');
    if(!values.periodStart){put('periodStart',ds,src+' · Meter readings');put('periodEnd',de,src+' · Meter readings')}
   }
   put('opening',nearSurplus(p,rs,/Opening\s+Surplus\s+Solar\s+Units/i,'opening'),src+' · Opening Surplus');
   put('closing',nearSurplus(p,rs,/Closing\s+Surplus\s+Solar\s+Units/i,'closing'),src+' · Closing Surplus');
  }
  // Legacy charge summary uses a 48% column split, not the modern 51.5%.
  const current=labelRow(/\bNet\s+Current\s+Bill\b/i,.48,.86);
  if(current&&meterHeader){
   const entries=[['energyCharges',/\bEnergy Charges\b/i,0,.40,.40,.48],['demand',/\bDemand Charges\b/i,0,.40,.40,.48],['minimumCharges',/\bMinimum Charges\b/i,0,.40,.40,.48],['greenEnergy',/\bGreen Energy Charges\b/i,0,.40,.40,.48],['electricityDuty',/\bElectricity Duty\b/i,0,.40,.40,.48],['excessDemand',/\bExcess Demand Penalty\b/i,0,.40,.40,.48],['lowPF',/\bLow PF Surcharge\b/i,0,.40,.40,.48],['ltSurcharge',/\bLT Metering Energy Surcharge\b/i,0,.40,.40,.48],['miscCharges',/\bMisc\.?\s*Charges\b/i,0,.40,.40,.48],['currentLpsc',/\bCurrent LPSC\b/i,.48,.88,.88,1],['cgst',/\bCGST\b/i,.48,.88,.88,1],['sgst',/\bSGST\b/i,.48,.88,.88,1],['amount',/\bNet Current Bill\b/i,.48,.88,.88,1],['subsidy',/\bSubsidy by Govt\b/i,.48,.88,.88,1],['arrears',/\bArrear Amount\b/i,.48,.88,.88,1],['payable',/\bPayable Amount\b/i,.48,.88,.88,1]];
   for(const [k,re,ll,lh,vl,vh] of entries){
    const r=rs.find(r=>r.y>=current.y-height*.09&&r.y<meterHeader.y&&re.test(norm(r.items.filter(a=>a.x/width>=ll&&a.x/width<lh).map(a=>a.text).join(' ')))&&(k!=='energyCharges'||!/\bGreen Energy Charges\b/i.test(r.text)));
    if(r)put(k,near(r,vl,vh,height*.0055),src+' · Legacy charge summary');
   }
   const bill=labelRow(/\bBill Date\b/i,0,.23);
   if(bill){const date=iso(cell(bill.y,.20,.355,height*.004));put('billDate',date,src+' · Bill Date');if(date)put('issueMonth',date.slice(0,7),src+' · Bill Date')}
   const meter=labelRow(/\bMeter Type\b/i,.48,.72);if(meter)put('meter',cell(meter.y,.72,.98,height*.004),src+' · Meter Type');
   const connection=labelRow(/\bConnection Type\b/i,.48,.72);if(connection)put('connectionType',cell(connection.y,.72,.98,height*.004),src+' · Connection Type');
   read('billedDemand',/\bBilled Demand\b/i,.48,.72,.72,.98);
   read('powerFactor',/\bPower Factor\b/i,0,.23,.23,.34);
   read('progressiveSubsidy',/\bProgressive Subsidy\b/i,0,.23,.23,.34);
   read('netBilled',/\bNet Billed Units?\b/i,0,.20,.20,.35,height*.012);
  }
  // FPPA is already included in Misc. Charges. Record it for review only.
  if(rs.some(r=>/Details of Miscellaneous Charges/i.test(r.text))){
   read('fppa',/\bFPPA Surcharge\b/i,.45,.90,.90,1);
   read('rebate',/\bRebate\b/i,0,.40,.40,.48);
  }
 }
 if(values.periodStart)put('month',values.periodStart.slice(0,7),sources.periodStart);
 const keys=['minimumCharges','greenEnergy','electricityDuty','excessDemand','lowPF','ltSurcharge','miscCharges','currentLpsc','cgst','sgst'];
 if(keys.every(k=>values[k]!==undefined))put('other',round(keys.reduce((sum,k)=>sum+values[k],0)),'Legacy summary · duty, miscellaneous charges and other non-energy charges');
 const required=['month','import','export','opening','closing','demand','subsidy','other','amount'],missing=required.filter(k=>values[k]===undefined);
 if(['import','export','opening','closing'].every(k=>values[k]!==undefined)&&Math.abs(round(Math.max(0,values.opening+values.export-values.import))-values.closing)>.02)issues.push('Reported closing surplus does not reconcile; check utility adjustments.');
 if(['energyCharges','demand','other','amount'].every(k=>values[k]!==undefined)&&Math.abs(round(values.energyCharges+values.demand+values.other)-values.amount)>.02)issues.push('Legacy charge summary does not add up to Net Current Bill; verify before saving.');
 return {values,missing,issues,sources};
}
export function parseBillPages(pages){
 const legacy=pages.some(p=>{const text=rows(p).map(r=>r.text).join('\n');return /Meter Make\s*&\s*Number/i.test(text)&&/Net\s+Current\s+Bill/i.test(text)});
 return legacy?parseLegacyBillPages(pages):parseModernBillPages(pages);
}

// Identify an issuer from the header of a text-based electricity bill. Avoid
// scanning payment instructions or other utilities mentioned deep in a bill.
const distributorAliases=[
 ['PuVVNL',/\bpuvvnl\b|\bpurvanchal\s+vidyut\s+vitran\s+nigam\b/i],
 ['MVVNL',/\bmvvnl\b|\bmadhyanchal\s+vidyut\s+vitran\s+nigam\b/i],
 ['PVVNL',/\bpvvnl\b|\bpaschimanchal\s+vidyut\s+vitran\s+nigam\b/i],
 ['DVVNL',/\bdvvnl\b|\bdakshinanchal\s+vidyut\s+vitran\s+nigam\b/i],
 ['KESCO',/\bkesco\b|\bkanpur\s+electricity\s+supply\s+company\b/i],
 ['MSEDCL',/\bmsedcl\b|\bmahadiscom\b|\bmaharashtra\s+state\s+electricity\s+distribution\s+company\b/i],
 ['MPPKVVCL',/\bmppkvvcl\b|\bmadhya\s+pradesh\s+paschim\s+kshetra\s+vidyut\s+vitaran\b/i],
 ['MPMKVVCL',/\bmpmkvvcl\b|\bmadhya\s+pradesh\s+madhya\s+kshetra\s+vidyut\s+vitaran\b/i],
 ['BSES Rajdhani',/\bbrpl\b|\bbses\s+rajdhani\b/i],
 ['BSES Yamuna',/\bbypl\b|\bbses\s+yamuna\b/i],
 ['Tata Power DDL',/\btpddl\b|\btata\s+power\s+delhi\s+distribution\b/i],
 ['BESCOM',/\bbescom\b|\bbangalore\s+electricity\s+supply\s+company\b/i],
 ['TANGEDCO',/\btangedco\b|\btamil\s+nadu\s+generation\s+and\s+distribution\b/i],
 ['KSEB',/\bkseb\b|\bkerala\s+state\s+electricity\s+board\b/i],
 ['WBSEDCL',/\bwbsedcl\b|\bwest\s+bengal\s+state\s+electricity\s+distribution\b/i],
 ['PSPCL',/\bpspcl\b|\bpunjab\s+state\s+power\s+corporation\b/i],
 ['DHBVN',/\bdhbvn\b|\bdakshin\s+haryana\s+bijli\s+vitran\s+nigam\b/i],
 ['UHBVN',/\buhbvn\b|\buttar\s+haryana\s+bijli\s+vitran\s+nigam\b/i],
 ['JVVNL',/\bjvvnl\b|\bjaipur\s+vidyut\s+vitran\s+nigam\b/i],
 ['AVVNL',/\bavvnl\b|\bajmer\s+vidyut\s+vitran\s+nigam\b/i],
 ['JDVVNL',/\bjdvvnl\b|\bjodhpur\s+vidyut\s+vitran\s+nigam\b/i]
];
export const distributorNames=Object.freeze(distributorAliases.map(([name])=>name));
const normalizedIssuer=s=>s.replace(/[.·_-]/g,' ').replace(/\s+/g,' ').trim();
const issuerMatches=s=>distributorAliases.filter(([,pattern])=>pattern.test(normalizedIssuer(s))).map(([name])=>name);
export function detectDistributor(pages){
 const headers=pages.slice(0,2).flatMap(page=>rows(page).filter(row=>row.y<=page.height*.4).slice(0,24).map(row=>row.text));
 const explicit=headers.map(line=>line.match(/^(?:electricity\s+distributor|distribution\s+(?:utility|licensee|company)|distributor|discom)\s*[:：]\s*(.{2,120})$/i)?.[1]?.trim()).filter(Boolean);
 if(explicit.length){
  const names=[...new Set(explicit.map(value=>{
   const matches=issuerMatches(value);
   if(matches.length===1)return matches[0];
   if(matches.length>1)return null;
   return /^[\p{L}][\p{L}\s&.()'-]{1,119}$/u.test(value)&&!/^not\s+available$|^unknown$|^none$|^n\/a$/i.test(value)?value:null;
  }).filter(Boolean))];
  return names.length===1?names[0]:null;
 }
 const matches=issuerMatches(headers.join(' '));
 return matches.length===1?matches[0]:null;
}
