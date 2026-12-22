// Keep native dialog modality until the exit animation and backdrop finish.
const pendingClosures=new WeakMap();
export function closeDialog(dialog){
 if(!dialog?.open)return Promise.resolve();
 if(pendingClosures.has(dialog))return pendingClosures.get(dialog);
 if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){dialog.close();return Promise.resolve()}
 const previousInert=dialog.inert;
 dialog.dataset.closing='';
 dialog.inert=true;
 const pending=new Promise(resolve=>{
  setTimeout(()=>{
   try{if(dialog.open)dialog.close()}finally{dialog.inert=previousInert;delete dialog.dataset.closing;pendingClosures.delete(dialog);resolve()}
  },200);
 });
 pendingClosures.set(dialog,pending);
 return pending;
}
