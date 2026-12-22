import test from 'node:test';
import assert from 'node:assert/strict';
import {closeDialog} from '../src/dialogMotion.js';
function mockDialog(){return {open:true,inert:false,dataset:{},calls:0,close(){this.open=false;this.calls++}}}
test('animated close keeps dialog modal until exit finishes and coalesces requests',async()=>{
 const d=mockDialog();const pending=closeDialog(d);
 assert.equal(d.open,true);assert.equal(d.inert,true);assert.equal(d.dataset.closing,'');
 assert.equal(closeDialog(d),pending);await pending;
 assert.equal(d.open,false);assert.equal(d.calls,1);assert.equal(d.inert,false);assert.equal(d.dataset.closing,undefined);
});
test('reduced motion closes immediately',async()=>{
 const prev=globalThis.matchMedia;globalThis.matchMedia=()=>({matches:true});
 try{const d=mockDialog();const result=closeDialog(d);assert.equal(d.open,false);await result;assert.equal(d.calls,1)}finally{if(prev)globalThis.matchMedia=prev;else delete globalThis.matchMedia}
});
test('missing or closed dialog is a no-op',async()=>{await closeDialog(null);const d=mockDialog();d.open=false;await closeDialog(d);assert.equal(d.calls,0)});
