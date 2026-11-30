import test from 'node:test';import assert from 'node:assert/strict';
import {waitForEventStart} from '../public/event-start.js';
test('waits until the event time, releases once at the exact boundary, then stops',()=>{
 let now=999,tick,starts=0,stops=0;
 waitForEventStart(1000,()=>starts++,{now:()=>now,every:fn=>{tick=fn;return 7;},stop:id=>{assert.equal(id,7);stops++;}});
 tick();assert.equal(starts,0);now=1000;tick();tick();assert.equal(starts,1);assert.equal(stops,1);
});
test('closing or manually opening the player cancels automatic replacement',()=>{
 let tick,starts=0;
 const cancel=waitForEventStart(1000,()=>starts++,{now:()=>2000,every:fn=>{tick=fn;return 1;},stop:()=>{}});
 cancel();tick();assert.equal(starts,0);
});
test('releases after a background tab wakes past the scheduled time',()=>{
 let now=0,tick,starts=0;
 waitForEventStart(1000,()=>starts++,{now:()=>now,every:fn=>{tick=fn;return 1;},stop:()=>{}});
 now=300000;tick();assert.equal(starts,1);
});
