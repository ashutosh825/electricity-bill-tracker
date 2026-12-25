import React,{useState} from 'react';
import {distributorNames} from './billParser.js';
import {distributorSelection,selectedDistributor,otherDistributor} from './distributors.js';

// Native select provides keyboard type-to-find and the platform's mobile picker.
export default function DistributorPicker({selection,defaultValue='',onChange,disabled=false,name,label='Electricity distributor'}){
 const [local,setLocal]=useState(()=>distributorSelection(defaultValue));
 const value=selection??local;
 function update(next){if(selection===undefined)setLocal(next);onChange?.(next)}
 return <div className="distributor-picker">
  {name&&<input type="hidden" name={name} value={selectedDistributor(value)}/>}
  <label>{label}<select value={value.choice} required disabled={disabled} onChange={e=>update({...value,choice:e.target.value})}>
   <option value="" disabled>Choose a distributor</option>
   {distributorNames.map(n=><option key={n} value={n}>{n}</option>)}
   <option value={otherDistributor}>Other</option>
  </select></label>
  {value.choice===otherDistributor&&<label>Distributor name<input value={value.other} onChange={e=>update({...value,other:e.target.value})} required pattern=".*\S.*" maxLength={120} disabled={disabled} placeholder="Enter your distributor"/></label>}
 </div>
}
