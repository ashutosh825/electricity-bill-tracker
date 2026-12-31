import React,{useState} from 'react';
import {billMetrics,difference,metrics,choosePair,chartDomain,comparisonBills} from './comparison.js';
import {monthNames} from './ledger.js';
import EmptyState from './EmptyState.jsx';
import './BillComparison.css';

const formatNumber=n=>n.toLocaleString('en-IN',{maximumFractionDigits:2});
const fmt=(n,unit)=>n===null||n===undefined?'—':unit==='₹'?new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n):formatNumber(n)+' '+unit;
const monthLabel=m=>monthNames[Number(m.slice(5))-1]+' '+m.slice(0,4);
const shortMonth=m=>monthNames[Number(m.slice(5))-1].slice(0,3)+' '+m.slice(0,4);
const signed=(v,unit)=>v===null?'—':(v>0?'+':v<0?'−':'')+fmt(Math.abs(v),unit);
const percent=p=>p===null?'—':(p>0?'+':p<0?'−':'')+formatNumber(Math.abs(p))+'%';
const tone=d=>d===null||d===0?'neutral':d>0?'up':'down';

function BillMonthPicker({label,value,onChange,months,Icon}){
 const [open,setOpen]=useState(false),[year,setYear]=useState(null);
 const root=React.useRef(null),trigger=React.useRef(null),menu=React.useRef(null);
 const id=React.useId();
 const years=[...new Set(months.map(m=>m.slice(0,4)))];
 const items=year?months.filter(m=>m.startsWith(year)):years;
 const selected=year?value:value.slice(0,4);
 const itemLabel=item=>year?monthNames[Number(item.slice(5))-1]:item;

 React.useEffect(()=>{
  if(!open)return;
  function outside(e){if(!root.current.contains(e.target))setOpen(false)}
  document.addEventListener('pointerdown',outside);
  return ()=>document.removeEventListener('pointerdown',outside);
 },[open]);

 function show(nextYear=null,focusItem=null){
  setYear(nextYear);
  setOpen(true);
  setFocusKey(focusItem);
 }
 const [focusKey,setFocusKey]=useState(null);
 React.useLayoutEffect(()=>{
  if(!open)return;
  const choices=[...menu.current.querySelectorAll('[data-choice]')];
  const target=choices.find(el=>el.dataset.choice===(focusKey||selected))||choices[0];
  target?.focus();
 },[open,year,focusKey,selected]);

 function close(){setOpen(false);trigger.current.focus()}
 function keys(e){
  const buttons=[...menu.current.querySelectorAll('button')];
  const index=buttons.indexOf(e.target);
  let next;
  switch(e.key){
   case 'Escape':e.preventDefault();close();return;
   case 'Tab':close();return;
   case 'ArrowLeft':case 'Backspace':if(year){e.preventDefault();show(null,year)}return;
   case 'ArrowRight':if(!year){e.preventDefault();show(e.target.dataset.choice)}return;
   case 'ArrowDown':next=(index+1)%buttons.length;break;
   case 'ArrowUp':next=(index+buttons.length-1)%buttons.length;break;
   case 'Home':next=year?1:0;break;
   case 'End':next=buttons.length-1;break;
   default:{
    if(e.key.length!==1||e.key===' '||e.ctrlKey||e.altKey||e.metaKey)return;
    const match=[...buttons.slice(index+1),...buttons.slice(0,index+1)].find(b=>b.dataset.choice&&b.textContent.toLowerCase().startsWith(e.key.toLowerCase()));
    match?.focus();return;
   }
  }
  e.preventDefault();buttons[next].focus();
 }
 return <div className="dropdown cmp-bill-picker" ref={root} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
  <button ref={trigger} type="button" className={'dropdown-trigger'+(open?' is-open':'')} aria-label={label+': '+monthLabel(value)} aria-haspopup="menu" aria-expanded={open} aria-controls={open?id:undefined}
   onClick={()=>open?close():show()} onKeyDown={e=>{
    if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
     e.preventDefault();show(null,e.key==='Home'?years[0]:e.key==='End'?years.at(-1):null);
    }
   }}>
   <Icon name="calendar" size={16}/><span className="dropdown-value">{monthLabel(value)}</span>
   <svg className="dropdown-chevron" width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
  </button>
  {open&&<div className="dropdown-menu" id={id} role="menu" aria-label={label+': '+(year||'Choose year')} ref={menu} onKeyDown={keys}>
   {year?<button type="button" className="dropdown-option cmp-year-heading" role="menuitem" tabIndex={-1} aria-label="Back to years" onClick={()=>show(null,year)}><span>← Back</span>{year}</button>:<div className="cmp-year-heading">Choose year</div>}
   {items.map(item=><button key={item} type="button" role="menuitemradio" aria-checked={item===selected} tabIndex={-1} data-choice={item}
    className={'dropdown-option'+(item===selected?' is-selected':'')} onClick={()=>{if(!year)show(item);else{onChange(item);close()}}}>
    <span>{itemLabel(item)}</span><span aria-hidden="true">{item===selected?'✓ ':''}{!year?'›':''}</span>
   </button>)}
  </div>}
 </div>;
}

function CompareChart({title,subtitle,items,a,b,am,bm}){
 const [visible,setVisible]=useState([true,true]);
 const values=items.flatMap(m=>[visible[0]?am[m.key]:null,visible[1]?bm[m.key]:null]);
 const [min,max]=chartDomain(values),span=max-min,zero=-min/span*100;
 function toggle(i){setVisible(v=>v[i]&&!v[1-i]?v:v.map((x,j)=>j===i?!x:x))}
 return <section className="panel cmp-chart"><h2>{title}</h2><p className="muted">{subtitle}</p><div className="cmp-legend">{[a,b].map((m,i)=><button key={i} type="button" aria-pressed={visible[i]} className={'cmp-legend-item '+(!visible[i]?'is-muted':'')} onClick={()=>toggle(i)}><i className={'cmp-swatch series-'+i}/>{shortMonth(m)}</button>)}</div><div className="cmp-axis" aria-hidden="true"><span>{fmt(min,items[0].unit)}</span><span>{fmt(max,items[0].unit)}</span></div><div className="cmp-chart-rows">{items.map(m=><div className="cmp-bar-group" key={m.key}><div className="cmp-bar-title">{m.label}</div>{[am[m.key],bm[m.key]].map((v,i)=>visible[i]&&<div key={i} className="cmp-bar-row" title={monthLabel(i?b:a)+': '+fmt(v,m.unit)}><div className="cmp-track"><span className="cmp-zero" style={{left:zero+'%'}}/>{v!==null&&<span className={'cmp-bar series-'+i} style={{left:Math.min(zero,(v-min)/span*100)+'%',width:Math.abs(v)/span*100+'%',transformOrigin:v<0?'right':'left'}}/>}</div><span className="cmp-bar-value">{fmt(v,m.unit)}</span></div>)}</div>)}</div><p className="cmp-note">Click a month in the legend to show or hide its series. Bars use a shared scale; negative values extend left of zero.</p></section>
}

function Trend({bills,a,b,onChoose,Dropdown}){
 const choices=metrics.filter(m=>['import','export','net','closing','amount'].includes(m.key));
 const [metric,setMetric]=useState('amount');
 const m=choices.find(x=>x.key===metric);
 const points=bills.map(bill=>({month:bill.month,v:billMetrics(bill)[metric]}));
 const [lo,hi]=chartDomain(points.map(p=>p.v)),span=hi-lo;
 const zero=hi/span*100;
 return <section className="panel cmp-trend"><div className="panel-heading"><div><h2>Historical context</h2><p className="muted">Recorded months in the selected cycle · select a bar to change the comparison month.</p></div><Dropdown className="cmp-trend-select" label="Historical metric" value={metric} onChange={setMetric} options={choices.map(x=>({value:x.key,label:x.label}))}/></div><div className="cmp-trend-scroll"><div className="cmp-trend-grid" style={{gridTemplateColumns:'repeat('+points.length+',minmax(58px,1fr))'}}>{points.map(p=>{const active=p.month===a||p.month===b;const position=p.v===null?zero:(hi-p.v)/span*100;return <button type="button" className={'cmp-trend-point '+(active?'selected':'')} key={p.month} onClick={()=>onChoose(p.month)} title={monthLabel(p.month)+': '+fmt(p.v,m.unit)} aria-label={'Compare '+monthLabel(p.month)+', '+fmt(p.v,m.unit)}><span className="cmp-trend-value">{p.v===null?'—':formatNumber(p.v)}</span><span className="cmp-trend-plot"><i className="cmp-trend-zero" style={{top:zero+'%'}}/>{p.v!==null&&<i className={'cmp-trend-bar '+(p.month===a?'series-0':p.month===b?'series-1':'')} style={{top:Math.min(zero,position)+'%',height:Math.abs(zero-position)+'%'}}/>}</span><small>{shortMonth(p.month)}</small></button>})}</div></div><p className="cmp-note">Values in {m.unit}. Missing records are not estimated; the chart includes saved months only.</p></section>
}

export default function BillComparison({bills,cycle,Dropdown,Icon,onEdit,onAdd}){
 const [initialA,initialB]=choosePair(bills,cycle);
 const [selectedA,setA]=useState(initialA),[selectedB,setB]=useState(initialB);
 const sorted=comparisonBills(bills,cycle);
 const a=sorted.find(x=>x.month===selectedA)||sorted.find(x=>x.month===initialA);
 const b=sorted.find(x=>x.month===selectedB)||sorted.find(x=>x.month===initialB);
 if(sorted.length<2)return <section className="panel"><EmptyState kind="compare" title="Record at least two bills in this cycle to compare them." description="Add final monthly bills in Monthly bills to compare energy, surplus and charges side by side." actionLabel="Add a bill" onAction={onAdd} actionVariant="primary"/></section>;
 const am=billMetrics(a),bm=billMetrics(b),same=a.month===b.month;
 const months=[...new Set(sorted.map(x=>x.month))].reverse();
 const energy=metrics.filter(x=>x.group==='energy'),charges=metrics.filter(x=>x.group==='charges');
 const tableMetrics=metrics.filter(x=>x.group!=='extra'||am[x.key]!==null||bm[x.key]!==null);
 const cards=['import','export','net','amount'].map(k=>metrics.find(x=>x.key===k));
 const insights=cards.filter(m=>am[m.key]!==null&&bm[m.key]!==null).map(m=>{const {delta,percent:p}=difference(am[m.key],bm[m.key]);return {key:m.key,text:delta===0?m.label+' stayed the same.':m.label+' was '+fmt(Math.abs(delta),m.unit)+' '+(delta>0?'higher':'lower')+' in '+shortMonth(b.month)+' than '+shortMonth(a.month)+(p===null?'':' ('+formatNumber(Math.abs(p))+'%)')+'.'}});
 return <div className="cmp-workspace"><section className="panel cmp-controls"><div className="panel-heading"><div><h2>Compare any two months</h2><p className="muted">Choose from your saved final bills in the selected annual cycle.</p></div><span className="official-label"><Icon name="compare" size={16}/> Side by side</span></div>
  <div className="cmp-picker">
   <div className="dropdown-field"><span><i className="cmp-swatch series-0"/> Base month</span>
    <BillMonthPicker label="Base month" Icon={Icon} value={a.month} onChange={setA} months={months}/>
   </div>
   <button className="outline cmp-swap" type="button" title="Swap months" aria-label="Swap comparison months" onClick={()=>{setA(b.month);setB(a.month)}}><Icon name="compare"/></button>
   <div className="dropdown-field"><span><i className="cmp-swatch series-1"/> Comparison month</span>
    <BillMonthPicker label="Comparison month" Icon={Icon} value={b.month} onChange={setB} months={months}/>
   </div>
  </div>
  <div className="cmp-presets"><button className="outline" onClick={()=>{setA(initialA);setB(initialB)}}>Latest two in cycle</button><button className="outline" onClick={()=>{setA(sorted[0].month);setB(sorted.at(-1).month)}}>Earliest vs latest</button></div>{same&&<p className="warning">Both selections refer to the same month. Select another month for a meaningful comparison.</p>}</section><div className="cards cmp-cards" key={a.month+':'+b.month}>{cards.map(m=>{const d=difference(am[m.key],bm[m.key]);return <article key={m.key}><div className="metric-label"><span className="icon-box green"><Icon name={m.key==='import'?'import':m.key==='export'?'export':m.key==='net'?'compare':'file'}/></span>{m.label}</div><div className="cmp-card-value">{fmt(bm[m.key],m.unit)}</div><p className="cmp-card-base">Base: {fmt(am[m.key],m.unit)}</p><div className={'cmp-change '+tone(d.delta)}>{signed(d.delta,m.unit)} {d.percent!==null&&<span>({percent(d.percent)})</span>}</div></article>})}</div><div className="cmp-chart-grid" key={'charts'+a.month+':'+b.month}><CompareChart title="Energy & surplus" subtitle="Grid import, solar export, net usage and balances (kWh)" items={energy} a={a.month} b={b.month} am={am} bm={bm}/><CompareChart title="Bill & charge comparison" subtitle="Actual recorded bill and charges (₹); values are not additive." items={charges} a={a.month} b={b.month} am={am} bm={bm}/></div><section className="panel cmp-insights"><h2>What changed?</h2>{insights.length?<div className="cmp-insight-grid">{insights.map(x=><p key={x.key}><Icon name="compare" size={16}/>{x.text}</p>)}</div>:<p className="muted">Not enough recorded values for a change summary.</p>}<p className="cmp-note">These are measured differences, not explanations of their cause. Grid import is not total household consumption; solar export is not total solar generation.</p></section><section className="panel cmp-table"><div className="panel-heading"><div><h2>Detailed bill comparison</h2><p className="muted">Absolute and percentage changes from the base month.</p></div></div><div className="scroll"><table><thead><tr><th>Metric</th><th><i className="cmp-swatch series-0"/> {shortMonth(a.month)}</th><th><i className="cmp-swatch series-1"/> {shortMonth(b.month)}</th><th>Change (B − A)</th><th>Change %</th></tr></thead><tbody>{tableMetrics.map(m=>{const d=difference(am[m.key],bm[m.key]);return <tr key={m.key}><td>{m.label}{m.detail&&<small className="cmp-table-detail">{m.detail}</small>}</td><td>{fmt(am[m.key],m.unit)}</td><td>{fmt(bm[m.key],m.unit)}</td><td className={'cmp-delta '+tone(d.delta)}>{signed(d.delta,m.unit)}</td><td>{percent(d.percent)}</td></tr>})}</tbody></table></div><div className="cmp-table-footer"><p className="cmp-note">— means unavailable or percentage not applicable (base ≤ 0). Closing surplus is the reported value; billable energy is an estimate.</p><div><button className="outline" onClick={e=>onEdit(a,e.currentTarget,e)}>View base bill</button> <button className="outline" onClick={e=>onEdit(b,e.currentTarget,e)}>View comparison bill</button></div></div></section><Trend bills={sorted} a={a.month} b={b.month} onChoose={setB} Dropdown={Dropdown}/></div>
}
