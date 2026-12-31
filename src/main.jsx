import React,{Suspense,lazy,useCallback,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Analytics} from '@vercel/analytics/react';
import {createClient} from '@supabase/supabase-js';
import {watchIdleSession} from './idleSession.js';
import {calculate,warnings,cycleMonths,monthNames,empty,validate,fields,parseText,num,round,householdConsumption,consumptionSummary,energyReading,defaultTariff,defaultInstallation,energyFlowScale} from './ledger.js';
import {layoutPage,parseBillPages,detectDistributor} from './billParser.js';
import DistributorPicker from './DistributorPicker.jsx';
import {distributorSelection,selectedDistributor} from './distributors.js';
import {isPuvvnl,solarSavingsSummary,monthlySolarSavings} from './solarSavings.js';
import {closeDialog,openDialog,captureDialogOrigin} from './dialogMotion.js';
import {buildAlertDetail,alertShortTitle} from './alertDetails.js';
import {useViewportMotion} from './useViewportMotion.js';
import './style.css';
import './navigation.css';
import './provisionalReadings.css';
import {provisionalMinimumErrors} from './provisionalReadings.js';
import './billAlerts.css';
import {applyMotion,cachedMotion,motionDisabled} from './motion.js';
import {DashboardSkeleton,useRecordFilter} from './Feedback.jsx';
import './feedback.css';
import './upgrades.css';
import './print.css';
import {ToastProvider,useToast} from './Toast.jsx';
import AnimatedNumber from './AnimatedNumber.jsx';
import {setCounterScope} from './numberMotion.js';
import {computeTooltipPosition} from './tooltipPosition.js';
import BackToTop from './BackToTop.jsx';
import EmptyState from './EmptyState.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import ConflictDialog from './ConflictDialog.jsx';
import SessionReplacedDialog from './SessionReplacedDialog.jsx';
import {useActiveSession} from './useActiveSession.js';
import {formatSessionErrorCopy,isCloudWritePermitted,signOutCurrentSession} from './sessionManager.js';
import ChunkErrorBoundary from './ErrorBoundary.jsx';
import {useConnectivity} from './useConnectivity.js';
import {buildRouteSearch,cycleYearForMonth,isAuthCallbackUrl,parseRoute} from './urlNav.js';
import {APP_VERSION,formatAppVersion} from './version.js';
import {missingBillMonths,momComparison} from './analytics.js';
import {detectDuplicateBill,mergePreservingOptional} from './duplicateCheck.js';
import {buildAnnualExportData} from './exportReport.js';
import {classifyError} from './errors.js';
import {readCloudLedger,reconcileLedgerWrite,saveCloudLedgerAtomic} from './cloudSync.js';

const BillComparison=lazy(()=>import('./BillComparison.jsx'));
const OfficialUpdatesFeed=lazy(()=>import('./OfficialUpdates.jsx'));
const AccountDialog=lazy(()=>import('./AccountDialog.jsx'));
const key='solar-ledger-v1';
const cloud=import.meta.env.VITE_SUPABASE_URL&&import.meta.env.VITE_SUPABASE_ANON_KEY?createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY):null;
const dateInIndia=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};const currentMonth=dateInIndia().slice(0,7);
const longDateInIndia=iso=>{if(!iso||!/^\d{4}-\d{2}-\d{2}$/.test(iso))return iso||'';return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'))};
function printView(mode='landscape'){const root=document.documentElement;const prev=root.dataset.printMode;root.dataset.printMode=mode;const restore=()=>{if(prev===undefined)delete root.dataset.printMode;else root.dataset.printMode=prev;window.removeEventListener('afterprint',restore)};window.addEventListener('afterprint',restore);window.print();setTimeout(restore,1500)}
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
const units=n=>num(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const label=m=>monthNames[Number(m.slice(5))-1]+' '+m.slice(0,4);
const marked=b=>b?label(b.month)+(b.provisional?'*':''):'';
const partialNote=b=>'* Provisional readings as of '+b.readingDate+', not a final electricity bill.';
const localDate=dateInIndia;
const draftFor=m=>({month:m,import:'',export:'',opening:'',closing:'',demand:'',subsidy:'',other:'',amount:'',generation:'',meter:'',notes:''});
function load(){try{return validate(JSON.parse(localStorage.getItem(key)))}catch{return empty()}}
function Icon({name,size=20}){const paths={sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></>,dashboard:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,file:<><path d="M6 3h9l5 5v13H6zM14 3v6h6M9 13h8m-8 4h8"/></>,compare:<><path d="M4 7h15l-4-4m5 14H5l4 4M19 7l-4 4M5 17l4-4"/></>,bell:<><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8m-8 11a2 2 0 0 0 4 0"/></>,settings:<><path d="M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-7 0v6"/></>,book:<><path d="M12 5c-4-3-7-2-10-1v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-6-2-10 1zm0 0v15"/></>,import:<path d="M19 5 5 19M5 9v10h10"/>,export:<path d="M5 19 19 5M9 5h10v10"/>,layers:<><path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/></>,bolt:<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>,calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></>,upload:<><path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/></>,plus:<path d="M12 5v14M5 12h14"/>,pin:<><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2"/></>};return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]||paths.sun}</svg>}
function CloseIcon(){return <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>}
function HeroArt(){return <svg className="hero-art" viewBox="0 0 600 250" aria-hidden="true"><defs><linearGradient id="land" x2="0" y2="1"><stop stopColor="#b7d7b8"/><stop offset="1" stopColor="#e0efdf"/></linearGradient><pattern id="panelGrid" width="24" height="14" patternUnits="userSpaceOnUse"><rect width="24" height="14" fill="#21644f"/><path d="M0 0H24V14H0Z" stroke="#92c5aa" strokeWidth=".8"/></pattern><g id="tree"><path d="M0 99V24m0 42-20-24m20 15 22-27" stroke="#527e64" strokeWidth="4"/><g fill="#79a58b"><circle cy="17" r="23"/><circle cx="-19" cy="30" r="24"/><circle cx="22" cy="28" r="25"/><circle cy="45" r="27"/></g><g fill="#a5c7a8"><circle cx="-14" cy="10" r="12"/><circle cx="18" cy="9" r="14"/><circle cx="-31" cy="35" r="10"/></g></g></defs><circle cx="406" cy="38" r="18" fill="#f3ce77"/><path d="M0 185Q110 155 220 179T440 172T600 170V250H0Z" fill="url(#land)"/><g fill="#a2c3ae" opacity=".5"><path d="M40 148v-32h18v32m9 0V95h22v53m8 0v-38h16v38m7 0V83h19v65m10 0v-47h26v47m15 0V92h20v56m10 0v-30h19v30"/><path d="M326 120V79h18v41m8 0V63h20v57m10 0V84h16v36m32 0V76h17v44m9 0V64h24v56"/></g><use href="#tree" transform="translate(90 119) scale(1.04)"/><use href="#tree" transform="translate(139 111) scale(.9)"/><use href="#tree" transform="translate(542 111) scale(1.12)"/><path d="M184 137 262 104 512 104 545 142Z" fill="#527c65"/><path d="M201 140h316v78H201z" fill="#f5f8e9" stroke="#648b71" strokeWidth="2"/><path d="M201 140 172 156v65h29z" fill="#c7dac0"/><path d="M192 131h337v14H192z" fill="#9dbfa2"/><path d="M241 151h50v46h-50zm149 0h67v46h-67z" fill="#7ea58c" stroke="#466f59" strokeWidth="3"/><path d="M266 151v46m157-46v46" stroke="#dce9d9" strokeWidth="3"/><path d="M319 147h46v71h-46z" fill="#3d7259"/><path d="M328 155h28v42h-28z" fill="#91b49c"/><path d="M304 219h76v7h-76m-8 0h92v6h-92" fill="#88aa8d"/><path d="M260 119 291 72 478 72 450 119Z" fill="#356850" stroke="#f0f5e9" strokeWidth="3"/><path d="M264 117 293 74 475 74 449 117Z" fill="url(#panelGrid)"/><path d="M311 74 284 118m54-44-27 44m54-44-27 44m54-44-27 44m54-44-27 44m54-44-27 44M281 95h181" stroke="#b8d6bf" strokeWidth="1.2"/><g fill="#85aa85"><ellipse cx="168" cy="218" rx="35" ry="13"/><ellipse cx="225" cy="219" rx="24" ry="12"/><ellipse cx="473" cy="218" rx="31" ry="12"/><ellipse cx="537" cy="220" rx="41" ry="14"/><ellipse cx="112" cy="233" rx="42" ry="8"/></g><path d="M574 63v156m-17-143h34m-24 9 14-18" stroke="#608c70" strokeWidth="2"/><path d="M557 76Q440 114 325 64" fill="none" stroke="#8fb19a" strokeWidth="1"/><path d="M150 244h450" stroke="#94b79b" strokeWidth="2"/></svg>}
function Spark({values,color}){const [ref,active]=useViewportMotion(values.length>=2);if(values.length<2)return null;const lo=Math.min(...values),hi=Math.max(...values),span=hi-lo||1;const p=values.map((v,i)=>(i*88/(values.length-1))+','+(24-(v-lo)*21/span)).join(' ');return <svg ref={ref} className={'spark'+(active?' motion-visible':'')} viewBox="0 0 90 28" aria-hidden="true"><polygon points={'0,28 '+p+' 88,28'} fill={color} opacity=".09"/><polyline points={p} stroke={color} strokeWidth="1.8" fill="none"/></svg>}
function DashboardMetric({children}){
 const [ref,active]=useViewportMotion();
 return <article ref={ref} className={'dashboard-metric'+(active?' motion-visible':'')}>{children}</article>
}
function CoverageProgress({count}){
 const [ref,active]=useViewportMotion();
 return <div ref={ref} className={'consumption-progress'+(active?' motion-visible':'')} role="progressbar" aria-label="Months with usable consumption data" aria-valuenow={count} aria-valuemin={0} aria-valuemax={12}><i style={{width:(count/12*100)+'%'}}/></div>
}
function flowValues(b){
 const imp=energyReading(b.import),exp=energyReading(b.export);
 const net=imp===null||exp===null?null:round(imp-exp);
 const format=value=>value===null?'—':units(value)+' kWh';
 return {imported:format(imp),exported:format(exp),balance:(net>0?'+':'')+format(net),net};
}
function EnergyChart({months,rows,range}){
 const [chart,visible]=useViewportMotion();
 const [tip,setTip]=useState(null); // { month, left, top, placement }
 const wrapper=React.useRef(null);
 const tipRef=React.useRef(null);
 const pointerFocusRef=React.useRef(false);
 const activeMonthRef=React.useRef(null);
 const barGroupRefs=React.useRef(new Map());

 const positionFor=React.useCallback((month)=>{
  const wrapEl=wrapper.current;
  const grpEl=barGroupRefs.current.get(month);
  if(!wrapEl||!grpEl)return;
  const wb=wrapEl.getBoundingClientRect();
  const hitEl=grpEl.querySelector('.flow-hit');
  const bars=[...grpEl.querySelectorAll('.energy-bar')];
  if(!hitEl)return;
  const hb=hitEl.getBoundingClientRect();
  const barRects=bars.map(el=>el.getBoundingClientRect()).filter(r=>r.width>0);
  const topRectY=barRects.length?Math.min(...barRects.map(r=>r.top)):hb.bottom-4;
  const barLeft=barRects.length?Math.min(...barRects.map(r=>r.left)):hb.left;
  const barRight=barRects.length?Math.max(...barRects.map(r=>r.right)):hb.right;
  const tb=tipRef.current?.getBoundingClientRect();
  const pos=computeTooltipPosition({
   anchor:{
    left:hb.left-wb.left,
    right:hb.right-wb.left,
    barLeft:barLeft-wb.left,
    barRight:barRight-wb.left,
    centerX:((barLeft+barRight)/2)-wb.left,
    top:hb.top-wb.top,
    bottom:hb.bottom-wb.top
   },
   barTop:topRectY-wb.top,
   container:{width:wb.width,height:wb.height,viewportTop:wb.top},
   tooltip:{width:tb?.width||176,height:tb?.height||96}
  });
  setTip(prev=>prev&&prev.month===month&&prev.left===pos.left&&prev.top===pos.top&&prev.placement===pos.placement?prev:{month,...pos});
 },[]);

 function reveal(b){
  activeMonthRef.current=b.month;
  // Seed initial position immediately, then refine once tooltip DOM measures cleanly.
  positionFor(b.month);
 }

 React.useLayoutEffect(()=>{
  if(tip?.month)positionFor(tip.month);
 },[tip?.month,positionFor]);

 useEffect(()=>{
  if(!tip)return;
  const hide=()=>{activeMonthRef.current=null;setTip(null)};
  const outside=e=>{if(!wrapper.current?.contains(e.target))hide()};
  const escape=e=>{if(e.key==='Escape')hide()};
  const reposition=()=>{if(activeMonthRef.current)positionFor(activeMonthRef.current)};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',escape);
  window.addEventListener('resize',reposition);
  window.addEventListener('orientationchange',reposition);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);window.removeEventListener('resize',reposition);window.removeEventListener('orientationchange',reposition)};
 },[tip,positionFor]);

 const hovered=rows.find(b=>b.month===tip?.month);
 const values=hovered&&flowValues(hovered);
 const selected=range==='Recorded months'?months.filter(m=>rows.some(b=>b.month===m)):months;
 const {step,top}=energyFlowScale(rows);
 return <div className="flow-wrap" ref={wrapper}><div ref={chart} onScroll={()=>{if(activeMonthRef.current)positionFor(activeMonthRef.current)}} className={'chart-scroll energy-motion'+(visible?' energy-visible':'')}><svg className="energy-chart" viewBox="0 0 720 194" role="group" aria-label="Monthly import and export in kilowatt hours"><text x="8" y="11" className="chart-text">kWh</text>{Array.from({length:top/step+1},(_,i)=>{const y=20+i*step/top*136;return <g key={i}><text x="8" y={y+4} className="chart-text">{top-i*step}</text><line x1="36" x2="710" y1={y} y2={y} stroke="#dfe7df" strokeDasharray={i===top/step?undefined:"2 2"}/></g>})}{selected.map((m,i)=>{const b=rows.find(x=>x.month===m),w=674/Math.max(selected.length,1),x=36+w*(i+.5),bw=Math.min(15,w*.30),a=b?Math.max(0,num(b.import))/top*136:0,c=b?Math.max(0,num(b.export))/top*136:0;const reading=b&&flowValues(b);return <g key={m} ref={el=>{if(el)barGroupRefs.current.set(m,el);else barGroupRefs.current.delete(m)}}>{b?<><rect className="energy-bar" style={{animationDelay:Math.min(i,11)*18+"ms"}} x={x-bw-2} y={156-a} width={bw} height={a} rx="3" fill="#377d60"></rect><rect className="energy-bar" style={{animationDelay:Math.min(i,11)*18+35+"ms"}} x={x+2} y={156-c} width={bw} height={c} rx="3" fill="#e3b650"></rect>
 <rect className="flow-hit" x={x-w/2+1} y={20} width={w-2} height={136} rx="4" fill="transparent" tabIndex={0} role="button"
  aria-label={marked(b)+', import '+reading.imported+', export '+reading.exported+', net usage '+reading.balance}
  onPointerDown={e=>{pointerFocusRef.current=true;e.currentTarget.setAttribute('data-pointer-focus','true')}}
  onPointerEnter={e=>{if(e.pointerType==='mouse')reveal(b)}}
  onPointerLeave={e=>{if(e.pointerType==='mouse'){activeMonthRef.current=null;setTip(null)}}}
  onFocus={e=>{if(pointerFocusRef.current){e.currentTarget.setAttribute('data-pointer-focus','true')}else{e.currentTarget.removeAttribute('data-pointer-focus')}reveal(b);pointerFocusRef.current=false}}
  onBlur={e=>{e.currentTarget.removeAttribute('data-pointer-focus');activeMonthRef.current=null;setTip(null)}}
  onClick={e=>{e.currentTarget.setAttribute('data-pointer-focus','true');reveal(b)}}
  onKeyDown={e=>{if(e.key==='Tab'){pointerFocusRef.current=false}if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.removeAttribute('data-pointer-focus');reveal(b)}if(e.key==='Escape'){activeMonthRef.current=null;setTip(null)}}}/>
 </>:<text x={x} y="148" textAnchor="middle" className="chart-text">–<title>{label(m)}: No bill recorded</title></text>}<text x={x} y="173" textAnchor="middle" className="chart-text">{monthNames[Number(m.slice(5))-1].slice(0,3)}{b?.provisional?'*':''}</text></g>})}</svg>{!rows.length&&<div className="chart-empty"><EmptyState kind="chart" title="No readings recorded yet." description="Record a bill in Monthly bills to visualize energy flow." compact/></div>}</div>
 {hovered&&<div ref={tipRef} className="flow-tip" data-placement={tip.placement} role="tooltip" style={{left:tip.left,top:tip.top}}>
  <strong>{marked(hovered)}</strong>
  <div><span className="flow-tip-label"><i className="flow-dot flow-dot-import" aria-hidden="true"/>Import</span><b>{values.imported}</b></div>
  <div><span className="flow-tip-label"><i className="flow-dot flow-dot-export" aria-hidden="true"/>Export</span><b>{values.exported}</b></div>
  <div><span className="flow-tip-label">Net usage</span><b style={{color:values.net>0?'#ad3838':values.net<0?'#155b43':'inherit'}}>{values.balance}</b></div>
 </div>}</div>}

function Dropdown({options,value,defaultValue,onChange,name,label,icon,className=''}) {
 const [local,setLocal]=useState(defaultValue),[open,setOpen]=useState(false),[active,setActive]=useState(0);
 const selected=value===undefined?local:value;
 const index=Math.max(0,options.findIndex(o=>String(o.value)===String(selected)));
 const root=React.useRef(null),trigger=React.useRef(null),list=React.useRef(null);
 const id=React.useId();
 function close(focus=false){setOpen(false);if(focus)trigger.current?.focus()}
 function show(at=index){setActive(at);setOpen(true)}
 function choose(i){const item=options[i];if(!item)return;if(value===undefined)setLocal(item.value);onChange?.(item.value);close(true)}
 useEffect(()=>{if(!open)return;list.current?.focus();const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)},[open]);
 useEffect(()=>{if(open)list.current?.querySelector('[data-active="true"]')?.scrollIntoView({block:'nearest'})},[open,active]);
 function keys(e){switch(e.key){case 'ArrowDown':e.preventDefault();setActive(i=>(i+1)%options.length);break;case 'ArrowUp':e.preventDefault();setActive(i=>(i+options.length-1)%options.length);break;case 'Home':e.preventDefault();setActive(0);break;case 'End':e.preventDefault();setActive(options.length-1);break;case 'Enter':case ' ':e.preventDefault();choose(active);break;case 'Escape':e.preventDefault();close(true);break;case 'Tab':setOpen(false);break;default:if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const n=options.findIndex((o,i)=>i>active&&o.label.toLowerCase().startsWith(e.key.toLowerCase()));const match=n<0?options.findIndex(o=>o.label.toLowerCase().startsWith(e.key.toLowerCase())):n;if(match>=0)setActive(match)}}}
 return <div ref={root} className={'dropdown '+className} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>{name&&<input type="hidden" name={name} value={selected??''}/>}<button ref={trigger} type="button" className={'dropdown-trigger'+(open?' is-open':'')} aria-label={label+': '+(options[index]?.label||'')} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>open?close():show()} onKeyDown={e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();show(e.key==='Home'?0:e.key==='End'?options.length-1:index)}else if(e.key==='Escape')close(true)}}>{icon&&<Icon name={icon} size={16}/>}<span className="dropdown-value">{options[index]?.label}</span><svg className="dropdown-chevron" width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></button>{open&&<div className="dropdown-menu" id={id} ref={list} role="listbox" aria-label={label} tabIndex={-1} aria-activedescendant={id+'-'+active} onKeyDown={keys}>{options.map((o,i)=><div key={String(o.value)} id={id+'-'+i} role="option" aria-selected={i===index} data-active={i===active} className={'dropdown-option'+(i===index?' is-selected':'')} onPointerMove={()=>setActive(i)} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(i)}><span>{o.label}</span>{i===index&&<svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}</div>)}</div>}</div>
}

function authMessage(error){if(error?.status===429||/rate limit/i.test(error?.message||''))return 'Email or authentication rate limit reached. Try again later. Routine password sign-in does not send an email.';if(/email address not authorized|not allowed|not authorized.*email/i.test(error?.message||''))return 'Email delivery is restricted by the project’s email provider. Contact the site administrator.';return error?.message||'Authentication failed. Please try again.'}
function GoogleMark(){return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.5-.1-3-.4-4.4H24v8.3h11a9.5 9.5 0 0 1-4.1 6.2v5.2h6.7c3.9-3.6 6-8.9 6-15.3Z"/><path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.9l-6.7-5.2a12.3 12.3 0 0 1-18.3-6.4H5.7v5.4A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7v-5.4H5.7a20 20 0 0 0 0 17.8Z"/><path fill="#EA4335" d="M24 12c3 0 5.5 1 7.6 3l5.7-5.7A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.7 15.1l6.9 5.4A12 12 0 0 1 24 12Z"/></svg>}
function AuthScreen({recovery=false,onComplete,onSignOut,session=null,idle=false,sessionExpired=false}){
 const [mode,setMode]=useState(recovery?'reset':'login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState(''),[show,setShow]=useState(false),[pending,setPending]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),[googlePending,setGooglePending]=useState(false);
 const change=m=>{setMode(m);setPassword('');setConfirmPassword('');setMessage('');setFailed(false);setShow(false)};
 async function googleLogin(){
  if(pending)return;setPending(true);setGooglePending(true);setFailed(false);setMessage('');
  try{
   // Check the public provider settings before leaving the application.
   let settings=null;
   try{const response=await fetch(import.meta.env.VITE_SUPABASE_URL.replace(/\/$/,'')+'/auth/v1/settings',{headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY},signal:AbortSignal.timeout(5000)});if(response.ok)settings=await response.json()}catch{}
   if(settings?.external?.google===false){setFailed(true);setMessage('Google sign-in is not enabled yet. Please use email and password until the administrator configures Google OAuth.');setPending(false);setGooglePending(false);return}
   const {error}=await cloud.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}});
   if(error)throw error;
  }catch(error){setFailed(true);setMessage(authMessage(error));setPending(false);setGooglePending(false)}
 }
 const newPassword=mode==='signup'||mode==='reset';
 const needsPassword=mode==='login'||newPassword;
 async function submit(e){e.preventDefault();if(pending)return;setMessage('');setFailed(false);
  if(newPassword&&(password.length<8||new TextEncoder().encode(password).length>72)){setFailed(true);setMessage('Use at least 8 characters and at most 72 UTF-8 bytes.');return}
  if(newPassword&&password!==confirmPassword){setFailed(true);setMessage('Passwords do not match.');return}
  setPending(true);try{
   const address=email.trim();const redirectTo=location.origin+location.pathname;
   if(mode==='login'){const {error}=await cloud.auth.signInWithPassword({email:address,password});if(error)throw error;}
   else if(mode==='signup'){const {data,error}=await cloud.auth.signUp({email:address,password,options:{emailRedirectTo:redirectTo}});if(error)throw error;if(!data.session)setMessage('If registration is available, check your inbox for a verification link before signing in.');}
   else if(mode==='forgot'){const {error}=await cloud.auth.resetPasswordForEmail(address,{redirectTo:redirectTo+'?auth=recovery'});if(error)throw error;setMessage('If this account exists, check your email for password reset instructions.');}
   else if(mode==='magic'){const {error}=await cloud.auth.signInWithOtp({email:address,options:{shouldCreateUser:false,emailRedirectTo:redirectTo}});if(error)throw error;setMessage('If this account exists, check your inbox for a sign-in link.');}
   else if(mode==='reset'){if(!session)throw Error('Open a valid password recovery link first.');const {error}=await cloud.auth.updateUser({password});if(error)throw error;onComplete?.();}
  }catch(error){setFailed(true);setMessage(authMessage(error))}finally{setPending(false)}
 }
 const titles={login:'Welcome back',signup:'Create your account',forgot:'Reset your password',magic:'Sign in with an email link',reset:'Choose a new password'};
 const subtitles={login:sessionExpired?'Your session has expired. Please sign in again to continue.':idle?'You were signed out after 15 minutes of inactivity. Sign in again to continue.':'Sign in to manage your own electricity bills.',signup:'Your own private workspace, on every device.',forgot:'We’ll send you a secure password reset link.',magic:'For existing accounts that used email links.',reset:'Choose a strong password to protect your ledger.'};
 return <main className="auth-layout"><section className="auth-card"><div className="brand-row"><div className="brand-icon"><img src="/meter-logo.svg" alt="" aria-hidden="true"/></div><div><div className="brand">Electricity Bill Tracker</div></div></div><div className="auth-heading"><div className="eyebrow">YOUR PRIVATE ENERGY WORKSPACE</div><h1>{titles[mode]}</h1><p>{subtitles[mode]}</p></div>{!recovery&&<div className="auth-tabs"><button type="button" className={mode==='login'?'selected':''} onClick={()=>change('login')} disabled={pending}>Sign in</button><button type="button" className={mode==='signup'?'selected':''} onClick={()=>change('signup')} disabled={pending}>Create account</button></div>}{!recovery&&(mode==='login'||mode==='signup')&&<><button type="button" className="google-auth-button full" disabled={pending} onClick={googleLogin}><GoogleMark/>{googlePending?'Connecting to Google…':'Continue with Google'}</button><div className="auth-divider"><span>or continue with email</span></div></>}<form onSubmit={submit}>{mode!=='reset'&&<label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" disabled={pending}/></label>}{needsPassword&&<><label>{newPassword?'New password':'Password'}<div className="password-wrap"><input type={show?'text':'password'} autoComplete={newPassword?'new-password':'current-password'} required minLength={newPassword?8:undefined} value={password} onChange={e=>setPassword(e.target.value)} disabled={pending}/><button type="button" className="password-toggle" onClick={()=>setShow(v=>!v)} aria-label={show?'Hide password':'Show password'}>{show?'Hide':'Show'}</button></div></label>{newPassword&&<><label>Confirm password<input type={show?'text':'password'} autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} disabled={pending}/></label><p className="muted password-hint">At least 8 characters. Use a unique password.</p></>}</>}{mode==='login'&&<button className="auth-link forgot-link" type="button" onClick={()=>change('forgot')} disabled={pending}>Forgot password?</button>}<button className="full auth-submit" disabled={pending} aria-busy={pending&&!googlePending}>{pending&&!googlePending&&mode==='login'?<span role="status" className="login-pending"><i aria-hidden="true"/>Signing in…</span>:pending?'Please wait…':{login:'Sign in',signup:'Create account',forgot:'Send reset link',magic:'Send sign-in link',reset:'Save new password'}[mode]}</button></form>{message&&<p className={'auth-message '+(failed?'auth-error':'auth-success')} role={failed?'alert':'status'}>{message}</p>}{!recovery&&<div className="auth-footer">{mode==='login'?<button type="button" className="auth-link" onClick={()=>change('magic')} disabled={pending}>Previously used a sign-in link? Sign in with email</button>:<button type="button" className="auth-link" onClick={()=>change('login')} disabled={pending}>Back to sign in</button>}</div>}{recovery&&<div className="auth-footer"><button type="button" className="auth-link" disabled={pending} onClick={async()=>{await (onSignOut?onSignOut():signOutCurrentSession({client:cloud}));onComplete?.()}}>Cancel and sign out</button></div>}<p className="auth-private">Your bills are stored privately under your own account.</p></section></main>
}
function displayName(user){for(const candidate of [user?.user_metadata?.display_name,user?.user_metadata?.full_name,user?.user_metadata?.name]){if(typeof candidate==='string'&&candidate.trim())return candidate.trim().slice(0,80)}return ''}
function initials(name){return name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]||'').join('').toUpperCase()||'EBT'}
function TariffPreferences({customRates,busy,onSave,hasDefault,onDirtyChange}){
 const [customTariff,setCustomTariff]=useState(!!customRates),[tariff,setTariff]=useState(()=>({...defaultTariff,...customRates}));
 const initial=React.useMemo(()=>JSON.stringify({custom:!!customRates,rates:{...defaultTariff,...customRates}}),[customRates]);
 const current=JSON.stringify({custom:customTariff,rates:Object.fromEntries(Object.keys(defaultTariff).map(k=>[k,Number(tariff[k])]))});
 const isDirty=current!==initial;
 useEffect(()=>{onDirtyChange?.(isDirty);return()=>onDirtyChange?.(false)},[isDirty,onDirtyChange]);
 useEffect(()=>{if(!isDirty)return;const onUnload=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',onUnload);return()=>window.removeEventListener('beforeunload',onUnload)},[isDirty]);
 async function resetTariff(){if(await onSave(null)){setTariff({...defaultTariff});setCustomTariff(false);onDirtyChange?.(false)}}
 async function saveTariff(e){
  e.preventDefault();
  if(!customTariff)return resetTariff();
  if(await onSave(Object.fromEntries(Object.keys(defaultTariff).map(k=>[k,Number(tariff[k])]))))onDirtyChange?.(false);
 }
 return <section className="panel tariff-card"><h2>Tariff rate override</h2>
  <p className="muted">Custom rates apply to solar savings estimates, not saved bills. Fixed charges are reference-only.{!hasDefault&&' This distributor requires custom rates to show savings.'}</p>
  <form className="account-section" onSubmit={saveTariff}>
   <label className="tariff-override-toggle"><input type="checkbox" checked={customTariff} onChange={e=>setCustomTariff(e.target.checked)} disabled={busy}/> Use custom tariff rates</label>
   {customTariff&&<div className="account-tariff-fields">{[['slab1','0–150 units (₹/kWh)'],['slab2','151–300 units (₹/kWh)'],['slab3','Above 300 units (₹/kWh)'],['fixed','Fixed charge (₹/kW/month)']].map(([k,title])=><label key={k}>{title}<input type="number" min="0" step="any" required value={tariff[k]} onChange={e=>setTariff({...tariff,[k]:e.target.value})} disabled={busy}/></label>)}</div>}
   <div className="account-tariff-actions"><button disabled={busy} aria-busy={busy||undefined}>{busy?<><span className="btn-spinner" aria-hidden="true"/>Saving…</>:'Save tariff rates'}</button><button type="button" className="outline" disabled={busy} onClick={resetTariff}>{hasDefault?'Reset to default':'Remove custom rates'}</button></div>
  </form>
 </section>
}
function App(){
 const [session,setSession]=useState(null),[initialized,setInitialized]=useState(!cloud),[recovery,setRecovery]=useState(()=>new URLSearchParams(location.search).get('auth')==='recovery'||new URLSearchParams(location.hash.slice(1)).get('type')==='recovery');
 const [idle,setIdle]=useState(false),[sessionWarning,setSessionWarning]=useState(false),[sessionReplaced,setSessionReplaced]=useState(false),[sessionExpired,setSessionExpired]=useState(false);
 const watcherRef=useRef(null);
 const handleSessionReplaced=useCallback(()=>{
  setSessionReplaced(true);
  setSessionExpired(false);
  setSessionWarning(false);
  setIdle(false);
  setRecovery(false);
  setSession(null);
 },[]);
 const {sessionStatus,sessionId,retryRegistration,verifyBeforeSave,triggerReplacedCheck}=useActiveSession({
  cloud,
  session,
  recoveryActive:recovery,
  onReplaced:handleSessionReplaced
 });
 const safeSignOut=useCallback(()=>signOutCurrentSession({client:cloud,expectedSessionId:sessionId}),[sessionId]);
 useEffect(()=>{
  if(sessionStatus==='expired'&&cloud&&session&&!recovery&&!sessionReplaced){
   setSessionExpired(true);
   setSessionWarning(false);
   setSession(null);
   signOutCurrentSession({client:cloud,expectedSessionId:sessionId});
  }
 },[sessionStatus,session,sessionId,recovery,sessionReplaced]);
 useEffect(()=>{
  if(!cloud)return;
  const stop=watchIdleSession(cloud.auth,(event,s,expired)=>{
   if(event==='PASSWORD_RECOVERY')setRecovery(true);
   if(event==='SIGNED_IN'&&s){setSessionExpired(false)}
   if(event==='SIGNED_OUT'){setRecovery(false);setSessionWarning(false)}
   setIdle(expired);setSession(s);setInitialized(true);
  },window,{
   onWarning:(active)=>setSessionWarning(active)
  });
  watcherRef.current=stop;
  return()=>{stop();watcherRef.current=null};
 },[]);
 const continueSession=useCallback(()=>{watcherRef.current?.continueSession?.();setSessionWarning(false)},[]);
 function finishRecovery(){setRecovery(false);history.replaceState(null,'',location.pathname+'?tab=dashboard')}
 const sessionReady=sessionStatus==='active';
 const sessionPending=sessionStatus==='idle'||sessionStatus==='checking'||sessionStatus==='registering';
 const errCopy=formatSessionErrorCopy(sessionStatus);
 return <ToastProvider>{!cloud?<Ledger session={null}/>:!initialized?<DashboardSkeleton status="Checking session…"/>:recovery&&session&&!sessionReplaced?<AuthScreen key={'recovery-'+session.user.id} recovery session={session} onComplete={finishRecovery} onSignOut={safeSignOut}/>:!session||sessionReplaced?<AuthScreen key="signed-out" idle={idle} sessionExpired={sessionExpired}/>:sessionPending?<DashboardSkeleton status="Checking your session…" signOut={safeSignOut}/>:!sessionReady?<main className="login"><section className="panel"><div className="brand">Electricity Bill Tracker</div><h1>{errCopy.title}</h1><p role="alert">{errCopy.message}</p>{errCopy.canRetry&&<button onClick={()=>retryRegistration()}>Retry</button>} <button className="outline" onClick={safeSignOut}>Sign out</button></section></main>:<Ledger key={session.user.id+':'+(sessionId||'')} session={session} sessionWarning={sessionWarning} onContinueSession={continueSession} onSignOut={safeSignOut} verifyBeforeSave={verifyBeforeSave} onAuthErrorCheck={triggerReplacedCheck}/>}{sessionReplaced&&<SessionReplacedDialog onAcknowledge={()=>setSessionReplaced(false)}/>}</ToastProvider>;
}

// Browser-only extraction. Used for both onboarding and bill import; never stores the PDF.
async function readBillPdfPages(file,maxPages=Infinity){
 let doc;
 try{
  const lib=await import('pdfjs-dist');
  const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  lib.GlobalWorkerOptions.workerSrc=worker.default;
  doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  const pages=[];
  for(let i=1;i<=Math.min(doc.numPages,maxPages);i++){
   const p=await doc.getPage(i),c=await p.getTextContent(),v=p.getViewport({scale:1,rotation:0});
   pages.push(layoutPage(c,v.width,v.height));
  }
  const hasText=pages.some(p=>p.items.length>0);
  if(!hasText){
   const err=new Error('This appears to be a scanned or image-only PDF with no selectable text. Please enter the bill details manually.');
   err.code='SCANNED_PDF';
   throw err;
  }
  return pages;
 }catch(err){
  if(err?.code==='SCANNED_PDF')throw err;
  if(err?.name==='PasswordException'||/password/i.test(err?.message||'')){
   const e=new Error('This PDF is password-protected. Remove the password or enter the bill details manually.');
   e.code='PASSWORD_PDF';
   throw e;
  }
  if(err?.name==='InvalidPDFException'||/invalid pdf|corrupt/i.test(err?.message||'')){
   const e=new Error('This file is not a valid or readable PDF. Please try another file or enter the bill manually.');
   e.code='INVALID_PDF';
   throw e;
  }
  throw err;
 }finally{if(doc)await doc.destroy().catch(()=>{})}
}
function SetupScreen({onSave,onSignOut,busy,status}){
 const [start,setStart]=useState(''),[distributor,setDistributor]=useState(()=>distributorSelection(''));
 const distributorValue=selectedDistributor(distributor);
 const [method,setMethod]=useState('manual'),[detecting,setDetecting]=useState(false),[detectionMessage,setDetectionMessage]=useState(''),[confirmed,setConfirmed]=useState(false);
 const pending=busy||detecting;
 async function detectFromBill(e){
  const file=e.target.files?.[0];if(!file||pending)return;
  setDetecting(true);setDetectionMessage('');setConfirmed(false);setDistributor(distributorSelection(''));
  try{
   if(file.size>20*1024*1024)throw Error('Choose a PDF up to 20 MB.');
   const found=detectDistributor(await readBillPdfPages(file,2));
   if(found){setDistributor(distributorSelection(found));setDetectionMessage('Distributor detected. Confirm or correct the name below.')}
   else setDetectionMessage('Could not confidently identify a distributor. Please enter the name manually.')
  }catch(err){setDetectionMessage('Could not read this PDF. Enter the distributor manually or try another bill.')}
  finally{setDetecting(false);e.target.value=''}
 }
 function changeMethod(value){setMethod(value);setDetectionMessage('');setConfirmed(false)}
 const end=start?monthNames[(Number(start)+10)%12]:'';
 async function submit(e){e.preventDefault();if(pending||!start||!distributorValue||(method==='pdf'&&!confirmed))return;await onSave({start:Number(start),distributor:distributorValue})}
 return <main className="auth-layout"><section className="auth-card setup-card"><div className="brand-row"><div className="brand-icon"><img src="/meter-logo.svg" alt="" aria-hidden="true"/></div><div><div className="brand">Electricity Bill Tracker</div><div className="brand-sub">Your energy workspace</div></div></div><div className="auth-heading"><div className="eyebrow">ONE-TIME WORKSPACE SETUP</div><h1>Make it yours</h1><p>Tell us about your electricity connection before opening your dashboard.</p></div><form onSubmit={submit}><div className="setup-field"><div className="setup-field-title"><span className="icon-box green"><Icon name="calendar"/></span><div><b>Annual billing cycle</b><small>Which month does your annual cycle start?</small></div></div><Dropdown label="Annual cycle starts" icon="calendar" value={start} onChange={setStart} options={[{value:'',label:'Select starting month'},...monthNames.map((m,i)=>({value:i+1,label:m}))]}/>{start&&<p className="setup-preview"><Icon name="calendar" size={16}/>{monthNames[Number(start)-1]} – {end}{Number(start)>1?' of the following year':' of the same year'}</p>}</div><div className="setup-field"><div className="setup-field-title"><span className="icon-box gold"><Icon name="bolt"/></span><div><b>Electricity distributor</b><small>Enter the utility or DISCOM named on your bill.</small></div></div><div className="setup-distributor-method" role="group" aria-label="Choose distributor entry method"><button type="button" className={method==='manual'?'':'outline'} aria-pressed={method==='manual'} disabled={pending} onClick={()=>changeMethod('manual')}>Enter manually</button><button type="button" className={method==='pdf'?'':'outline'} aria-pressed={method==='pdf'} disabled={pending} onClick={()=>changeMethod('pdf')}>Detect from bill</button></div>{method==='pdf'&&<><label className="upload">Electricity bill PDF<input type="file" accept=".pdf,application/pdf" disabled={pending} onChange={detectFromBill}/></label><p className="muted setup-detection-note">Only the distributor name is extracted for setup. Your PDF and bill readings are not saved.</p>{detecting&&<p className="muted" role="status">Reading bill…</p>}{detectionMessage&&<p className="setup-preview" role="status">{detectionMessage}</p>}</>}<DistributorPicker label="Distributor name" selection={distributor} onChange={value=>{setDistributor(value);setConfirmed(false)}} disabled={pending}/>{method==='pdf'&&<label className="setup-confirm-distributor"><input type="checkbox" checked={confirmed} disabled={pending||!distributorValue} onChange={e=>setConfirmed(e.target.checked)}/> I confirm this is my electricity distributor.</label>}</div><button className="full auth-submit" disabled={pending||!start||!distributorValue||(method==='pdf'&&!confirmed)}>{busy?'Saving workspace…':'Continue to dashboard →'}</button></form>{status&&<p className="auth-message auth-error" role="alert">{status}</p>}<p className="auth-private">Your preferences are saved to your account. You can change your distributor in Account settings or Preferences.</p><div className="auth-footer"><button type="button" className="auth-link" disabled={busy} onClick={()=>(onSignOut?onSignOut():signOutCurrentSession({client:cloud}))}>Sign out</button></div></section></main>
}

function BillSummaryDialog({bill,onClose,origin}){
 const dialog=React.useRef(null),titleId=React.useId();
 React.useLayoutEffect(()=>{const el=dialog.current;if(el&&!el.open)openDialog(el,origin);return()=>{if(el?.open)el.close()}},[]);
 const close=()=>closeDialog(dialog.current,origin);
 const handleClose=()=>{if(origin?.element?.isConnected)origin.element.focus({preventScroll:true});onClose()};
 const present=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v));
 const cash=v=>present(v)?money(Number(v)):'—';
 const kwh=v=>v===null?'—':units(v)+' kWh';
 const reading=v=>energyReading(v)===null?'—':units(v);
 const imp=energyReading(bill.import),exp=energyReading(bill.export);
 const net=imp===null||exp===null?null:round(imp-exp);
 const energy=[['Grid import',kwh(imp)],['Grid export',kwh(exp)],['Net usage',net===null?'—':(net>0?'+':'')+kwh(net)],['Solar generation',kwh(energyReading(bill.generation))],['Household consumption',kwh(householdConsumption(bill))],['Opening surplus',kwh(energyReading(bill.opening))],['Closing surplus',kwh(energyReading(bill.closing))]];
 const charges=[['Demand charges',cash(bill.demand)],['Subsidy',cash(bill.subsidy)],['Other charges / credits',cash(bill.other)],...[
 ['Energy charges',bill.energyCharges],['Electricity duty',bill.electricityDuty],['FPPA adjustment',bill.fppa],['Miscellaneous charges',bill.miscCharges],['Progressive subsidy',bill.progressiveSubsidy],['Previous dues',bill.arrears],['Total payable',bill.payable]
 ].filter(([,v])=>present(v)).map(([name,v])=>[name,cash(v)])];
 const meters=[['Opening import reading',bill.importPrevious],['Current import reading',bill.importCurrent],['Opening export reading',bill.exportPrevious],['Current export reading',bill.exportCurrent],['Import multiplier',bill.importMultiplier],['Export multiplier',bill.exportMultiplier]].filter(([,v])=>energyReading(v)!==null).map(([name,v])=>[name,reading(v)]);
 if(bill.meter)meters.unshift(['Meter type',bill.meter]);
 if(bill.connectionType)meters.unshift(['Connection type',bill.connectionType]);
 const section=(name,items)=><section className="bill-summary-section"><h3>{name}</h3><dl>{items.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></section>;
 return <dialog ref={dialog} className="account-dialog savings-dialog bill-summary-dialog" aria-labelledby={titleId} onClose={handleClose} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
 <div className="savings-dialog-content"><header className="savings-dialog-head"><div><h2 id={titleId}>{marked(bill)} bill details</h2><p className="muted">{bill.periodStart&&bill.periodEnd?bill.periodStart+' – '+bill.periodEnd:bill.provisional?'Provisional readings':'Monthly bill'} · Read-only summary</p></div><button type="button" className="account-close" aria-label="Close bill details" autoFocus onClick={close}><CloseIcon/></button></header>
 {!bill.provisional&&<div className="savings-dialog-total"><div><span>Recorded bill amount</span><strong>{cash(bill.amount)}</strong></div></div>}
 {section('Energy and surplus',energy)}{!bill.provisional&&section('Bill charges',charges)}{meters.length>0&&section('Meter details',meters)}
 {bill.notes&&<section className="bill-summary-section"><h3>Notes</h3><p>{bill.notes}</p></section>}
 <footer className="savings-dialog-footer"><span className="muted">{bill.provisional?partialNote(bill):'— indicates unavailable data.'}</span><div style={{display:'flex',gap:8,alignItems:'center'}}><button type="button" className="outline print-btn" onClick={()=>printView('portrait')}><Icon name="file" size={15}/>Print</button><button type="button" className="outline" onClick={close}>Close</button></div></footer></div></dialog>
}

function ProvisionalDialog({month,prior,existing,busy,onSave,onClose,origin}){
 const ref=React.useRef(null);
 const [saving,setSaving]=useState(false);
 const errorRef=React.useRef(null);
 const [confirmDiscard,setConfirmDiscard]=useState(false);
 const [saveFailed,setSaveFailed]=useState(false);
 const initial=React.useMemo(()=>({readingDate:localDate().slice(0,7)===month?localDate():existing?.readingDate||localDate(),importPrevious:existing?.importPrevious??prior?.importCurrent??'',exportPrevious:existing?.exportPrevious??prior?.exportCurrent??'',importCurrent:existing?.importCurrent??'',exportCurrent:existing?.exportCurrent??'',generation:existing?.generation??'',opening:existing?.opening??prior?.closing??'',importMultiplier:existing?.importMultiplier??(Number(prior?.importCurrent)>Number(prior?.importPrevious)?round(num(prior.import)/(num(prior.importCurrent)-num(prior.importPrevious))):1),exportMultiplier:existing?.exportMultiplier??(Number(prior?.exportCurrent)>Number(prior?.exportPrevious)?round(num(prior.export)/(num(prior.exportCurrent)-num(prior.exportPrevious))):1)}),[month,prior,existing]);
 const [form,setForm]=useState(initial);
 const [error,setError]=useState('');
 const isDirty=JSON.stringify(form)!==JSON.stringify(initial);
 useEffect(()=>{if(!isDirty)return;const onUnload=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',onUnload);return()=>window.removeEventListener('beforeunload',onUnload)},[isDirty]);
 React.useLayoutEffect(()=>{const el=ref.current;if(el&&!el.open)openDialog(el,origin);return()=>{if(el?.open)el.close()}},[]);
 const keys=[['importPrevious','Opening import meter reading'],['exportPrevious','Opening export meter reading'],['importCurrent','Current import meter reading'],['exportCurrent','Current export meter reading'],['generation','Solar generation to date (kWh)'],['opening','Opening surplus (kWh)'],['importMultiplier','Import meter multiplier'],['exportMultiplier','Export meter multiplier']];
 const imp=round((num(form.importCurrent)-num(form.importPrevious))*num(form.importMultiplier)),exp=round((num(form.exportCurrent)-num(form.exportPrevious))*num(form.exportMultiplier));
 const minima=provisionalMinimumErrors(form,existing);
 useEffect(()=>{if(error)errorRef.current?.focus()},[error]);
 function change(e){setError('');setSaveFailed(false);setForm({...form,[e.target.name]:e.target.value})}
 function requestClose(){if(busy||saving)return;if(isDirty){setConfirmDiscard(true);return}closeDialog(ref.current,origin)}
 async function attemptSave(){
  setError('');setSaveFailed(false);
  const first=Object.keys(minima)[0];
  if(first){ref.current?.querySelector(`[name="${first}"]`)?.focus();return}
  if(keys.some(([k])=>energyReading(form[k])===null)||num(form.importMultiplier)<=0||num(form.exportMultiplier)<=0||imp<0||exp<0||householdConsumption({import:imp,export:exp,generation:form.generation})===null){setError('Check readings, positive multipliers and generation; export cannot exceed generation.');return}
  if(form.readingDate.slice(0,7)!==month||form.readingDate>localDate()||(prior?.periodEnd&&form.readingDate<=prior.periodEnd)){setError('Choose a reading date in this month, after the previous bill period and not in the future.');return}
  if(existing&&form.readingDate<existing.readingDate){setError('Choose a reading date on or after '+existing.readingDate+'.');return}
  const values=Object.fromEntries(keys.map(([k])=>[k,Number(form[k])]));
  const record={...draftFor(month),...values,import:imp,export:exp,provisional:true,readingDate:form.readingDate,periodStart:prior?.periodEnd||month+'-01',periodEnd:form.readingDate,meter:prior?.meter||''};
  setSaving(true);
  let saved=false;
  try{saved=await onSave(record)}
  catch{saved=false}
  finally{setSaving(false)}
  if(saved){setSaveFailed(false);await closeDialog(ref.current,origin)}
  else{setSaveFailed(true);setError('Unable to save your changes. Please check your connection and try again.')}
 }
 async function submit(e){e.preventDefault();if(busy||saving)return;await attemptSave()}
 return <><dialog ref={ref} className="account-dialog savings-dialog provisional-dialog" onClose={onClose} onCancel={e=>{e.preventDefault();requestClose()}} onClick={e=>{if(e.target===e.currentTarget)requestClose()}} aria-label="Update current month readings">
  <div className="savings-dialog-content" inert={saving} aria-busy={saving}>
   <header className="savings-dialog-head"><div><h2>{label(month)}* readings</h2><p className="muted">Enter cumulative meter readings and solar generation for the same period. Opening readings and meter multipliers are carried over when available.</p></div><button type="button" className="account-close" disabled={busy||saving} onClick={requestClose} aria-label="Close"><CloseIcon/></button></header>
   <form onSubmit={submit}>
    <label>Reading date<input name="readingDate" type="date" required min={month+'-01'} max={localDate()} value={form.readingDate} onChange={change}/></label>
    <div className="grid provisional-reading-grid">{keys.filter(([k])=>k!=='importMultiplier'&&k!=='exportMultiplier').map(([k,t])=>{
     const minimum=minima[k],errorId=minimum===undefined?undefined:'provisional-error-'+k;
     return <label key={k}>{t}<input name={k} required type="number" min="0" step="any" value={form[k]} onChange={change} aria-invalid={!!errorId} aria-describedby={errorId}/>
      {errorId&&<span id={errorId} className="reading-error" role="alert">Enter at least {minimum.toLocaleString('en-IN',{maximumSignificantDigits:17})}{k==='generation'?' kWh':''}.</span>}
     </label>
    })}</div>
    {error&&!saveFailed&&<p ref={errorRef} tabIndex={-1} className="warning" role="alert">{error}</p>}
    {saveFailed&&<div ref={errorRef} tabIndex={-1} className="retry-banner" role="alert"><span>{error}</span><div className="retry-banner-actions"><button type="button" disabled={busy||saving} onClick={attemptSave}>Retry</button><button type="button" className="outline" disabled={busy||saving} onClick={()=>{setSaveFailed(false);setError('')}}>Cancel</button></div></div>}
    <button disabled={busy||saving} aria-busy={saving||undefined}>{saving?<><span className="btn-spinner" aria-hidden="true"/>Saving…</>:'Save provisional readings'}</button>
   </form>
  </div>
  {saving&&<div className="provisional-saving" role="status">Saving readings…</div>}
 </dialog>
 {confirmDiscard&&<ConfirmDialog title="Discard changes?" message="You have unsaved changes. Leaving now will discard them." confirmLabel="Discard changes" cancelLabel="Keep editing" confirmTone="danger" onCancel={()=>setConfirmDiscard(false)} onConfirm={()=>{setConfirmDiscard(false);closeDialog(ref.current,origin)}}/>}</>;
}
function ConsumptionBreakdown({months,rows,consumption,cycleLabel,onView}){
 const dialog=React.useRef(null),trigger=React.useRef(null),originRef=React.useRef(null);
 const titleId=React.useId();
 const entries=new Map(rows.map(b=>[b.month,b]));
 const format=v=>energyReading(v)===null?'—':units(v);
 function open(e){const origin=captureDialogOrigin(trigger.current,e);originRef.current=origin;openDialog(dialog.current,origin)}
 function close(){closeDialog(dialog.current,originRef.current)}
 async function openMonth(b){await closeDialog(dialog.current,originRef.current);onView(b)}
 return <div className="solar-summary-footer"><button ref={trigger} type="button" className="solar-summary-action" aria-haspopup="dialog" onClick={open}><Icon name="calendar" size={15}/>View monthly consumption</button><dialog ref={dialog} className="account-dialog savings-dialog" aria-labelledby={titleId} onClose={()=>trigger.current?.focus({preventScroll:true})} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><div className="savings-dialog-content"><header className="savings-dialog-head"><div><h2 id={titleId}>Monthly electricity consumption</h2><p className="muted">{cycleLabel} · All readings in kWh</p></div><button type="button" className="account-close" aria-label="Close monthly consumption" autoFocus onClick={close}><CloseIcon/></button></header><div className="savings-dialog-total"><div><span>Total household consumption</span><strong>{consumption.total===null?'—':units(consumption.total)+' kWh'+(rows.some(b=>b.provisional)?'*':'')}</strong></div><span className="muted">{consumption.count}/12 months covered</span></div><div className="savings-dialog-table scroll" tabIndex={0} role="region" aria-label="Monthly electricity consumption table"><table><thead><tr><th scope="col">Month</th><th scope="col">Import</th><th scope="col">Export</th><th scope="col">Solar generation</th><th scope="col" title="Grid import minus grid export">Net usage</th><th scope="col">Consumption</th></tr></thead><tbody>{months.map(month=>{const b=entries.get(month),total=b?householdConsumption(b):null;const imp=energyReading(b?.import),exp=energyReading(b?.export),net=imp===null||exp===null?null:round(imp-exp);return <tr key={month} className={total===null?'savings-missing':''}><th scope="row">{b?<button type="button" className="consumption-month-link" aria-label={'View '+marked(b)+' monthly dashboard'} onClick={()=>openMonth(b)}>{monthNames[Number(month.slice(5))-1]}{b.provisional?'*':''}</button>:monthNames[Number(month.slice(5))-1]}{total===null&&<small className="savings-estimate">{b?'Incomplete data':'No bill'}</small>}</th><td>{format(b?.import)}</td><td>{format(b?.export)}</td><td>{format(b?.generation)}</td><td className={"consumption-net "+(net===null||net===0?"neutral":net>0?"positive":"negative")}>{net===null?"—":(net>0?"+":"")+units(net)}</td><td>{total===null?'—':<b>{units(total)}</b>}</td></tr>})}</tbody></table></div><footer className="savings-dialog-footer"><span className="muted">Missing or unusable readings are excluded from the total.{rows.filter(b=>b.provisional).map(b=><React.Fragment key={b.month}><br/>{partialNote(b)}</React.Fragment>)}</span><button type="button" className="outline" onClick={close}>Close</button></footer></div></dialog></div>
}

function SavingsBreakdown({months,savings,cycleLabel,rows}){
 const dialog=React.useRef(null),trigger=React.useRef(null),originRef=React.useRef(null);
 const titleId=React.useId();
 const entries=new Map(savings.months.map(m=>[m.month,m.result]));
 function open(e){const origin=captureDialogOrigin(trigger.current,e);originRef.current=origin;openDialog(dialog.current,origin)}
 function close(){closeDialog(dialog.current,originRef.current)}
 return <div className="solar-summary-footer"><button ref={trigger} type="button" className="solar-summary-action" aria-haspopup="dialog" onClick={open}><Icon name="calendar" size={15}/>View monthly savings breakdown</button><dialog ref={dialog} className="account-dialog savings-dialog" aria-labelledby={titleId} onClose={()=>trigger.current?.focus({preventScroll:true})} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><div className="savings-dialog-content"><header className="savings-dialog-head"><div><h2 id={titleId}>Monthly solar savings</h2><p className="muted">{cycleLabel} · Energy charges only</p></div><button type="button" className="account-close" aria-label="Close monthly savings" autoFocus onClick={close}><CloseIcon/></button></header><div className="savings-dialog-total"><div><span>Total energy savings</span><strong>{savings.total===null?'—':money(savings.total)+(rows.some(b=>b.provisional)?'*':'')}</strong></div><span className="muted">{savings.count}/12 months covered</span></div><div className="savings-dialog-table scroll" tabIndex={0} role="region" aria-label="Monthly energy savings table"><table><thead><tr><th scope="col">Month</th><th scope="col">Consumption (kWh)</th><th scope="col">Without solar</th><th scope="col">With solar</th><th scope="col">Savings</th></tr></thead><tbody>{months.map(month=>{const r=entries.get(month);return <tr key={month} className={r?'':'savings-missing'}><th scope="row">{monthNames[Number(month.slice(5))-1]}{rows.find(b=>b.month===month)?.provisional?'*':''}{!r&&<small className="savings-estimate">{entries.has(month)?'Incomplete data':'No bill'}</small>}</th><td>{r?units(r.consumption):'—'}</td><td>{r?money(r.withoutSolar):'—'}</td><td>{r?money(r.withSolar):'—'}</td><td>{r?<><b>{money(r.savings)}</b>{r.source==='estimated'&&<small className="savings-estimate" style={{fontStyle:'italic',fontWeight:400}}>Estimated</small>}</>:'—'}</td></tr>})}</tbody></table></div><footer className="savings-dialog-footer"><span className="muted">Missing months are excluded from the total.{rows.filter(b=>b.provisional).map(b=><React.Fragment key={b.month}><br/>{partialNote(b)}</React.Fragment>)}</span><button type="button" className="outline" onClick={close}>Close</button></footer></div></dialog></div>
}


function MonthDashboard({bill,rows,settings,distributor,previous,onSelect,onBack,onEdit,onSelectAlert}){
 const index=rows.findIndex(b=>b.month===bill.month),issues=warnings(bill,previous(bill));
 const imp=energyReading(bill.import),exp=energyReading(bill.export),gen=energyReading(bill.generation),opening=energyReading(bill.opening),closing=energyReading(bill.closing),consumption=householdConsumption(bill);
 const net=imp===null||exp===null?null:round(imp-exp);
 const calc=net===null||opening===null?null:calculate(bill,settings);
 const present=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v));
 const cash=v=>present(v)?money(Number(v)):'—';
 const kwh=v=>v===null?'—':units(v)+' kWh';
 const signed=v=>v===null?'—':(v>0?'+':'')+units(v);
 const netTone=net===null||net===0?'':net>0?'month-positive':'month-negative';
 const customRates=settings.tariffOverride;const showSavings=!!customRates||isPuvvnl(distributor);
 const savings=showSavings?monthlySolarSavings(bill,customRates??defaultTariff):null;
 const metrics=[
  {title:'Grid import',value:imp,icon:'import',tone:'green',desc:'Electricity drawn from grid'},
  {title:'Grid export',value:exp,icon:'export',tone:'gold',desc:'Electricity sent to grid'},
  {title:'Solar generation',value:gen,icon:'sun',tone:'gold',desc:'Recorded inverter output'},
  {title:'Net usage',value:net,icon:'compare',tone:'blue',desc:net===null?'Import − export':net<0?'Net exporter':net>0?'Net importer':'Import and export balanced',signed:true}
 ];
 const flow=[['Solar generation',gen,'#d4a34b'],['Household consumption',consumption,'#317656'],['Grid export',exp,'#d8b76c'],['Grid import',imp,'#83aa94']];
 const max=Math.max(1,...flow.map(x=>x[1]??0));
 const breakdown=[['Opening surplus',kwh(opening)],['Net usage',net===null?'—':signed(net)+' kWh'],['Billable units (calculated)',kwh(calc?.billable??null)],['Expected closing surplus',kwh(calc?.closing??null)]];
 const charges=[['Demand charges',bill.demand],['Subsidy',bill.subsidy],['Other charges / credits',bill.other]];
 const additional=[['Energy charges',bill.energyCharges],['Electricity duty',bill.electricityDuty],['FPPA adjustment',bill.fppa],['Miscellaneous charges',bill.miscCharges],['Previous dues',bill.arrears],['Total payable',bill.payable]].filter(([,v])=>present(v));
 const estimate=calc&&!bill.provisional&&[bill.demand,bill.subsidy,bill.other].every(present)?calc.estimate:null;
 return <section className="month-dashboard" aria-label={marked(bill)+' dashboard'}>
  <div className="print-only-header" aria-hidden="true"><div><strong>Electricity Bill Tracker</strong><span>{marked(bill)} · Monthly Dashboard</span></div><div className="print-only-meta"><div>{distributor}</div><div>Printed: {longDateInIndia(localDate())}</div></div></div>
  <div className="month-navigation">
   <button type="button" className="outline month-back" onClick={onBack}><span aria-hidden="true">←</span> Back to monthly bills</button>
   <div className="month-switcher">
    <button type="button" className="outline" aria-label="Previous saved month" disabled={index<=0} onClick={()=>onSelect(rows[index-1])}>‹</button>
    <Dropdown label="Billing month" className="month-picker" icon="calendar" value={bill.month} options={rows.map(b=>({value:b.month,label:marked(b)}))} onChange={m=>onSelect(rows.find(b=>b.month===m))}/>
    <button type="button" className="outline" aria-label="Next saved month" disabled={index>=rows.length-1} onClick={()=>onSelect(rows[index+1])}>›</button>
   </div>
  </div>
  <header className="month-banner"><div><div className="eyebrow"><Icon name="calendar" size={17}/> MONTHLY DASHBOARD</div><h1>{marked(bill)}</h1><div className="month-banner-meta"><span>{distributor} · {bill.provisional?partialNote(bill):'Monthly electricity bill'}</span><span className={'records-status '+(issues.length||bill.provisional?'review':'matched')}>{bill.provisional?'Provisional':issues.length?<><Icon name="bell" size={14}/>{issues.length} {issues.length===1?'alert':'alerts'}</>:<>✓ Matched</>}</span></div></div><div className="month-banner-actions"><button type="button" className="outline print-btn" onClick={()=>printView('portrait')}><Icon name="file" size={15}/>Print</button><button type="button" className="outline" onClick={e=>onEdit(bill,e.currentTarget,e)}><Icon name="file" size={16}/>{bill.provisional?'Update readings':'Edit bill'}</button></div></header>
  <div className="section-heading"><h2>Energy snapshot</h2><span>All readings in kWh</span></div>
  <div className="cards month-metrics">{metrics.map(c=><article key={c.title}><div className="metric-label"><span className={'icon-box '+c.tone}><Icon name={c.icon}/></span>{c.title}</div><div className={'metric-value '+(c.signed?netTone:'')}>{c.signed?signed(c.value):c.value===null?'—':units(c.value)} <small>kWh</small></div><div className="metric-bottom">{c.desc}</div></article>)}</div>
  <div className="month-layout">
   <section className="panel month-flow-panel"><div className="panel-heading"><div><h2>Household consumption</h2><p className="muted">Import + solar generation − export</p></div><span className="icon-box green"><Icon name="bolt"/></span></div>
    <div className="month-primary-value">{kwh(consumption)}</div>
    <div className="month-energy-bars" aria-label="Energy readings comparison">{flow.map(([title,value,color])=><div className="month-bar-row" key={title}><div><span>{title}</span><b>{kwh(value)}</b></div><div className="month-bar-track" aria-hidden="true"><i style={{width:(value===null?0:value/max*100)+'%',background:color}}/></div></div>)}</div>
    {consumption===null&&<p className="muted month-note">Consumption requires valid import, export and generation readings from the same period.</p>}
   </section>
   <section className="panel month-surplus-panel"><div className="panel-heading"><div><h2>Surplus balance</h2><p className="muted">Monthly net-metering reconciliation</p></div><span className="icon-box purple"><Icon name="layers"/></span></div>
    <div className="month-primary-value">{kwh(bill.provisional?calc?.closing??null:closing)}</div><p className="muted month-hero-note">{bill.provisional?'Estimated closing surplus':'Reported closing surplus'}</p>
    <dl className="month-detail-list">{breakdown.map(([t,v])=><div key={t}><dt>{t}</dt><dd className={t==='Net usage'?netTone:''}>{v}</dd></div>)}</dl>
   </section>
   <section className="panel month-billing-panel"><div className="panel-heading"><div><h2>Bill breakdown</h2><p className="muted">{bill.provisional?'Official charges unavailable until final bill upload':'Actual bill and configured-tariff estimate'}</p></div><span className="icon-box green"><Icon name="file"/></span></div>
    <div className="month-primary-value">{cash(bill.amount)}</div><p className="muted month-hero-note">Recorded bill amount</p>
    <dl className="month-detail-list">{charges.map(([t,v])=><div key={t}><dt>{t}</dt><dd>{cash(v)}</dd></div>)}<div><dt>Estimated bill</dt><dd>{cash(estimate)}</dd></div></dl>
    {additional.length>0&&<details className="month-charge-details"><summary>Additional reported bill details</summary><dl className="month-detail-list">{additional.map(([t,v])=><div key={t}><dt>{t}</dt><dd>{cash(v)}</dd></div>)}</dl></details>}
   </section>
   {showSavings&&<section className="panel month-savings-panel"><div className="panel-heading"><div><h2>Estimated solar savings</h2><p className="muted">Energy charges avoided this month{customRates?' · Custom tariff':''}</p></div><span className="icon-box green">₹</span></div>
    <div className="month-primary-value">{savings?cash(savings.savings):'—'}</div>
    <dl className="month-detail-list"><div><dt>Energy charges without solar</dt><dd>{savings?cash(savings.withoutSolar):'—'}</dd></div><div><dt>Energy charges with solar</dt><dd>{savings?cash(savings.withSolar):'—'}</dd></div></dl>
    <p className="muted month-note">{savings?(savings.source==='reported'?'Uses recorded energy charges.':'Uses estimated energy charges.')+' Savings use the selected tariff and exclude other bill charges.':'Add the missing energy readings to estimate savings.'}</p>
   </section>}
  </div>
  <div className="month-layout month-bottom-layout">
   <section className="panel"><div className="panel-heading"><div><h2>Bill check</h2><p className="muted">Reconciliation alerts</p></div><span className={'icon-box '+(issues.length?'gold':'green')}><Icon name={issues.length?'bell':'file'}/></span></div>{issues.length?<ul className="alerts-list">{issues.map(w=><li key={w}><button type="button" className="alert-row" aria-haspopup="dialog" onClick={e=>onSelectAlert?.({bill,prior:previous(bill),message:w,origin:captureDialogOrigin(e.currentTarget,e)})}><span className="alert-row-text">{w}</span><svg className="alert-row-chevron" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m7.5 5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></button></li>)}</ul>:<p className="month-check-ok">✓ No detected reconciliation alerts.</p>}</section>
   <section className="panel"><div className="panel-heading"><div><h2>Bill information</h2><p className="muted">Saved details for {marked(bill)}</p></div><span className="icon-box green"><Icon name="calendar"/></span></div><dl className="month-detail-list"><div><dt>Meter type</dt><dd>{bill.meter||'—'}</dd></div>{bill.periodStart&&bill.periodEnd&&<div><dt>Meter period</dt><dd>{bill.periodStart} – {bill.periodEnd}</dd></div>}{bill.connectionType&&<div><dt>Connection type</dt><dd>{bill.connectionType}</dd></div>}</dl>{bill.notes&&<p className="month-saved-notes">{bill.notes}</p>}</section>
  </div>
 </section>
}

function AlertDetailDialog({bill,prior,message,origin,exists=true,onClose,onReview,onEditBill}){
 const ref=React.useRef(null),titleId=React.useId();
 const [confirmEdit,setConfirmEdit]=useState(false);
 const detail=buildAlertDetail(bill,message,prior);
 React.useLayoutEffect(()=>{const el=ref.current;if(el&&!el.open)openDialog(el,origin);return()=>{if(el?.open)el.close()}},[]);
 const close=()=>closeDialog(ref.current,origin);
 const handleClose=()=>{if(origin?.element?.isConnected)origin.element.focus({preventScroll:true});onClose()};
 async function review(){await closeDialog(ref.current,origin);onReview?.(bill)}
 async function proceedEdit(){setConfirmEdit(false);await closeDialog(ref.current,origin);onEditBill?.(bill)}
 return <><dialog ref={ref} className="account-dialog savings-dialog alert-detail-dialog" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();close()}} onClose={handleClose} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <div className="savings-dialog-content">
   <header className="savings-dialog-head">
    <div><div className="alert-detail-month">{detail.monthLabel}</div><h2 id={titleId}>{detail.title}</h2></div>
    <button type="button" className="account-close" aria-label="Close alert details" autoFocus onClick={close}><CloseIcon/></button>
   </header>
   {detail.readings.length>0&&<div className="alert-detail-group"><dl>{detail.readings.map(row=><div key={row.label}><dt>{row.label}</dt><dd className={row.tone==='warning'?'alert-tone-warning':undefined}>{row.value}</dd></div>)}</dl></div>}
   {detail.comparison.length>0&&<div className="alert-detail-group"><dl>{detail.comparison.map(row=><div key={row.label}><dt>{row.label}</dt><dd className={row.tone==='warning'?'alert-tone-warning':undefined}>{row.value}</dd></div>)}</dl></div>}
   <div className="alert-detail-group"><h3>Calculation</h3><div className="alert-detail-calc"><span className="alert-formula">{detail.formula}</span><span className="alert-substitution">{detail.substitution}</span></div></div>
   <div className="alert-detail-group"><h3>Reason for alert</h3><p>{detail.reason}</p></div>
   <div className="alert-detail-group"><h3>Recommended action</h3><p>{detail.action}</p></div>
   {!exists&&<p className="alert-detail-missing" role="status">This bill is no longer available in your records. It may have been deleted.</p>}
   <footer className="alert-detail-footer">
    {exists&&<div className="alert-action-primary-group">
     {onReview&&<button type="button" className="secondary" onClick={review}>Review in Monthly bills</button>}
     {onEditBill&&<button type="button" className="outline" onClick={()=>setConfirmEdit(true)}>Edit bill</button>}
    </div>}
    <button type="button" className="outline" onClick={close}>Close</button>
   </footer>
  </div>
 </dialog>
 {confirmEdit&&<ConfirmDialog title="Edit this bill?" message={'Open the edit form for '+marked(bill)+'? Your alert explanation will close and no changes are saved until you confirm.'} confirmLabel="Open editor" cancelLabel="Keep viewing" onCancel={()=>setConfirmEdit(false)} onConfirm={proceedEdit}/>}</>;
}

function BillAlerts({bill,issues,prior,trigger,origin,onClose}){
 const ref=React.useRef(null);
 const resolvedOrigin=origin||{element:trigger,x:null,y:null,usePoint:false};
 React.useLayoutEffect(()=>{const el=ref.current;if(el&&!el.open)openDialog(el,resolvedOrigin);return()=>{if(el?.open)el.close()}},[]);
 const close=()=>closeDialog(ref.current,resolvedOrigin);
 const handleClose=()=>{const target=resolvedOrigin?.element?.isConnected?resolvedOrigin.element:trigger;target?.focus?.({preventScroll:true});onClose()};
 return <dialog ref={ref} className="account-dialog bill-alerts" aria-labelledby="bill-alerts-title" onCancel={e=>{e.preventDefault();close()}} onClose={handleClose} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <header className="account-dialog-head"><h2 id="bill-alerts-title">{marked(bill)} bill alerts</h2><button type="button" className="account-close" aria-label="Close bill alerts" autoFocus onClick={close}><CloseIcon/></button></header>
  <ul>{issues.map(issue=>{const d=buildAlertDetail(bill,issue,prior);return <li key={issue}><b>{alertShortTitle(issue)}</b><div className="alert-detail-inline">{d.comparison.map(row=><div key={row.label}>{row.label}: <b className={row.tone==='warning'?'alert-tone-warning':undefined}>{row.value}</b></div>)}<p>{d.reason}</p><pre>{d.substitution}</pre><p className="muted">{d.action}</p></div></li>})}</ul>
  <footer className="alert-detail-footer"><button type="button" className="outline" onClick={close}>Close</button></footer>
 </dialog>
}

function ExportMenu({onExport,disabled,busyFormat}){
 const [open,setOpen]=useState(false);
 const root=React.useRef(null);
 useEffect(()=>{
  if(!open)return;
  const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};
  const esc=e=>{if(e.key==='Escape')setOpen(false)};
  document.addEventListener('pointerdown',outside);
  document.addEventListener('keydown',esc);
  return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',esc)};
 },[open]);
 return <div className="export-dropdown-wrap" ref={root}>
  <button type="button" className="outline export-trigger" disabled={disabled||!!busyFormat} aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
   {busyFormat?<><span className="btn-spinner" aria-hidden="true"/>Exporting…</>:<><Icon name="upload" size={14}/> Export <svg width="12" height="12" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"/></svg></>}
  </button>
  {open&&<div className="export-menu" role="menu" aria-label="Export annual summary">
   <button type="button" role="menuitem" onClick={()=>{setOpen(false);onExport('pdf')}}>Download PDF</button>
   <button type="button" role="menuitem" onClick={()=>{setOpen(false);onExport('xlsx')}}>Download Excel</button>
  </div>}
 </div>;
}

function MonthlyRecords({rows,months,settings,distributor,cycleLabel,previous,onEdit,onDelete,onAdd,onView,busy,highlightedMonth,onClearHighlight}){
 const [alert,setAlert]=useState(null);
 const [confirmDelete,setConfirmDelete]=useState(null);
 const [exportBusy,setExportBusy]=useState('');
 const toast=useToast();
 const scrollRef=React.useRef(null),groupsRowRef=React.useRef(null);
 const [stickyPage,setStickyPage]=useState(false);
 const {filter,requested,select:setFilter,phase}=useRecordFilter(),[order,setOrder]=useState('asc');
 const records=rows.map(b=>({b,issues:warnings(b,previous(b)),consumption:householdConsumption(b)}));
 const reviewCount=records.filter(r=>r.issues.length>0||r.b.provisional).length;
 const displayed=records.filter(r=>filter==='all'||(filter==='review'?r.issues.length>0||r.b.provisional:!r.issues.length&&!r.b.provisional)).sort((a,b)=>order==='asc'?a.b.month.localeCompare(b.b.month):b.b.month.localeCompare(a.b.month));
 const reading=v=>energyReading(v)===null?'—':units(v);
 const filters=[['all','All bills',records.length],['matched','Matched',records.length-reviewCount],['review','Needs review',reviewCount]];

 // Measure topbar & grouped header row heights so both sticky header rows align pixel-perfectly.
 useEffect(()=>{
  const wrap=scrollRef.current;
  if(!wrap)return;
  const measure=()=>{
   const topbar=document.querySelector('.topbar');
   const tbH=topbar&&getComputedStyle(topbar).position==='sticky'?topbar.getBoundingClientRect().height:0;
   const grH=groupsRowRef.current?.getBoundingClientRect().height||34;
   wrap.style.setProperty('--topbar-h',tbH+'px');
   wrap.style.setProperty('--groups-row-h',grH+'px');
   const table=wrap.querySelector('.records-table');
   const canStickPage=window.innerWidth>=1024&&table&&table.scrollWidth<=wrap.clientWidth+2;
   setStickyPage(!!canStickPage);
  };
  measure();
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
  ro?.observe(wrap);
  const topbar=document.querySelector('.topbar');
  if(topbar)ro?.observe(topbar);
  if(groupsRowRef.current)ro?.observe(groupsRowRef.current);
  window.addEventListener('resize',measure);
  return()=>{ro?.disconnect();window.removeEventListener('resize',measure)};
 },[displayed.length]);

 // When navigated from Alert details, reset filter to show the row, scroll to it, and highlight briefly.
 useEffect(()=>{
  if(!highlightedMonth)return;
  if(requested!=='all')setFilter('all');
  const timer=setTimeout(()=>{
   const row=scrollRef.current?.querySelector(`tr[data-month="${highlightedMonth}"]`);
   row?.scrollIntoView({behavior:motionDisabled()?'auto':'smooth',block:'center'});
  },120);
  const clear=setTimeout(()=>onClearHighlight?.(),3400);
  return()=>{clearTimeout(timer);clearTimeout(clear)};
 },[highlightedMonth,requested,setFilter,onClearHighlight]);

 async function handleExport(format){
  if(exportBusy)return;
  setExportBusy(format);
  try{
   const report=buildAnnualExportData({months,rows,settings,distributor,cycleLabel,generatedAt:localDate()});
   if(format==='pdf'){
    const {downloadPdfReport}=await import('./exportPdf.js');
    await downloadPdfReport(report,months);
   }else{
    const {downloadExcelReport}=await import('./exportXlsx.js');
    await downloadExcelReport(report,months);
   }
   toast.success('Report downloaded.');
  }catch(e){
   toast.error(classifyError(e).kind==='network'?'Could not load export tools. Check your connection and try again.':'Unable to generate report right now. Please try again.');
  }finally{
   setExportBusy('');
  }
 }

 return <section className="panel monthly-records"><div className="print-only-header" aria-hidden="true"><div><strong>Electricity Bill Tracker</strong><span>Monthly Bills · {cycleLabel}</span></div><div className="print-only-meta"><div>{distributor}</div><div>Printed: {longDateInIndia(localDate())}</div></div></div><div className="records-heading"><div><h2>Monthly records</h2><p className="muted">Your electricity bills for {cycleLabel}</p></div><div className="records-coverage"><div><span>Cycle coverage</span><b>{rows.length} / 12 months</b></div><div className="records-progress" role="progressbar" aria-label="Saved months in annual cycle" aria-valuenow={rows.length} aria-valuemin={0} aria-valuemax={12}><i style={{width:rows.length/12*100+'%'}}/></div></div></div><div className="records-toolbar"><div className="records-filters" role="group" aria-label="Filter monthly records">{filters.map(([key,name,count])=><button key={key} type="button" aria-pressed={requested===key} className={requested===key?'selected':''} onClick={()=>setFilter(key)}>{name}<span>{count}</span></button>)}</div><div className="records-toolbar-right"><Dropdown className="records-sort" label="Sort records" value={order} onChange={setOrder} options={[{value:'asc',label:'Oldest first'},{value:'desc',label:'Newest first'}]}/><button type="button" className="outline print-btn" onClick={()=>printView('landscape')}><Icon name="file" size={15}/>Print</button><ExportMenu onExport={handleExport} disabled={!months?.length} busyFormat={exportBusy}/></div></div><div ref={scrollRef} className={'records-scroll scroll'+(stickyPage?' is-sticky-page':'')} tabIndex={0} role="region" aria-label="Monthly bill records"><table className="records-table"><thead><tr ref={groupsRowRef} className="records-groups"><th scope="col" rowSpan={2} className="records-month-head">Billing month</th><th scope="colgroup" colSpan={4}><span><Icon name="bolt" size={14}/> Energy (kWh)</span></th><th scope="colgroup" colSpan={2}><span><Icon name="layers" size={14}/> Surplus (kWh)</span></th><th scope="colgroup" colSpan={2}><span><Icon name="file" size={14}/> Billing</span></th><th scope="col" rowSpan={2}>Bill check</th><th scope="col" rowSpan={2}>Actions</th></tr><tr className="records-columns"><th scope="col" className="records-import">Import</th><th scope="col" className="records-export">Export</th><th scope="col">Generation</th><th scope="col" className="records-consumption">Consumption</th><th scope="col">Opening</th><th scope="col">Closing <small>reported</small></th><th scope="col">Billable <small>kWh</small></th><th scope="col" className="records-amount">Actual bill</th></tr></thead><tbody key={filter} className={phase}>{displayed.map(({b,issues,consumption},i)=><tr key={b.month} data-month={b.month} className={highlightedMonth===b.month?'is-highlighted':undefined} style={{animationDelay:phase==='rows-in'?Math.min(i,9)*10+'ms':undefined}}><th scope="row"><button type="button" className="records-month records-month-link" onClick={()=>onView(b)} aria-label={'View '+marked(b)+' dashboard'}><span className="records-month-icon"><Icon name="calendar" size={15}/></span>{marked(b)}<span className="month-link-arrow" aria-hidden="true">›</span></button></th><td>{reading(b.import)}</td><td>{reading(b.export)}</td><td>{reading(b.generation)}</td><td className="records-consumption">{consumption===null?'—':units(consumption)}</td><td>{reading(b.opening)}</td><td>{b.provisional?units(calculate(b).closing)+'*':reading(b.closing)}</td><td>{units(calculate(b).billable)}</td><td className="records-amount">{b.amount===''||b.amount==null?'—':money(b.amount)}</td>
  <td>{b.provisional?<span className="records-status review">Provisional</span>:issues.length?
   <button type="button" className="records-status review" aria-haspopup="dialog" onClick={e=>setAlert({bill:b,issues,prior:previous(b),trigger:e.currentTarget,origin:captureDialogOrigin(e.currentTarget,e)})}>
    <Icon name="bell" size={13}/>{issues.length} {issues.length===1?'alert':'alerts'}<span className="bill-alert-month"> for {marked(b)}</span>
   </button>:<span className="records-status matched"><span aria-hidden="true">✓</span> Matched</span>}</td>
  <td><div className="records-actions"><button type="button" className="records-edit" disabled={busy} onClick={e=>onEdit(b,e.currentTarget,e)} aria-label={'Edit '+marked(b)}>{b.provisional?'Update':'Edit'}</button><button type="button" className="records-delete" disabled={busy} onClick={e=>setConfirmDelete({bill:b,origin:captureDialogOrigin(e.currentTarget,e)})} aria-label={'Delete '+marked(b)}>Delete</button></div></td></tr>)}</tbody></table></div>
  {alert&&<BillAlerts {...alert} onClose={()=>setAlert(null)}/>}
  {confirmDelete&&<ConfirmDialog title={'Delete '+marked(confirmDelete.bill)+'?'} message="This removes the saved record from this annual cycle. This action cannot be undone." confirmLabel="Delete bill" cancelLabel="Cancel" confirmTone="danger" origin={confirmDelete.origin} onCancel={()=>setConfirmDelete(null)} onConfirm={()=>{const b=confirmDelete.bill;setConfirmDelete(null);onDelete(b)}}/>}
  {!displayed.length&&<div key={filter} className={phase}><EmptyState kind={rows.length?'filter':'bills'} title={rows.length?'No bills match this filter.':'Start tracking your electricity usage.'} description={rows.length?'Try clearing the active filter to view all recorded bills.':'Add your first monthly bill or import a PDF to begin tracking.'} actionLabel={rows.length?'Clear filter':'Add your first bill'} actionVariant={rows.length?'outline':'primary'} onAction={rows.length?()=>setFilter('all'):onAdd} compact/></div>}<div className="records-footer"><span aria-live="polite">Showing {displayed.length} of {rows.length} saved {rows.length===1?'bill':'bills'}</span><span>— Not recorded · Matched means no detected reconciliation alerts</span></div></section>
}

function BillEntryDialog({dialogRef:ref,busy,status,editing,dirty,onDismiss,origin,children}){
 const titleId=React.useId();
 const [confirmDiscard,setConfirmDiscard]=useState(false);
 React.useLayoutEffect(()=>{const el=ref.current;if(el&&!el.open)openDialog(el,origin);return()=>{if(el?.open)el.close()}},[]);
 function requestClose(){if(busy)return;if(dirty){setConfirmDiscard(true);return}onDismiss()}
 return <><dialog ref={ref} className="account-dialog savings-dialog bill-entry-dialog" id="bill-entry-dialog" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();requestClose()}} onClick={e=>{if(e.target===e.currentTarget)requestClose()}}><header className="bill-dialog-header"><div className="savings-dialog-head"><div><h2 id={titleId}>{editing?'Edit bill':'Add new bill'}</h2><p className="muted">Enter the bill details or import a PDF for review.</p></div><button type="button" className="account-close" autoFocus disabled={busy} onClick={requestClose} aria-label="Close bill entry"><CloseIcon/></button></div>{status&&<p className="bill-dialog-status" role="status">{status}</p>}</header><div className="bill-dialog-content">{children}</div></dialog>
 {confirmDiscard&&<ConfirmDialog title="Discard changes?" message="You have unsaved changes. Leaving now will discard them." confirmLabel="Discard changes" cancelLabel="Keep editing" confirmTone="danger" onCancel={()=>setConfirmDiscard(false)} onConfirm={()=>{setConfirmDiscard(false);onDismiss()}}/>}</>;
}

function BillingPreferencesForm({settings,distributor,busy,onSave,onDirtyChange}){
 const initial=React.useMemo(()=>({start:String(settings.start),distributor,energy:String(settings.energy),payout:String(settings.payout)}),[settings.start,distributor,settings.energy,settings.payout]);
 const [form,setForm]=useState(()=>({...initial,selection:distributorSelection(distributor)}));
 useEffect(()=>{setForm({...initial,selection:distributorSelection(initial.distributor)})},[initial]);
 const chosenDistributor=selectedDistributor(form.selection);
 const isDirty=form.start!==initial.start||chosenDistributor!==initial.distributor||form.energy!==initial.energy||form.payout!==initial.payout;
 useEffect(()=>{onDirtyChange?.(isDirty);return()=>onDirtyChange?.(false)},[isDirty,onDirtyChange]);
 useEffect(()=>{if(!isDirty)return;const onUnload=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',onUnload);return()=>window.removeEventListener('beforeunload',onUnload)},[isDirty]);
 async function submit(e){
  e.preventDefault();
  if(busy)return;
  if(!chosenDistributor||chosenDistributor.length>120)return;
  if(await onSave({start:Number(form.start),distributor:chosenDistributor,energy:Number(form.energy),payout:Number(form.payout)})){
   onDirtyChange?.(false);
  }
 }
 return <section className="panel"><h2>Billing preferences</h2><form onSubmit={submit}><div className="grid"><div className="dropdown-field"><span>Annual cycle starts</span><Dropdown name="start" label="Annual cycle starts" value={Number(form.start)} onChange={v=>setForm(f=>({...f,start:String(v)}))} options={monthNames.map((m,i)=>({value:i+1,label:m}))}/></div><DistributorPicker name="distributor" selection={form.selection} onChange={selection=>setForm(f=>({...f,selection}))} disabled={busy}/><label>Estimated energy rate (₹/kWh)<input name="energy" type="number" min="0" step=".01" required value={form.energy} onChange={e=>setForm(f=>({...f,energy:e.target.value}))} disabled={busy}/></label><label>Illustrative settlement rate (₹/kWh)<input name="payout" type="number" min="0" step=".01" required value={form.payout} onChange={e=>setForm(f=>({...f,payout:e.target.value}))} disabled={busy}/></label></div><button disabled={busy||!chosenDistributor} aria-busy={busy||undefined}>{busy?<><span className="btn-spinner" aria-hidden="true"/>Saving…</>:'Save preferences'}</button></form><p className="muted">Rates are estimates, not verified tariff slabs. Recorded actual bill amounts are never recalculated.</p></section>;
}

function Ledger({session,sessionWarning=false,onContinueSession,onSignOut,verifyBeforeSave,onAuthErrorCheck}){
 const toast=useToast();
 const initialRoute=React.useMemo(()=>isAuthCallbackUrl(location.search,location.hash)?{page:'Dashboard',month:null,valid:true}:parseRoute(location.search),[]);
 const [data,setData]=useState(()=>cloud?empty():load()),[ready,setReady]=useState(!cloud),[needsSetup,setNeedsSetup]=useState(false),[page,setPage]=useState(initialRoute.page),[status,setStatus]=useState(''),[loadError,setLoadError]=useState(''),[busy,setBusy]=useState(false);
 const [loadAttempt,setLoadAttempt]=useState(0);
 const [saveError,setSaveError]=useState(null); // { message, retry }
 const [saveConflict,setSaveConflict]=useState(null);
 const [pendingNav,setPendingNav]=useState(null);
 const [dirtyPrefs,setDirtyPrefs]=useState(false),[dirtyTariff,setDirtyTariff]=useState(false),[dirtyAccount,setDirtyAccount]=useState(false);
 const [highlightedMonth,setHighlightedMonth]=useState(null);
 const [dupInfo,setDupInfo]=useState(null);
 const [dupExpanded,setDupExpanded]=useState(true);
 const [confirmReplace,setConfirmReplace]=useState(null);
 const [mobileNavOpen,setMobileNavOpen]=useState(false);const mobileMenuButton=React.useRef(null);const mobileNavPanel=React.useRef(null);
 const saveInFlightRef=React.useRef(false);
 const serverUpdatedAtRef=React.useRef(null);
 const serverPayloadRef=React.useRef(null);
 const uncertainSaveRef=React.useRef(null);
 const activeUidRef=React.useRef(session?.user?.id||null);
 const connectivity=useConnectivity({onReconnect:()=>toast.info("You're back online. You can now save your changes.",{duration:4000})});
 const previousNav=React.useRef({page,mobileNavOpen});
 React.useLayoutEffect(()=>{
  const previous=previousNav.current;
  previousNav.current={page,mobileNavOpen};
  const panel=mobileNavPanel.current;
  const nav=panel?.querySelector('nav');
  const active=nav?.querySelector('[aria-current="page"]');
  if(!active)return;
  // Keep the outgoing menu visible just for the highlight transition.
  const closing=previous.mobileNavOpen&&!mobileNavOpen&&previous.page!==page&&!motionDisabled();
  const finish=()=>{panel.inert=false;panel.parentElement?.classList.remove('mobile-nav-leaving')};
  let timer;
  if(closing){
   panel.parentElement.classList.add('mobile-nav-leaving');
   panel.inert=true;
   timer=setTimeout(finish,300);
  }
  const measure=()=>{
   if(!active.offsetHeight)return;
   nav.style.setProperty('--active-y',active.offsetTop+'px');
   nav.style.setProperty('--active-height',active.offsetHeight+'px');
  };
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(nav);
  observer.observe(active);
  return ()=>{observer.disconnect();if(closing){clearTimeout(timer);finish()}};
 },[page,mobileNavOpen,ready,needsSetup]);
 const [billEntryOpen,setBillEntryOpen]=useState(false),[billEntryEditing,setBillEntryEditing]=useState(false);const billEntryButton=React.useRef(null),billEntryDialog=React.useRef(null),billEntryOrigin=React.useRef(null),accountOrigin=React.useRef(null),billSummaryOrigin=React.useRef(null),provisionalOrigin=React.useRef(null);
 const [draftBaseline,setDraftBaseline]=useState(()=>draftFor(currentMonth));
 const [draft,setDraft]=useState(()=>draftFor(currentMonth));
 const [selectedMonth,setSelectedMonth]=useState(initialRoute.month);
 const [historyAll,setHistoryAll]=useState(initialRoute.history==='all');
 const [pdfReview,setPdfReview]=useState(null);const [provisionalMonth,setProvisionalMonth]=useState(null);const [accountOpen,setAccountOpen]=useState(false);const [billSummary,setBillSummary]=useState(null);const [selectedAlert,setSelectedAlert]=useState(null);
 const [range,setRange]=useState('Full cycle');const pdfInput=React.useRef(null);
 const [cycleOffset,setCycleOffset]=useState(0);
 const routeSyncedRef=React.useRef(false);
 const isFromPopstateRef=React.useRef(false);

 const billEntryDirty=billEntryOpen&&(JSON.stringify(draft)!==JSON.stringify(draftBaseline)||!!pdfReview);
 const anyPageFormDirty=(page==='Settings'&&(dirtyPrefs||dirtyTariff));

 useEffect(()=>{if(!billEntryDirty)return;const onUnload=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',onUnload);return()=>window.removeEventListener('beforeunload',onUnload)},[billEntryDirty]);

 React.useLayoutEffect(()=>{window.scrollTo(0,0)},[page]);
 function rememberEditor(opener=document.activeElement,event=null){const table=document.querySelector('.records-scroll');const dialogOrigin=captureDialogOrigin(opener,event);billEntryOrigin.current=page==='Monthly bills'?{focus:opener,dialogOrigin,x:window.scrollX,y:window.scrollY,tableX:table?.scrollLeft??0,restoreScroll:true}:{focus:opener,dialogOrigin,restoreScroll:false}}
 function restoreEditor(){const origin=billEntryOrigin.current;billEntryOrigin.current=null;requestAnimationFrame(()=>{const target=origin?.focus?.isConnected?origin.focus:billEntryButton.current;target?.focus({preventScroll:true});if(origin?.restoreScroll){const table=document.querySelector('.records-scroll');if(table)table.scrollLeft=origin.tableX;window.scrollTo(origin.x,origin.y)}})}
 useEffect(()=>{setMobileNavOpen(false);if(page!=='Monthly bills')setBillEntryOpen(false)},[page]);
 useEffect(()=>{if(!mobileNavOpen)return;const mq=window.matchMedia('(max-width:900px)');if(!mq.matches){setMobileNavOpen(false);return}const panel=mobileNavPanel.current;panel?.querySelector('button')?.focus();const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';const close=()=>{setMobileNavOpen(false);mobileMenuButton.current?.focus()};const resize=()=>{if(!mq.matches)setMobileNavOpen(false)};function key(e){if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='Tab'){const items=[mobileMenuButton.current,...(panel?.querySelectorAll('button:not(:disabled),a[href]')||[])].filter(Boolean);if(!items.length)return;const i=items.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();items.at(-1).focus()}else if(!e.shiftKey&&(i===items.length-1||i<0)){e.preventDefault();items[0].focus()}}}document.addEventListener('keydown',key);mq.addEventListener('change',resize);return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',key);mq.removeEventListener('change',resize)}},[mobileNavOpen]);
 useEffect(()=>{if(status!=='Saved successfully')return;const timer=setTimeout(()=>setStatus(current=>current==='Saved successfully'?'':current),3000);return()=>clearTimeout(timer)},[status]);
 const uid=session?.user?.id;
 activeUidRef.current=uid||null;
 React.useMemo(()=>{setCounterScope(uid||'local')},[uid]);
 React.useLayoutEffect(()=>{
  applyMotion(uid,ready?data.settings.animations!==false:cachedMotion(uid),ready);
  return ()=>{delete document.documentElement.dataset.motion};
 },[uid,ready,data.settings.animations]);

 useEffect(()=>{
  if(!cloud)return;
  let active=true;
  setReady(false);setLoadError('');setSaveError(null);setSaveConflict(null);
  serverUpdatedAtRef.current=null;serverPayloadRef.current=null;uncertainSaveRef.current=null;
  if(!uid){setData(empty());return}
  readCloudLedger(cloud,uid)
   .then(async remote=>{
    if(!active||activeUidRef.current!==uid)return;
    if(!remote.exists&&verifyBeforeSave){
     const checkOutcome=await verifyBeforeSave();
     if(!active||activeUidRef.current!==uid)return;
     if(!isCloudWritePermitted(checkOutcome)){
      if(checkOutcome==='replaced'||checkOutcome==='expired')return;
      setLoadError(formatSessionErrorCopy(checkOutcome).message);
      return;
     }
    }
    connectivity.reportServerSuccess();
    const parsed=remote.exists?remote.payload:empty();
    serverUpdatedAtRef.current=remote.updatedAt;
    serverPayloadRef.current=remote.exists?remote.payload:null;
    setData(parsed);setNeedsSetup(!remote.exists);setReady(true);
    // Restore cycle for bookmarked ?tab=bills&month=YYYY-MM once user settings load.
    if(initialRoute.month){
     const targetYear=cycleYearForMonth(initialRoute.month,parsed.settings.start);
     const nowToday=localDate();
     const curCycle=Number(nowToday.slice(0,4))-(Number(nowToday.slice(5,7))<parsed.settings.start?1:0);
     if(targetYear!==null)setCycleOffset(Math.max(0,Math.min(2,curCycle-targetYear)));
    }
   })
   .catch(err=>{
    if(!active||activeUidRef.current!==uid)return;
    const classified=classifyError(err);
    if(classified.kind==='network')connectivity.reportNetworkFailure();
    if(classified.kind==='auth'||err?.code==='42501')onAuthErrorCheck?.();
    setLoadError(classified.message);
   });
  return()=>{active=false};
 },[uid,loadAttempt]);

 // Sync browser URL parameters cleanly without duplicate history entries or clobbering auth callbacks.
 useEffect(()=>{
  if(!ready||needsSetup)return;
  if(isAuthCallbackUrl(location.search,location.hash))return;
  const targetSearch=buildRouteSearch(page,selectedMonth,location.search,{history:historyAll?'all':null});
  if(location.search===targetSearch){routeSyncedRef.current=true;return}
  if(isFromPopstateRef.current){isFromPopstateRef.current=false;routeSyncedRef.current=true;return}
  if(!routeSyncedRef.current){
   history.replaceState(null,'',location.pathname+targetSearch);
   routeSyncedRef.current=true;
  }else{
   history.pushState(null,'',location.pathname+targetSearch);
  }
 },[page,selectedMonth,historyAll,ready,needsSetup]);

 // Respond naturally to browser Back and Forward navigation.
 useEffect(()=>{
  const onPop=()=>{
   if(isAuthCallbackUrl(location.search,location.hash))return;
   const r=parseRoute(location.search);
   isFromPopstateRef.current=true;
   setPage(r.page);
   setHistoryAll(r.page==='Utility updates'&&r.history==='all');
   if(r.month){
    setSelectedMonth(r.month);
    const ty=cycleYearForMonth(r.month,data.settings.start);
    const curCy=Number(localDate().slice(0,4))-(Number(localDate().slice(5,7))<data.settings.start?1:0);
    if(ty!==null)setCycleOffset(Math.max(0,Math.min(2,curCy-ty)));
   }else if(r.page!=='Month dashboard'){
    setSelectedMonth(null);
   }
  };
  window.addEventListener('popstate',onPop);
  return()=>window.removeEventListener('popstate',onPop);
 },[data.settings.start]);

 async function save(next,toastMsg='Saved successfully.',options={}){
  if(busy||saveInFlightRef.current)return false;
  const requestUid=uid;
  if(connectivity.offline){
   setSaveError({message:"You're offline. Your changes haven't been saved yet.",retry:()=>save(next,toastMsg,options)});
   toast.warning("You're offline. Your changes haven't been saved yet.");
   return false;
  }
  saveInFlightRef.current=true;
  setBusy(true);setSaveError(null);
  try{
   validate(next);
   if(cloud){
    if(!requestUid||!ready)throw Error('Sign in and load records first');
    if(verifyBeforeSave){
     const sessionOutcome=await verifyBeforeSave();
     if(activeUidRef.current!==requestUid||sessionOutcome==='stale')return false;
     if(!isCloudWritePermitted(sessionOutcome)){
      if(sessionOutcome==='replaced'||sessionOutcome==='expired')return false;
      const msg=sessionOutcome==='offline'
       ?"You're offline. Your changes haven't been saved yet."
       :formatSessionErrorCopy(sessionOutcome).message;
      setSaveError({message:msg,retry:()=>save(next,toastMsg,options)});
      if(sessionOutcome==='offline')toast.warning(msg);
      else toast.error(msg);
      return false;
     }
    }
    let basePayload=options.basePayload??serverPayloadRef.current;
    let expectedUpdatedAt=options.expectedUpdatedAt!==undefined?options.expectedUpdatedAt:serverUpdatedAtRef.current;

    // Reconcile any previous uncertain write outcome before re-writing!
    if(uncertainSaveRef.current&&uncertainSaveRef.current.uid===requestUid){
     const recon=await reconcileLedgerWrite({
      client:cloud,
      uid:requestUid,
      expectedUpdatedAt:uncertainSaveRef.current.expectedUpdatedAt,
      nextPayload:next,
      attemptedPayload:uncertainSaveRef.current.attemptedPayload,
      basePayload:uncertainSaveRef.current.basePayload
     });
     if(activeUidRef.current!==requestUid)return false;
     if(recon.status==='resume'){
      // Only the previous submission was confirmed. Save the current draft against it.
      basePayload=serverPayloadRef.current=recon.payload;
      expectedUpdatedAt=serverUpdatedAtRef.current=recon.updatedAt;
      options={...options,basePayload,expectedUpdatedAt};
     }
     if(recon.status==='confirmed'){
      uncertainSaveRef.current=null;
      serverUpdatedAtRef.current=recon.updatedAt;
      serverPayloadRef.current=recon.payload;
      setData(recon.payload);setStatus('Saved successfully');
      if(toastMsg)toast.success(toastMsg);
      return true;
     }
     if(recon.status==='conflict'){
      uncertainSaveRef.current=null;
      setSaveConflict({serverPayload:recon.serverPayload,serverUpdatedAt:recon.serverUpdatedAt,diff:recon.diff,localPayload:next,toastMsg});
      return false;
     }
     // safe-to-retry: proceed with atomic conditional update below
     uncertainSaveRef.current=null;
    }

    const result=await saveCloudLedgerAtomic({
     client:cloud,
     uid:requestUid,
     nextPayload:next,
     basePayload,
     expectedUpdatedAt
    });
    if(activeUidRef.current!==requestUid)return false;

    if(result.status==='conflict'){
     connectivity.reportServerSuccess();
     setSaveConflict({
      serverPayload:result.serverPayload,
      serverUpdatedAt:result.serverUpdatedAt,
      diff:result.diff,
      localPayload:next,
      toastMsg
     });
     setStatus('Newer changes detected on another device. Review before saving.');
     return false;
    }
    if(result.status==='error'){
     if(result.uncertain){
      uncertainSaveRef.current={
       uid:requestUid,
       expectedUpdatedAt,
       attemptedUpdatedAt:result.attemptedUpdatedAt,
       attemptedPayload:next,
       basePayload
      };
     }
     throw result.error;
    }
    connectivity.reportServerSuccess();
    serverUpdatedAtRef.current=result.updatedAt;
    serverPayloadRef.current=result.payload;
    uncertainSaveRef.current=null;
   }else{
    localStorage.setItem(key,JSON.stringify(next));
   }
   if(cloud&&activeUidRef.current!==requestUid)return false;
   setData(next);setStatus('Saved successfully');
   if(toastMsg)toast.success(toastMsg);
   return true;
  }catch(e){
   if(cloud&&activeUidRef.current!==requestUid)return false;
   const classified=classifyError(e);
   if(classified.kind==='network')connectivity.reportNetworkFailure();
   if(classified.kind==='auth'||e?.code==='42501')onAuthErrorCheck?.();
   setStatus(classified.message);
   // Never retry auth or validation errors blindly!
   if(classified.retryable)setSaveError({message:classified.message,retry:()=>save(next,toastMsg,options)});
   toast.error(classified.message);
   return false;
  }finally{
   saveInFlightRef.current=false;
   setBusy(false);
  }
 }

 function loadLatestFromConflict(){
  const c=saveConflict;
  setSaveConflict(null);setSaveError(null);uncertainSaveRef.current=null;
  if(c?.serverPayload){
   serverPayloadRef.current=c.serverPayload;
   serverUpdatedAtRef.current=c.serverUpdatedAt;
   setData(c.serverPayload);
   toast.info('Latest cloud records loaded.');
  }else{
   setLoadAttempt(n=>n+1);
  }
 }

 async function applyMergedConflict(mergedPayload){
  const c=saveConflict;
  setSaveConflict(null);
  if(!c||!mergedPayload)return;
  await save(mergedPayload,c.toastMsg||'Merged changes saved.',{
   basePayload:c.serverPayload,
   expectedUpdatedAt:c.serverUpdatedAt
  });
 }

 async function completeSetup(preferences){
  if(!cloud||!uid||!ready||!needsSetup||busy)return;
  const requestUid=uid;
  setBusy(true);setStatus('');
  try{
   if(verifyBeforeSave){
    const sessionOutcome=await verifyBeforeSave();
    if(activeUidRef.current!==requestUid||sessionOutcome==='stale')return;
    if(!isCloudWritePermitted(sessionOutcome)){
     if(sessionOutcome==='replaced'||sessionOutcome==='expired')return;
     setStatus(formatSessionErrorCopy(sessionOutcome).message);
     return;
    }
   }
   const next=validate({...empty(),settings:{...empty().settings,...preferences}});
   const res=await saveCloudLedgerAtomic({
    client:cloud,uid,nextPayload:next,basePayload:empty(),expectedUpdatedAt:null
   });
   if(activeUidRef.current!==uid)return;
   if(res.status==='conflict'&&res.serverPayload){
    serverPayloadRef.current=res.serverPayload;
    serverUpdatedAtRef.current=res.serverUpdatedAt;
    setData(res.serverPayload);
   }else if(res.status==='saved'){
    serverPayloadRef.current=res.payload;
    serverUpdatedAtRef.current=res.updatedAt;
    setData(res.payload);
   }else{
    throw res.error||Error('Could not save your workspace preferences.');
   }
   connectivity.reportServerSuccess();
   setNeedsSetup(false);setCycleOffset(0);setPage('Dashboard');
   toast.success('Workspace ready.');
  }catch(e){setStatus(classifyError(e).message)}finally{setBusy(false)}
 }

 const distributor=data.settings.distributor||'PuVVNL';
 const customRates=data.settings.tariffOverride;const activeTariff=customRates??defaultTariff;const showSavings=!!customRates||isPuvvnl(distributor);
 const today=localDate();
 const currentCycleYear=Number(today.slice(0,4))-(Number(today.slice(5,7))<data.settings.start?1:0);
 const availableCycleYears=[currentCycleYear,currentCycleYear-1,currentCycleYear-2];
 const year=currentCycleYear-cycleOffset;
 const setYear=next=>{if(page==='Month dashboard')setPage('Monthly bills');setCycleOffset(offset=>{const requested=typeof next==='function'?next(currentCycleYear-offset):next;return Math.max(0,Math.min(2,currentCycleYear-requested))})};
 const months=cycleMonths(year,data.settings.start), rows=months.map(m=>data.bills.find(b=>b.month===m)).filter(Boolean), all=[...data.bills].sort((a,b)=>a.month.localeCompare(b.month));
 const totals=rows.reduce((a,b)=>{const c=calculate(b,data.settings);return {imp:a.imp+num(b.import),exp:a.exp+num(b.export),billable:a.billable+c.billable,amount:a.amount+num(b.amount),estimate:a.estimate+c.estimate}},{imp:0,exp:0,billable:0,amount:0,estimate:0});
 const partial=rows.filter(b=>b.provisional), hasPartial=partial.length>0;const latestOfficial=rows.filter(b=>!b.provisional).at(-1);const last=rows.at(-1), surplus=last?(last.closing===''||last.closing==null?calculate(last).closing:num(last.closing)):0;
 function previous(b){const d=new Date(b.month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);return all.find(x=>x.month===d.toISOString().slice(0,7))}

 function navigateTo(target,options={}){
  const nextHistory=target==='Utility updates'&&!!options.historyAll;
  if(target===page&&nextHistory===historyAll)return;
  if(anyPageFormDirty){setPendingNav({page:target,historyAll:nextHistory});return}
  if(target==='Monthly bills'&&page!=='Monthly bills')setBillEntryOpen(false);
  if(target!=='Month dashboard')setSelectedMonth(null);
  setHistoryAll(nextHistory);
  setPage(target);setMobileNavOpen(false);
  if(mobileNavOpen)mobileMenuButton.current?.focus({preventScroll:true});
  window.scrollTo(0,0);
 }

 function edit(b,opener,event){
  if(b.provisional){rememberEditor(opener,event);provisionalOrigin.current=captureDialogOrigin(opener||document.activeElement,event);setProvisionalMonth(b.month);setPage('Monthly bills');return}
  const nextDraft={...draftFor(b.month),...b};
  rememberEditor(opener,event);setBillEntryOpen(true);setBillEntryEditing(true);setStatus('');setPdfReview(null);setDupInfo(null);setDraft(nextDraft);setDraftBaseline(nextDraft);setPage('Monthly bills');if(page==='Month dashboard')window.scrollTo(0,0);
 }
 function reviewBillInRecords(b){
  if(!b)return;
  const targetYear=cycleYearForMonth(b.month,data.settings.start);
  if(targetYear!==null)setCycleOffset(Math.max(0,Math.min(2,currentCycleYear-targetYear)));
  setPage('Monthly bills');
  setHighlightedMonth(b.month);
 }
 function viewMonth(b){if(!b)return;setSelectedMonth(b.month);setPage('Month dashboard');window.scrollTo(0,0)}
 function backToRecords(){setBillEntryOpen(false);setSelectedMonth(null);setPage('Monthly bills');requestAnimationFrame(()=>document.querySelector('.monthly-records')?.scrollIntoView({block:'start'}))}

 async function finalizeSaveBill(b,isUpdate){
  const ok=await save({...data,bills:[...all.filter(x=>x.month!==b.month),b]},isUpdate?'Bill updated successfully.':'Bill saved successfully.');
  if(ok){
   await closeDialog(billEntryDialog.current,billEntryOrigin.current?.dialogOrigin);
   setBillEntryOpen(false);setPdfReview(null);setDupInfo(null);setConfirmReplace(null);restoreEditor();
   setYear(Number(b.month.slice(0,4))-(Number(b.month.slice(5))<data.settings.start?1:0));
  }
 }

 async function submit(e){
  e.preventDefault();
  const b={...draft};
  for(const k of ['importPrevious','importCurrent','exportPrevious','exportCurrent']){
   if(b[k]!=null&&b[k]!==''){
    if(energyReading(b[k])===null){setStatus('Meter readings must be non-negative.');return}
    b[k]=Number(b[k]);
   }
  }
  const existing=all.find(x=>x.month===b.month);
  if(existing?.provisional&&!pdfReview){setStatus('Upload the final PDF to replace provisional readings.');return}
  if(existing?.provisional&&pdfReview){
   if(!pdfReview.values.periodEnd||pdfReview.values.periodEnd<existing.readingDate){setStatus('Final bill must cover the provisional reading date.');return}
   if(energyReading(b.generation)===null){setStatus('Enter solar generation covering the final bill period before replacing provisional readings.');return}
   delete b.provisional;delete b.readingDate;
  }
  if(b.generation!==''&&b.generation!=null)b.generation=Number(b.generation);
  for(const [k] of fields)if(b[k]!=='')b[k]=Number(b[k]);
  if(existing&&!confirmReplace){
   setConfirmReplace({bill:b,existing});
   return;
  }
  await finalizeSaveBill(b,!!existing);
 }

 async function pdf(e){
  const file=e.target.files?.[0];if(!file)return;
  setBillEntryOpen(true);setBusy(true);setPdfReview(null);setDupInfo(null);setDupExpanded(true);setStatus('Reading meter rows and bill details…');
  try{
   const result=parseBillPages(await readBillPdfPages(file));
   const extracted=result.values;
   const month=extracted.month||'';
   const existing=all.find(b=>b.month===month)||null;
   const candidate={...draftFor(month),...extracted};
   const merged=mergePreservingOptional(existing,candidate,false);
   setDraft(merged);
   setDraftBaseline(draftFor(month));
   setPdfReview({...result,filename:file.name});
   const dup=detectDuplicateBill(extracted,all);
   if(dup.matchType==='unsupported'){
    setDupInfo(dup);
    setStatus('Unsupported bill layout. Please enter the bill details manually.');
   }else{
    setDupInfo(dup.duplicate?dup:null);
    setStatus(dup.duplicate?'Existing record found. Review the comparison before saving.':result.missing.length?'PDF read partially. Fill the missing fields and verify before saving.':'PDF fields extracted. Review the values and save the bill.');
   }
   setPage('Monthly bills');
   if(month){const y=cycleYearForMonth(month,data.settings.start);if(y!==null)setYear(y)}
  }catch(err){
   const isKnown=['SCANNED_PDF','PASSWORD_PDF','INVALID_PDF'].includes(err?.code);
   const msg=isKnown?err.message:classifyError(err).kind==='network'?'Could not load PDF reader. Check your connection and try again.':'Could not read this PDF. Please verify the file or enter the bill details manually.';
   setStatus(msg);toast.error(msg);
  }finally{setBusy(false);e.target.value=''}
 }

 function backup(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='electricity-bill-tracker-backup.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast.success('Report downloaded.');
 }
 async function restore(e){
  const file=e.target.files?.[0];if(!file)return;
  try{
   const imported=validate(JSON.parse(await file.text()));
   const next={...imported,settings:{...data.settings,...imported.settings}};
   if(confirm('Replace all current records and settings with this backup?'))await save(next,'Backup restored successfully.');
  }catch(err){toast.error(classifyError(err).message)}finally{e.target.value=''}
 }

 const safeSignOut=()=>onSignOut?onSignOut():signOutCurrentSession({client:cloud});
 if(cloud&&!ready&&!loadError)return <DashboardSkeleton signOut={safeSignOut}/>;
 if(cloud&&!ready)return <main className="login"><section className="panel"><div className="brand">Electricity Bill Tracker</div><h1>Could not load your dashboard</h1><p role="alert">{loadError}</p><button onClick={()=>setLoadAttempt(n=>n+1)}>Retry</button> <button className="outline" onClick={safeSignOut}>Sign out</button></section></main>;
 if(cloud&&needsSetup)return <SetupScreen onSave={completeSetup} onSignOut={safeSignOut} busy={busy} status={status}/>;

 const alerts=rows.flatMap(b=>{const prior=previous(b);return warnings(b,prior).map(w=>({month:b.month,bill:b,prior,message:w}))});
 const missingReminders=missingBillMonths(months,all,today);
 const totalAlertBadge=alerts.length+missingReminders.length;
 const nav=[['Dashboard','Dashboard','dashboard'],['Monthly bills','Monthly bills','file'],['Comparison','Bill comparison','compare'],['Alerts','Alerts','bell'],['Settings','Preferences','settings'],['Utility updates','Official updates','book']];
 const selectedBill=rows.find(b=>b.month===selectedMonth);
 const consumption=consumptionSummary(rows);
 const savings=solarSavingsSummary(rows,activeTariff);
 const mom=momComparison(rows,all);
 const cards=[{title:'Total import',value:totals.imp,desc:'From the grid',icon:'import',tone:'green',color:'#377d60',series:rows.map(b=>num(b.import))},{title:'Total export',value:totals.exp,desc:'Sent to the grid',icon:'export',tone:'gold',color:'#d69b39',series:rows.map(b=>num(b.export))},{title:'Net usage',value:round(totals.imp-totals.exp),desc:'Import minus export',icon:'compare',tone:'blue',color:'#5b87ad',series:rows.map(b=>calculate(b).net)},{title:'Surplus balance',value:surplus,desc:'Carried forward',icon:'layers',tone:'purple',color:'#9b82b7',series:rows.map(b=>b.closing===''||b.closing==null?calculate(b).closing:num(b.closing))}];
 const cycleLabel=label(months[0]).replace(monthNames[data.settings.start-1],monthNames[data.settings.start-1].slice(0,3))+' – '+label(months[11]).replace(monthNames[Number(months[11].slice(5))-1],monthNames[Number(months[11].slice(5))-1].slice(0,3));
 const addBill=(opener,event,monthOverride=null)=>{if(busy)return;const targetMonth=monthOverride||currentMonth;const fresh=draftFor(targetMonth);rememberEditor(opener||event?.currentTarget||document.activeElement,event);setBillEntryOpen(true);setBillEntryEditing(false);setStatus('');setPdfReview(null);setDupInfo(null);setDraft(fresh);setDraftBaseline(fresh);setPage('Monthly bills')};
 const cancelBill=async()=>{if(busy)return;await closeDialog(billEntryDialog.current,billEntryOrigin.current?.dialogOrigin);setBillEntryOpen(false);setStatus('');setPdfReview(null);setDupInfo(null);const fresh=draftFor(currentMonth);setDraft(fresh);setDraftBaseline(fresh);restoreEditor()};
 const formatMomVal=(m,v)=>v===null?'—':m.unit==='₹'?money(v):units(v)+' kWh';
 const formatMomPct=(m)=>{if(m.percent===null)return m.unavailableReason==='zero-previous'?'Prev. was 0':'—';if(m.percent===0)return '0% vs '+mom.previousLabel;return (m.percent>0?'↑ ':'↓ ')+Math.abs(m.percent).toLocaleString('en-IN',{maximumFractionDigits:1})+'% vs '+mom.previousLabel};

 return <div className="shell"><aside className={mobileNavOpen?"mobile-nav-open":""} onKeyDown={e=>{if(e.key==="Escape"&&mobileNavOpen){setMobileNavOpen(false);mobileMenuButton.current?.focus()}}}><div className="brand-row"><div className="brand-icon"><img src="/meter-logo.svg" alt="" aria-hidden="true"/></div><div><div className="brand"><span>Electricity</span>{' '}<span>Bill Tracker</span></div></div><div className="cycle-control mobile-header-cycle"><div className="cycle-group"><button className="outline" aria-label="Previous annual cycle" disabled={year===currentCycleYear-2} onClick={()=>setYear(y=>y-1)}>‹</button><Dropdown className="cycle-dropdown" label="Annual cycle" value={year} onChange={setYear} options={availableCycleYears.map(y=>{const m=cycleMonths(y,data.settings.start);return {value:y,label:monthNames[Number(m[0].slice(5))-1].slice(0,3)+' '+m[0].slice(0,4)+' – '+monthNames[Number(m[11].slice(5))-1].slice(0,3)+' '+m[11].slice(0,4)}})}/><button className="outline" aria-label="Next annual cycle" disabled={year===currentCycleYear} onClick={()=>setYear(y=>y+1)}>›</button></div></div><button ref={mobileMenuButton} type="button" className="outline mobile-menu-toggle" aria-expanded={mobileNavOpen} aria-controls="ledger-mobile-panel" aria-label={mobileNavOpen?"Close navigation":"Open navigation"} onClick={()=>setMobileNavOpen(v=>!v)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={mobileNavOpen?"M6 6l12 12M18 6L6 18":"M4 6h16M4 12h16M4 18h16"}/></svg></button></div>{mobileNavOpen&&<div className="mobile-nav-backdrop" aria-hidden="true" onClick={()=>{setMobileNavOpen(false);mobileMenuButton.current?.focus()}}/>}<div className="ledger-nav-panel" id="ledger-mobile-panel" ref={mobileNavPanel}><nav id="ledger-navigation" aria-label="Main navigation">{nav.map(([n,title,icon],i)=><React.Fragment key={n}>{(i===0||i===4)&&<div className="nav-heading">{i===0?'Workspace':'Management'}</div>}<button className={page===n||(n==='Monthly bills'&&page==='Month dashboard')?'active':''} aria-current={page===n||(n==="Monthly bills"&&page==="Month dashboard")?"page":undefined} onClick={()=>navigateTo(n)}><Icon name={icon}/><span>{title}</span>{n==='Alerts'&&totalAlertBadge>0&&<b className="alert-count">{totalAlertBadge}</b>}</button></React.Fragment>)}</nav><div className="storage" id="ledger-storage"><div className="utility-card"><div className="icon-box green"><Icon name="bolt"/></div><div><b>{distributor}</b><small>Distribution utility</small></div></div>{cloud&&session?<button type="button" className="profile profile-button" onClick={e=>{accountOrigin.current=captureDialogOrigin(e.currentTarget,e);setMobileNavOpen(false);setAccountOpen(true)}} aria-haspopup="dialog" aria-label="Open account settings"><div className="avatar">{initials(displayName(session.user)||'Personal workspace')}</div><div className="profile-copy"><b>{displayName(session.user)||'Personal workspace'}</b><small>{displayName(session.user)?'Private cloud storage':'Set your display name'}</small></div><Icon name="settings" size={17}/></button>:<div className="profile"><div className="avatar">EBT</div><div><b>Personal workspace</b><small>Local storage</small></div></div>}{cloud&&<button className="signout" onClick={safeSignOut}>Sign out</button>}</div></div></aside><div className="workspace">
  {connectivity.offline&&<div className="connectivity-banner is-offline" role="status" aria-live="polite">You&apos;re offline. Your changes haven&apos;t been saved yet.</div>}
  {!connectivity.offline&&connectivity.serverUnreachable&&<div className="connectivity-banner is-unreachable" role="alert">Unable to reach the server. Viewing your last loaded data.{saveError&&<button type="button" className="outline connectivity-banner-retry" disabled={busy} onClick={saveError.retry}>Retry</button>}</div>}
  {!connectivity.offline&&!connectivity.serverUnreachable&&connectivity.justReconnected&&<div className="connectivity-banner is-online" role="status" aria-live="polite">You&apos;re back online. You can now save your changes.{saveError&&<button type="button" className="outline connectivity-banner-retry" disabled={busy} onClick={saveError.retry}>Retry save</button>}</div>}
  <header className={'topbar'+(page==='Dashboard'?' dashboard-topbar':page==='Monthly bills'?' monthly-bills-topbar':'')}><div className="breadcrumbs"><b>{page==='Month dashboard'?(selectedBill?marked(selectedBill)+' dashboard':'Monthly dashboard'):nav.find(x=>x[0]===page)?.[1]||page}</b></div><div className="toolbar"><div className="cycle-control"><div className="cycle-group"><button className="outline" aria-label="Previous annual cycle" disabled={year===currentCycleYear-2} onClick={()=>setYear(y=>y-1)}><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none"><path d="m12.5 5-5 5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button><Dropdown className="cycle-dropdown" label="Annual cycle" icon="calendar" value={year} onChange={setYear} options={availableCycleYears.map(y=>{const m=cycleMonths(y,data.settings.start);return {value:y,label:monthNames[Number(m[0].slice(5))-1].slice(0,3)+' '+m[0].slice(0,4)+' – '+monthNames[Number(m[11].slice(5))-1].slice(0,3)+' '+m[11].slice(0,4)}})}/><button className="outline" aria-label="Next annual cycle" disabled={year===currentCycleYear} onClick={()=>setYear(y=>y+1)}><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none"><path d="m7.5 5 5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button></div></div>{(page==='Monthly bills'||page==='Settings')&&<button className="outline" onClick={()=>navigateTo('Settings')}><Icon name="settings" size={17}/> Edit cycle</button>}{page==='Monthly bills'&&<><button className="outline" disabled={busy} onClick={e=>{addBill(e.currentTarget,e);pdfInput.current?.click()}}><Icon name="upload" size={17}/> Upload PDF</button><input ref={pdfInput} hidden type="file" accept="application/pdf" onChange={pdf}/><button onClick={e=>addBill(e.currentTarget,e)}><Icon name="plus" size={17}/> Add bill</button></>}</div></header>
  <main className="content">
   {sessionWarning&&cloud&&<div className="session-warning-banner" role="alert"><span>Your session is about to expire. Please continue your session to avoid losing unsaved changes.</span><div className="session-warning-actions"><button type="button" onClick={onContinueSession}>Continue session</button><button type="button" className="outline" onClick={safeSignOut}>Sign out</button></div></div>}
   {saveError&&!billEntryOpen&&!provisionalMonth&&!accountOpen&&<div className="retry-banner" role="alert"><span>{saveError.message}</span><div className="retry-banner-actions"><button type="button" disabled={busy} onClick={saveError.retry}>Retry</button><button type="button" className="outline" onClick={()=>setSaveError(null)}>Cancel</button></div></div>}
   {!billEntryOpen&&status&&status!=='Saved successfully'&&<div aria-live="polite" className="status visible">{status}</div>}
   <ChunkErrorBoundary key={page}>
   <div className="page-motion" key={page}>{page==='Dashboard'&&<><section className="hero"><HeroArt/><div className="hero-copy"><div className="eyebrow"><Icon name="sun" size={18}/> SOLAR NET METERING</div><h1>Energy overview</h1><p>Your {distributor} solar connection at a glance.</p><div className="hero-tags"><span><Icon name="bolt" size={15}/> {units(data.settings.solarCapacity??defaultInstallation.solarCapacity)} kW connection</span><span><Icon name="pin" size={15}/> {data.settings.location??defaultInstallation.location}</span></div></div></section>
   {!rows.length?<section className="panel"><EmptyState kind="dashboard" title="No electricity bills recorded yet." description="Open Monthly bills to add your first bill or import a PDF for this annual cycle." actionLabel="Go to Monthly bills" actionVariant="primary" onAction={()=>navigateTo('Monthly bills')}/></section>:<>
   <div className="section-heading"><h2>Energy snapshot</h2><span>{rows.length} of 12 months recorded{hasPartial?'*':''}</span></div>
   <div className="cards" key={year+":"+data.settings.start}>{cards.map(c=><DashboardMetric key={c.title}><div className="metric-label"><span className={'icon-box '+c.tone}><Icon name={c.icon}/></span>{c.title}</div><div className="metric-value"><AnimatedNumber metricKey={'dashboard:'+c.title} value={c.value} format={units}/> <small>kWh{hasPartial?'*':''}</small></div><div className="metric-bottom"><span>{c.desc}</span><Spark key={cycleLabel+':'+c.title} values={c.series} color={c.color}/></div></DashboardMetric>)}</div>
   {mom.available&&<section className="panel mom-strip" aria-label="Previous month comparison"><div className="mom-head"><h2>Month-over-month</h2><span>{mom.currentLabel} vs {mom.previousLabel} (final bills)</span></div><div className="mom-grid">{mom.metrics.map(m=><div className="mom-chip" key={m.key} title={`${m.label}: ${mom.currentLabel} (${formatMomVal(m,m.current)}) vs ${mom.previousLabel} (${formatMomVal(m,m.previous)})`}><span className="mom-chip-label">{m.label}</span><span className="mom-chip-val">{formatMomVal(m,m.current)}</span><span className={'mom-chip-delta '+m.tone}>{formatMomPct(m)}</span></div>)}</div></section>}
   <div className={"solar-summary-grid"+(showSavings?" has-savings":"")}><section className="panel consumption-panel"><div className="panel-heading"><div><h2>Household electricity consumption</h2><p className="muted">Calculated from grid import + solar generation − grid export</p></div><span className="icon-box green"><Icon name="bolt"/></span></div><div className="consumption-summary"><div className="consumption-total"><span>Total consumption{consumption.count<12?' (recorded months)':''}</span><strong>{consumption.total===null?'—':<AnimatedNumber metricKey="dashboard:consumption" value={consumption.total} format={units}/>} <small>kWh{hasPartial?'*':''}</small></strong><p className="muted">{consumption.count} of {rows.length} saved bills included</p></div><div className="consumption-coverage"><span>Annual cycle coverage · {consumption.count}/12 months</span><CoverageProgress key={cycleLabel} count={consumption.count}/><p className="muted">{consumption.count===0?'Add solar generation to a monthly bill to calculate household consumption.':consumption.count<12?'Partial total · missing months excluded.':'All 12 months are included.'}</p></div></div><ConsumptionBreakdown months={months} rows={rows} consumption={consumption} cycleLabel={cycleLabel} onView={viewMonth}/></section>{showSavings&&<section className="panel solar-savings-panel"><div className="panel-heading"><div><h2>Estimated solar savings</h2><p className="muted">Energy charges avoided · {cycleLabel}{customRates?' · Custom tariff':''}</p></div><span className="icon-box green" aria-hidden="true">₹</span></div><div className="savings-overview"><div><span className="muted">Total energy savings</span><div className="latest-amount">{savings.total===null?'—':<><AnimatedNumber metricKey="dashboard:savings" value={savings.total} format={money}/>{hasPartial?'*':''}</>}</div><p className="muted">{savings.count} of {rows.length} bills · {savings.count}/12 months covered</p></div><div><span className="muted">{last?marked(last)+' savings':'Latest month'}</span><div className="savings-month-value">{last&&savings.months.at(-1)?.result?money(savings.months.at(-1).result.savings):'—'}</div><p className="muted">{savings.estimated?savings.estimated+' month(s) use estimated charges.':'Reported charges where available.'}</p></div></div><SavingsBreakdown months={months} savings={savings} cycleLabel={cycleLabel} rows={rows}/></section>}</div>
   <div className="dashboard-grid"><section className="panel energy-panel"><div className="panel-heading"><div><h2>Energy flow</h2><p className="muted">Monthly grid imports and solar exports</p></div><Dropdown className="chart-dropdown" label="Chart range" value={range} onChange={setRange} options={['Full cycle','Recorded months'].map(v=>({value:v,label:v}))}/></div><EnergyChart key={year+":"+data.settings.start+":"+range} months={months} rows={rows} range={range}/><div className="legend"><span><i/> Import</span><span><i/> Export</span><span className="no-bill-key">– No bill</span></div></section><section className="panel latest-panel"><div className="panel-heading"><div><h2>Latest bill</h2><p className="muted">{latestOfficial?marked(latestOfficial):'No final bill recorded'}</p></div><span className="icon-box green"><Icon name="file"/></span></div><div className="latest-amount">{latestOfficial&&latestOfficial.amount!==''&&latestOfficial.amount!=null?<AnimatedNumber metricKey="dashboard:latest-bill" value={Number(latestOfficial.amount)} format={money}/>:'—'}</div><p className="muted">Recorded bill amount</p><dl><div><dt>Demand charges</dt><dd>{latestOfficial?money(num(latestOfficial.demand)):'—'}</dd></div><div><dt>Subsidy</dt><dd>{latestOfficial?money(num(latestOfficial.subsidy)):'—'}</dd></div><div><dt>Estimated bill</dt><dd>{latestOfficial?money(calculate(latestOfficial,data.settings).estimate):'—'}</dd></div></dl><button className="bill-detail-button full" aria-haspopup={latestOfficial?'dialog':undefined} onClick={e=>{if(latestOfficial){billSummaryOrigin.current=captureDialogOrigin(e.currentTarget,e);setBillSummary(latestOfficial)}else navigateTo('Monthly bills')}}><Icon name="file" size={16}/>{latestOfficial?'View bill details':'Go to Monthly bills'}</button></section></div>
   <section className="panel recent-bills"><div className="panel-heading"><div><h2>Recent bills</h2><p className="muted">Your latest monthly billing records</p></div><button className="outline" onClick={()=>navigateTo('Monthly bills')}>View all bills</button></div><div className="scroll"><table><thead><tr>{['Billing month','Import (kWh)','Export (kWh)','Net (kWh)','Consumption (kWh)','Bill amount','Bill check',''].map((h,i)=><th key={i}>{h}</th>)}</tr></thead><tbody>{[...rows].reverse().slice(0,3).map(b=>{const issues=warnings(b,previous(b));const hasCharges=b.amount!==''&&b.amount!=null;const difference=hasCharges?Math.abs(num(b.amount)-calculate(b,data.settings).estimate):null;const match=difference!==null&&difference<=.02&&!issues.length;return <tr key={b.month}><td><span className="recent-month"><Icon name="calendar" size={15}/>{monthNames[Number(b.month.slice(5))-1].slice(0,3)} {b.month.slice(0,4)}{b.provisional?'*':''}</span></td><td>{units(b.import)}</td><td>{units(b.export)}</td><td>{units(calculate(b).net)}</td><td>{householdConsumption(b)===null?'—':units(householdConsumption(b))}</td><td className="recent-amount">{hasCharges?money(b.amount):'—'}</td><td><span className={'check-badge '+(match?'matched':difference===null&&!issues.length?'pending':'check-needed')} title={issues.join('; ')|| (difference===null?'No bill amount recorded':'Estimated vs recorded bill difference: '+money(difference))}>{b.provisional?'Provisional':match?'✓ Matched':difference===null&&!issues.length?'Not checked':'Review'}</span></td><td><button className="icon-action" aria-label={'View '+marked(b)+' bill'} aria-haspopup="dialog" onClick={e=>{billSummaryOrigin.current=captureDialogOrigin(e.currentTarget,e);setBillSummary(b)}}><Icon name="file" size={16}/></button></td></tr>})}</tbody></table></div></section>
   {hasPartial&&partial.map(b=><p key={b.month} className="muted monthly-provisional-note">{partialNote(b)}</p>)}</>}</>}
   {page!=='Dashboard'&&page!=='Month dashboard'&&<div className="page-intro"><h1>{nav.find(x=>x[0]===page)?.[1]}</h1></div>}
   {page==='Month dashboard'&&(selectedBill?<MonthDashboard bill={selectedBill} rows={rows} settings={data.settings} distributor={distributor} previous={previous} onSelect={viewMonth} onBack={backToRecords} onEdit={edit} onSelectAlert={setSelectedAlert}/>:<section className="panel"><EmptyState kind="bills" title="Bill not available." description="This billing month may not exist in the selected annual cycle." actionLabel="Back to monthly bills" onAction={backToRecords}/></section>)}
   {page==='Alerts'&&(!alerts.length&&!missingReminders.length?<section className="panel"><EmptyState kind="alerts" title="Everything looks good. No issues found." description="No reconciliation mismatches or missing bills in the selected annual cycle."/></section>:<>
    {missingReminders.length>0&&<section className="panel"><div className="alerts-section-head"><h2>Missing bill reminders</h2><span className="reminder-count-badge">{missingReminders.length} {missingReminders.length===1?'month':'months'}</span></div><ul className="alerts-list">{missingReminders.map(r=><li key={r.month} className="reminder-row"><div className="reminder-row-text"><b>{r.label}</b> — {r.message}{r.provisional&&r.readingDate&&<small>Provisional readings saved as of {r.readingDate}.</small>}</div><button type="button" className="outline" onClick={e=>addBill(e.currentTarget,e,r.month)}>Add bill</button></li>)}</ul></section>}
    <section className="panel"><div className="alerts-section-head"><h2>Reconciliation alerts</h2>{alerts.length>0&&<span className="alert-count">{alerts.length}</span>}</div>{alerts.length?<ul className="alerts-list">{alerts.map((a,i)=><li key={a.month+':'+a.message+':'+i}><button type="button" className="alert-row" aria-haspopup="dialog" onClick={e=>setSelectedAlert({bill:a.bill,prior:a.prior,message:a.message,origin:captureDialogOrigin(e.currentTarget,e)})}><span className="alert-row-text"><b>{label(a.month)}:</b> {a.message}</span><svg className="alert-row-chevron" width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m7.5 5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></button></li>)}</ul>:<p className="muted">No detected reconciliation mismatches in the selected annual cycle.</p>}</section>
   </>)}
   {page==='Monthly bills'&&<><section className="panel current-readings-panel"><div className="panel-heading"><div><div className="current-readings-title"><h2>Current month readings</h2>{all.filter(b=>b.provisional).map(b=><span key={b.month} className="muted">{marked(b)}</span>)}</div><p className="muted">{all.some(b=>b.month===currentMonth&&!b.provisional)?"A final record already exists for this month.":"Track energy before the official bill arrives."}</p></div>
   <button type="button" disabled={busy||all.some(b=>b.month===currentMonth&&!b.provisional)} onClick={e=>{rememberEditor(e.currentTarget,e);provisionalOrigin.current=captureDialogOrigin(e.currentTarget,e);setProvisionalMonth(currentMonth)}}>Update readings</button></div></section>
   <section className="panel bill-entry-panel"><div className="bill-entry-heading"><div><h2>Bill entry</h2><p className="muted">Add a bill or import its PDF.</p></div><button ref={billEntryButton} type="button" aria-haspopup="dialog" aria-expanded={billEntryOpen} aria-controls={billEntryOpen?"bill-entry-dialog":undefined} disabled={busy} onClick={e=>addBill(e.currentTarget,e)}><Icon name="plus" size={17}/> Add New Bill</button></div></section>
   {billEntryOpen&&<BillEntryDialog dialogRef={billEntryDialog} busy={busy} status={status} editing={billEntryEditing} dirty={billEntryDirty} origin={billEntryOrigin.current?.dialogOrigin} onDismiss={cancelBill}><div className="bill-entry-fields"><label className="upload">Import PDF (review required)<input type="file" accept="application/pdf" disabled={busy} onChange={pdf}/></label>
    {dupInfo&&<div className="dup-warning-box" role="alert"><span className={'dup-type-badge'+(dupInfo.matchType==='different_consumer'?' is-different':dupInfo.matchType==='provisional'?' is-provisional':'')}>{{exact:'Exact duplicate',revised:'Revised electricity bill',possible:'Possible duplicate',provisional:'Existing provisional reading',different_consumer:'Different consumer or connection',unsupported:'Unsupported or unreadable PDF'}[dupInfo.matchType]||'Possible duplicate'}</span><h3>{dupInfo.matchType==='unsupported'?'Could not extract bill details':dupInfo.matchType==='different_consumer'?'Different consumer detected':'Bill already exists'}</h3><p>{dupInfo.reasons?.join(' ')||(dupInfo.matchType==='provisional'?'Provisional readings exist for this month. Importing will replace them after confirmation.':dupInfo.matchType==='exact'?'An identical bill for this month has already been recorded.':'A bill for this month has already been recorded.')}</p>{dupInfo.differences?.length>0&&dupExpanded&&<table className="dup-diff-table"><thead><tr><th>Field</th><th>Existing</th><th>Imported</th></tr></thead><tbody>{dupInfo.differences.slice(0,10).map(d=>{const fmtDiff=v=>v===null||v===undefined||v===''?'—':(d.key==='billNumber'||d.key==='consumerNumber'?String(v):units(v));return <tr key={d.key}><td>{d.label}</td><td>{fmtDiff(d.existing)}</td><td>{fmtDiff(d.imported)}</td></tr>})}</tbody></table>}<div className="dup-warning-actions">{dupInfo.existing&&<button type="button" className="secondary" onClick={()=>{const target=dupInfo.existing;cancelBill().then(()=>reviewBillInRecords(target))}}>Review existing bill</button>}{dupInfo.differences?.length>0&&<button type="button" className="outline" onClick={()=>setDupExpanded(v=>!v)}>{dupExpanded?'Hide imported changes':'Review imported changes'}</button>}{dupInfo.matchType!=='unsupported'&&<button type="button" className="outline" onClick={()=>setDupInfo(null)}>Confirm replacement</button>}<button type="button" className="outline" onClick={cancelBill}>Cancel</button></div></div>}
   {pdfReview&&<div className="pdf-review" style={{background:'#f0f7f0',border:'1px solid #c9dfcc',borderRadius:12,padding:16,margin:'16px 0'}}><h3>PDF extraction review · {pdfReview.filename}</h3><p><b>{9-pdfReview.missing.length} of 9</b> main fields detected. Nothing is saved until you confirm.</p>{pdfReview.values.periodStart&&<p>Meter period: <b>{pdfReview.values.periodStart} → {pdfReview.values.periodEnd}</b>{pdfReview.values.issueMonth&&<> · Printed bill month: <b>{pdfReview.values.issueMonth}</b></>}</p>}{pdfReview.missing.length>0&&<p className="warning">Missing: {pdfReview.missing.map(k=>k==='month'?'Consumption month':fields.find(f=>f[0]===k)?.[1]||k).join(', ')}</p>}{pdfReview.issues.map((msg,i)=><p key={i} className="warning">{msg}</p>)}<div className="grid">{[['energyCharges','Energy charges (₹)'],['electricityDuty','Electricity duty (₹)'],['fppa','FPPA adjustment (₹)'],['miscCharges','Miscellaneous charges (₹)'],['progressiveSubsidy','Progressive subsidy (₹; informational)'],['connectionType','Connection type'],['arrears','Previous dues (₹)'],['payable','Total payable (₹)'],['netBilled','Reported net billed units (kWh)'],['billedDemand','Billed demand (kW)'],['powerFactor','Power factor']].filter(([k])=>pdfReview.values[k]!==undefined).map(([k,t])=><div key={k}><small className="muted">{t}</small><div><b>{pdfReview.values[k]}</b></div></div>)}</div><p className="muted">KWH and KWHE consumption are taken from the meter table, not the six-month history. The current bill amount excludes previous dues. Check the draft against the PDF.</p></div>}
   <form onSubmit={submit}><fieldset className="bill-dialog-fieldset" disabled={busy}><div className="grid"><label>Bill month<input type="month" required value={draft.month} onChange={e=>setDraft({...draft,month:e.target.value})}/></label>{fields.map(([k,t])=><label key={k}>{t}<input type="number" step="0.01" required={['import','export','opening'].includes(k)||!!pdfReview} value={draft[k]} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></label>)}{[['importPrevious','Opening import meter reading'],['importCurrent','Closing import meter reading'],['exportPrevious','Opening export meter reading'],['exportCurrent','Closing export meter reading']].map(([k,t])=><label key={k}>{t} <span className="optional-label">Optional</span><input type="number" min="0" step="any" value={draft[k]??''} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></label>)}<label>Solar generation (kWh) <span className="optional-label">Optional</span><input type="number" min="0" step="0.01" value={draft.generation??''} placeholder="Enter inverter generation" onChange={e=>setDraft({...draft,generation:e.target.value})}/></label><label>Meter type<input value={draft.meter} onChange={e=>setDraft({...draft,meter:e.target.value})}/></label></div><label>Notes<textarea value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label><div className="consumption-preview"><div><b>Calculated household consumption</b><p className="muted">Import + generation − export · use the same billing period</p></div><strong>{householdConsumption(draft)===null?'—':units(householdConsumption(draft))+' kWh'}</strong></div>{draft.generation!==''&&draft.generation!=null&&householdConsumption(draft)===null&&<p className="warning">Check that import, export and generation are entered correctly. Export should not exceed generation for a solar-only system without storage.</p>}<p>Expected closing: {units(calculate(draft).closing)} kWh · Estimated charges: {money(calculate(draft,data.settings).estimate)}</p>
   {saveError&&<div className="retry-banner" role="alert"><span>{saveError.message}</span><div className="retry-banner-actions"><button type="submit" disabled={busy}>Retry</button><button type="button" className="outline" onClick={()=>setSaveError(null)}>Cancel</button></div></div>}
   <div className="bill-dialog-actions"><button disabled={busy} aria-busy={busy||undefined}>{busy?<><span className="btn-spinner" aria-hidden="true"/>Saving…</>:'Save bill'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setStatus('');setPdfReview(null);setDupInfo(null);const f=draftFor(currentMonth);setDraft(f)}}>Clear</button><button type="button" className="outline bill-entry-cancel" disabled={busy} onClick={cancelBill}>Cancel</button></div></fieldset></form></div></BillEntryDialog>}
   <MonthlyRecords key={cycleLabel} rows={rows} months={months} settings={data.settings} distributor={distributor} cycleLabel={cycleLabel} previous={previous} onEdit={edit} onAdd={e=>addBill(e?.currentTarget,e)} onView={viewMonth} busy={busy} highlightedMonth={highlightedMonth} onClearHighlight={()=>setHighlightedMonth(null)} onDelete={b=>save({...data,bills:all.filter(x=>x.month!==b.month)},'Bill deleted successfully.')}/>{all.filter(b=>b.provisional).map(b=><p key={b.month} className="muted monthly-provisional-note">{partialNote(b)}</p>)}</>}
   {page==='Comparison'&&rows.some(b=>b.provisional)&&<p className="muted">Provisional readings are excluded from final bill comparisons until the PDF is saved.</p>}
   {page==='Comparison'&&<Suspense fallback={<div className="lazy-fallback" role="status">Loading bill comparison…</div>}><BillComparison key={year+':'+data.settings.start} bills={rows.filter(b=>!b.provisional)} cycle={months} Dropdown={Dropdown} Icon={Icon} onEdit={edit} onAdd={e=>addBill(e?.currentTarget,e)}/></Suspense>}
   {page==='Utility updates'&&<Suspense fallback={<div className="lazy-fallback" role="status">Loading official updates…</div>}><OfficialUpdatesFeed Icon={Icon} showAll={historyAll} onShowAllChange={setHistoryAll}/></Suspense>}
   {page==='Settings'&&<><section className="panel"><h2>Settlement scenario</h2><div className="latest-amount">{money(surplus*num(data.settings.payout))}{hasPartial?'*':''}</div><p className="muted">Illustrative value of latest recorded surplus for {cycleLabel} at your configured payout rate; not a guaranteed payment.</p></section>
   <BillingPreferencesForm settings={data.settings} distributor={distributor} busy={busy} onDirtyChange={setDirtyPrefs} onSave={values=>save({...data,settings:{...data.settings,...values}},'Preferences saved.')}/>
   <TariffPreferences key={JSON.stringify(customRates)} customRates={customRates} busy={busy} hasDefault={isPuvvnl(distributor)} onDirtyChange={setDirtyTariff} onSave={tariffOverride=>save({...data,settings:{...data.settings,tariffOverride}},'Preferences saved.')}/>
   {showSavings&&<section className="panel puvvnl-tariff"><div className="panel-heading"><div><h2>{customRates?'Custom Electricity Tariff Rates':'PuVVNL Urban Domestic Electricity Rates'}</h2><p className="muted">{customRates?'Custom rates saved in Preferences':'Reference tariff schedule for urban domestic connections'}</p></div><span className="icon-box green"><Icon name="bolt"/></span></div><div className="scroll"><table><thead><tr><th>Monthly consumption</th><th>Energy rate</th></tr></thead><tbody>{[['0 to 150 units','₹'+activeTariff.slab1.toFixed(2)+' per unit'],['151 to 300 units','₹'+activeTariff.slab2.toFixed(2)+' per unit'],['Above 300 units','₹'+activeTariff.slab3.toFixed(2)+' per unit'],['Fixed charge',money(activeTariff.fixed)+' per kW per month']].map(([name,rate])=><tr key={name}><td>{name}</td><td><b>{rate}</b></td></tr>)}</tbody></table></div><p className="muted" style={{margin:'14px 0 0',lineHeight:1.6}}>{!customRates&&"Reference supplied by the website maintainer. Effective date and official tariff applicability have not been independently verified."} Energy rates are used only to estimate solar savings; they do not change your configured energy or settlement rates, demand charges, or saved bills. The fixed charge is shown for reference only.</p></section>}
   <section className="panel"><h2>Backup and restore</h2><button onClick={backup}>Export JSON</button><label className="upload">Restore JSON backup<input type="file" accept=".json,application/json" disabled={busy} onChange={restore}/></label></section>{hasPartial&&partial.map(b=><p key={b.month} className="muted monthly-provisional-note">{partialNote(b)}</p>)}</>}
   </div>
   </ChunkErrorBoundary>
   {billSummary&&<BillSummaryDialog key={billSummary.month} bill={billSummary} origin={billSummaryOrigin.current} onClose={()=>setBillSummary(null)}/>}
   {selectedAlert&&<AlertDetailDialog key={selectedAlert.bill.month+':'+selectedAlert.message} {...selectedAlert} exists={all.some(b=>b.month===selectedAlert.bill.month)} onClose={()=>setSelectedAlert(null)} onReview={reviewBillInRecords} onEditBill={b=>edit(b)}/>}
   {provisionalMonth&&<ProvisionalDialog key={provisionalMonth} month={provisionalMonth} prior={previous({month:provisionalMonth})?.provisional?null:previous({month:provisionalMonth})} existing={all.find(b=>b.month===provisionalMonth&&b.provisional)} busy={busy} origin={provisionalOrigin.current} onClose={()=>{setProvisionalMonth(null);if(billEntryOrigin.current)restoreEditor()}} onSave={async b=>{if(all.some(x=>x.month===b.month&&!x.provisional)){setStatus('A final bill already exists.');return false}const ok=await save({...data,bills:[...all.filter(x=>x.month!==b.month),b]},'Provisional readings saved.');if(ok)setYear(Number(b.month.slice(0,4))-(Number(b.month.slice(5))<data.settings.start?1:0));return ok}}/>}
   {confirmReplace&&<ConfirmDialog title="Replace existing bill?" message={'A record for '+marked(confirmReplace.existing)+' already exists. Confirm replacing it with the submitted values?'} confirmLabel="Replace bill" cancelLabel="Keep editing" confirmTone="danger" onCancel={()=>setConfirmReplace(null)} onConfirm={()=>{const b=confirmReplace.bill;setConfirmReplace(null);finalizeSaveBill(b,true)}}/>}
   {saveConflict&&<ConflictDialog conflict={saveConflict} busy={busy} onLoadLatest={loadLatestFromConflict} onApplyMerged={applyMergedConflict} onKeepEditing={()=>setSaveConflict(null)}/>}
   {pendingNav&&<ConfirmDialog title="Discard changes?" message="You have unsaved changes. Leaving now will discard them." confirmLabel="Discard changes" cancelLabel="Keep editing" confirmTone="danger" onCancel={()=>setPendingNav(null)} onConfirm={()=>{const target=typeof pendingNav==='string'?{page:pendingNav,historyAll:false}:pendingNav;setPendingNav(null);setDirtyPrefs(false);setDirtyTariff(false);if(target.page!=='Month dashboard')setSelectedMonth(null);setHistoryAll(target.page==='Utility updates'&&!!target.historyAll);setPage(target.page);setMobileNavOpen(false);window.scrollTo(0,0)}}/>}
   <footer>Electricity Bill Tracker{APP_VERSION&&<> <button type="button" className="footer-version-link" aria-label={`View release history for version ${formatAppVersion(APP_VERSION)}`} title="View complete release history" onClick={()=>navigateTo('Utility updates',{historyAll:true})}>{formatAppVersion(APP_VERSION)}</button></>} · Estimates only. Verify settlement and tariff terms against official utility bills.</footer>
  </main>
 </div>
 {cloud&&session&&accountOpen&&<Suspense fallback={null}><AccountDialog session={session} cloud={cloud} authMessage={authMessage} settings={data.settings} origin={accountOrigin.current} onDirtyChange={setDirtyAccount} onSavePreferences={values=>save({...data,settings:{...data.settings,...values}},'')} onClose={()=>setAccountOpen(false)}/></Suspense>}
 <BackToTop hidden={mobileNavOpen}/>
 </div>
}
// Exclude query strings and fragments (including authentication links) from analytics.
const sanitizeAnalyticsEvent=event=>{try{const url=new URL(event.url,location.origin);url.search='';url.hash='';return {...event,url:url.href}}catch{return null}};
createRoot(document.getElementById('root')).render(<><App/><Analytics beforeSend={sanitizeAnalyticsEvent}/></>);
