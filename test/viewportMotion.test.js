import test from 'node:test';
import assert from 'node:assert/strict';
import {observeViewportMotion} from '../src/viewportMotion.js';

test('replays on each viewport re-entry only after fully leaving view',()=>{
 const target={},changes=[];
 let observer,disconnected=false;
 class FakeObserver{
  constructor(callback,options){this.callback=callback;observer=this;assert.deepEqual(options.threshold,[0,0.2])}
  observe(element){assert.equal(element,target)}
  disconnect(){disconnected=true}
  emit(ratio,intersecting=ratio>0){this.callback([{target,isIntersecting:intersecting,intersectionRatio:ratio}])}
 }
 const stop=observeViewportMotion(target,value=>changes.push(value),FakeObserver);
 observer.emit(0);
 observer.emit(0.05);
 observer.emit(0.3);
 observer.emit(0.1);
 observer.emit(0.4);
 assert.deepEqual(changes,[true]);
 observer.emit(0,false);
 observer.emit(0.1);
 observer.emit(0.2);
 observer.emit(0,true);
 observer.emit(0.8);
 assert.deepEqual(changes,[true,false,true,false,true]);
 stop();
 observer.emit(0);
 assert.equal(disconnected,true);
 assert.deepEqual(changes,[true,false,true,false,true]);
});

test('missing intersection observer displays content rather than hiding it',()=>{
 const changes=[];
 const stop=observeViewportMotion({},value=>changes.push(value),null);
 assert.deepEqual(changes,[true]);
 stop();
});
