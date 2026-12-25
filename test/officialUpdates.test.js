import test from 'node:test';
import assert from 'node:assert/strict';
import {recentOfficialUpdates,nextOfficialUpdateLimit} from '../src/officialUpdates.js';
test('only newest ten updates are displayed, preserving tie order and source',()=>{
 const items=Array.from({length:12},(_,i)=>({id:i,date:'2026-12-'+String(i+1).padStart(2,'0')}));
 items.push({id:'second',date:'2026-12-12'});
 const latest=recentOfficialUpdates(items);
 assert.equal(latest.length,10);
 assert.deepEqual(latest.slice(0,2).map(x=>x.id),[11,'second']);
 assert.equal(items.length,13);
 assert.deepEqual(recentOfficialUpdates(items.slice(0,2)).map(x=>x.id),[1,0]);
});
test('updates expand from three to six to ten and collapse',()=>{
 assert.equal(nextOfficialUpdateLimit(3),6);
 assert.equal(nextOfficialUpdateLimit(6),10);
 assert.equal(nextOfficialUpdateLimit(10),3);
 assert.equal(nextOfficialUpdateLimit(3,5),5);
 assert.equal(nextOfficialUpdateLimit(5,5),3);
});
