import {energyReading} from './ledger.js';

export function provisionalMinimumErrors(form,existing){
 const minima={
  importCurrent:Math.max(energyReading(form.importPrevious)??0,energyReading(existing?.importCurrent)??0),
  exportCurrent:Math.max(energyReading(form.exportPrevious)??0,energyReading(existing?.exportCurrent)??0),
  generation:energyReading(existing?.generation)??0
 };
 const errors={};
 for(const [key,min] of Object.entries(minima)){
  const value=form[key];
  if(value!=null&&value!==''&&Number(value)<min)errors[key]=min;
 }
 return errors;
}
