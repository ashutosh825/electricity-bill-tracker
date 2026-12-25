import React,{useLayoutEffect,useRef,useState} from 'react';

// Measure the actual wrapped text together with the inline control at this width.
export default function UpdateDescription({text}){
 const [expanded,setExpanded]=useState(false),[preview,setPreview]=useState(text);
 const measure=useRef(null),sample=useRef(null),more=useRef(null);
 const id=React.useId();
 useLayoutEffect(()=>{
  const box=measure.current,content=sample.current,control=more.current;
  const words=text.split(/\s+/);
  let width=-1,active=true;
  function fit(force=false){
   if(!active||!box.clientWidth||(!force&&width===box.clientWidth))return;
   width=box.clientWidth;
   const height=2*parseFloat(getComputedStyle(box).lineHeight)+0.5;
   content.textContent=text;control.hidden=true;
   if(box.getBoundingClientRect().height<=height){setPreview(text);return}
   control.hidden=false;
   let lo=0,hi=words.length-1;
   while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    content.textContent=words.slice(0,mid).join(' ');
    if(box.getBoundingClientRect().height<=height)lo=mid;else hi=mid-1;
   }
   setPreview(words.slice(0,lo).join(' '));
  }
  fit(true);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>fit()):null;
  observer?.observe(box);
  window.addEventListener('resize',fit);
  document.fonts?.ready.then(()=>fit(true));
  return()=>{active=false;observer?.disconnect();window.removeEventListener('resize',fit)};
 },[text]);
 const truncated=preview!==text;
 return <div className="update-description">
  <p id={id}>{expanded?text:preview}{truncated&&<> <button type="button" className="update-text-toggle" aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)}>{expanded?'Show less':'… more'}</button></>}</p>
  <p ref={measure} className="update-description-measure" aria-hidden="true"><span ref={sample}/>{' '}<span ref={more} className="update-text-toggle">… more</span></p>
 </div>
}
