import {distributorNames} from './billParser.js';

export const otherDistributor='__other__';
export function distributorSelection(name=''){
 const value=String(name??'').trim();
 return distributorNames.includes(value)?{choice:value,other:''}:value?{choice:otherDistributor,other:value}:{choice:'',other:''};
}
export function selectedDistributor(selection){
 return (selection.choice===otherDistributor?selection.other:selection.choice).trim();
}
