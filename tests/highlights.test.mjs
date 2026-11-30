import test from 'node:test';import assert from 'node:assert/strict';import {selectHighlights} from '../public/catalog-ui.js';
const match=(id,status,start_timestamp,popular=false)=>({id,status,start_timestamp,popular,category:'Futebol',teams:{home:{name:'A'},away:{name:'B'}}});
test('selects three distinct events, prioritizing live and upcoming games',()=>{
  const events=[match('old','finished',1),match('later','upcoming',8),match('live','live',4),match('next','upcoming',6),match('next','upcoming',6)];
  assert.deepEqual(selectHighlights(events).map(x=>x.id),['live','next','later']);
});
test('prioritizes the nearest kickoff and does not invent missing fixtures',()=>{
  const items=[match('normal','upcoming',4),match('featured','upcoming',9,true)];assert.deepEqual(selectHighlights(items).map(x=>x.id),['normal','featured']);assert.equal(selectHighlights([]).length,0);
});

test('replaces a finished highlight with the next available game on refresh',()=>{
 const first=[match('a','live',1),match('b','upcoming',2),match('c','upcoming',3),match('d','upcoming',4)];
 assert.deepEqual(selectHighlights(first).map(x=>x.id),['a','b','c']);
 first[0].status='finished';
 assert.deepEqual(selectHighlights(first).map(x=>x.id),['b','c','d']);
});
test('never fills empty highlight slots with finished, cancelled or postponed events',()=>{
 const items=[match('a','finished',1),match('b','cancelled',2),match('c','postponed',3),match('d','upcoming',4)];
 assert.deepEqual(selectHighlights(items).map(x=>x.id),['d']);
 assert.deepEqual(selectHighlights([match('old','finished',1)]),[]);
});
