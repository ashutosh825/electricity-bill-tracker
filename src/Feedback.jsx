import React,{useEffect,useState} from 'react';
import {motionDisabled} from './motion.js';

export function DashboardSkeleton({signOut,status}){
 const label=status||(signOut?'Loading dashboard…':'Checking session…');
 return <main className="shell loading-shell">
  <aside aria-hidden="true"><div className="skeleton brand-placeholder"/>{Array.from({length:6},(_,i)=><div className="skeleton nav-placeholder" key={i}/>)}</aside>
  <div className="workspace">
   <header className="topbar"><strong role="status" aria-live="polite">{label}</strong>{signOut&&<button type="button" className="outline" onClick={signOut}>Sign out</button>}</header>
   <div className="content skeleton-content" aria-hidden="true">
    <div className="skeleton hero-placeholder"/>
    <div className="skeleton title-placeholder"/>
    <div className="cards">{[0,1,2,3].map(i=><div key={i} className="skeleton metric-placeholder"/>)}</div>
    <div className="summary-placeholders"><div className="skeleton"/><div className="skeleton"/></div>
    <div className="skeleton chart-placeholder"/>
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
