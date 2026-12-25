// Rearm only when an element is completely outside the viewport. The entry
// threshold prevents tiny movements at the viewport edge from replaying motion.
export function observeViewportMotion(target,onChange,Observer=globalThis.IntersectionObserver,threshold=0.2){
 if(!target||typeof Observer!=='function'){
  onChange(true);
  return ()=>{};
 }
 let visible=false;
 let disposed=false;
 const observer=new Observer(entries=>{
  if(disposed)return;
  for(const entry of entries){
   if(entry.target!==target)continue;
   if(!entry.isIntersecting||entry.intersectionRatio===0){
    if(visible){visible=false;onChange(false)}
   }else if(!visible&&entry.intersectionRatio>=threshold){
    visible=true;onChange(true);
   }
  }
 },{threshold:[0,threshold]});
 observer.observe(target);
 return ()=>{disposed=true;observer.disconnect()};
}
