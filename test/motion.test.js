import test from 'node:test';
import assert from 'node:assert/strict';
import {applyMotion,cachedMotion,motionDisabled} from '../src/motion.js';
import {closeDialog} from '../src/dialogMotion.js';
import {validatePreferences} from '../src/ledger.js';

test('legacy preferences work, animation overrides require a boolean',()=>{
 for(const settings of [{},{animations:true},{animations:false}])assert.equal(validatePreferences(settings),settings);
 assert.throws(()=>validatePreferences({animations:'false'}),/animation preference/);
});
test('account-specific motion, device override and instant dialog close',async()=>{
 const cache=new Map();
 globalThis.localStorage={setItem:(k,v)=>cache.set(k,v),getItem:k=>cache.get(k)};
 globalThis.document={documentElement:{dataset:{}}};
 try{
  applyMotion('a',false,true);
  assert.equal(cachedMotion('a'),false);
  assert.equal(cachedMotion('b'),true);
  const modal={open:true,close(){this.open=false}};
  const pending=closeDialog(modal);
  assert.equal(modal.open,false);
  await pending;
  applyMotion('b',true,true);
  assert.equal(motionDisabled(),false);
  globalThis.matchMedia=()=>({matches:true});
  assert.equal(motionDisabled(),true);
 }finally{delete globalThis.localStorage;delete globalThis.document;delete globalThis.matchMedia}
});
