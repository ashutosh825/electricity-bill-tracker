import React,{useEffect,useState} from 'react';
import {motionDisabled} from './motion.js';

export function DashboardSkeleton({signOut,status}){
 const label=status||(signOut?'Loading dashboard…':'Checking session…');
 return <main className="shell loading-shell" aria-busy="true">
  <aside aria-hidden="true">
   <div className="skeleton-brand-row"><div className="skeleton skeleton-logo"/><div className="skeleton brand-placeholder"/></div>
   {Array.from({length:6},(_,i)=><div className="skeleton nav-placeholder" key={i}/>)}
   <div className="skeleton-sidebar-foot"><div className="skeleton skeleton-utility"/><div className="skeleton skeleton-profile"/></div>
  </aside>
  <div className="workspace">
   <header className="topbar skeleton-topbar">
    <strong className="skeleton-status" role="status" aria-live="polite">{label}</strong>
    <div className="skeleton skeleton-cycle-pill" aria-hidden="true"/>
    {signOut&&<button type="button" className="outline" onClick={signOut}>Sign out</button>}
   </header>
   <div className="content skeleton-content" aria-hidden="true">
    <div className="skeleton hero-placeholder">
     <div className="skeleton-hero-lines">
      <div className="skeleton sk-eyebrow"/>
      <div className="skeleton sk-hero-title"/>
      <div className="skeleton sk-hero-sub"/>
      <div className="skeleton-hero-tags"><div className="skeleton sk-tag"/><div className="skeleton sk-tag"/></div>
     </div>
    </div>
    <div className="skeleton-heading-row"><div className="skeleton title-placeholder"/><div className="skeleton sk-meta"/></div>
    <div className="cards">{[0,1,2,3].map(i=><div key={i} className="skeleton-card"><div className="skeleton-card-head"><div className="skeleton sk-icon"/><div className="skeleton sk-label"/></div><div className="skeleton sk-value"/><div className="skeleton sk-desc"/></div>)}</div>
    <div className="summary-placeholders"><div className="skeleton"/><div className="skeleton"/></div>
    <div className="skeleton-dash-grid"><div className="skeleton chart-placeholder"/><div className="skeleton latest-placeholder"/></div>
    <div className="skeleton recent-placeholder"/>
   </div>
  </div>
 </main>
}

export function useRecordFilter(){
 const [requested,select]=useState('all');
 const [filter,display]=useState('all');
 const [changed,markChanged]=useState(false);
 useEffect(()=>{
  if(requested===filter)return;
  const finish=()=>{markChanged(true);display(requested)};
  if(motionDisabled()){finish();return}
  const timer=setTimeout(finish,95);
  return ()=>clearTimeout(timer);
 },[requested,filter]);
 return {filter,requested,select,phase:requested!==filter?'rows-out':changed?'rows-in':''};
}
