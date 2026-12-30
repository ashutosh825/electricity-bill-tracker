export function motionDisabled(){
 return globalThis.document?.documentElement?.dataset.motion==='off'||
  !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// Only cache the boolean locally so returning users see the right loading state.
export function cachedMotion(uid){
 try{return localStorage.getItem('ebt-motion:'+uid)!=='off'}catch{return true}
}
export function applyMotion(uid,enabled,ready){
 const mode=enabled?'on':'off';
 document.documentElement.dataset.motion=mode;
 if(ready&&uid){
  try{localStorage.setItem('ebt-motion:'+uid,mode)}catch{/* Storage may be restricted. */}
 }
}
