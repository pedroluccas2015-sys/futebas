import test from 'node:test';
import assert from 'node:assert/strict';
import {createCatalogService,normalize,REFRESH_MS} from '../lib/catalog.mjs';
const event={id:'test-match',title:'Time A x Time B',embeds:[{provider:'Canal',embed_url:'https://example.com/player'}]};
const ok=data=>new Response(JSON.stringify({success:true,data}),{headers:{'Content-Type':'application/json'}});

test('fetches fresh data and deduplicates requests within five minutes',async()=>{
  let calls=0, now=Date.parse('2026-10-18T03:00:00Z');
  const get=createCatalogService({includeEmbedTV:false,clock:()=>now,fetcher:async()=>{calls++;return ok([event]);}});
  const [a,b]=await Promise.all([get(),get()]);
  assert.equal(calls,2); assert.equal(a.stale,false); assert.equal(b.sports.data[0].kind,'event');
  await get(); assert.equal(calls,2);
  now+=REFRESH_MS+1;await get();assert.equal(calls,4);
});
test('accepts an empty fresh agenda without reviving old events',async()=>{
  const get=createCatalogService({includeEmbedTV:false,fetcher:async()=>ok([])});const result=await get();
  assert.deepEqual(result.sports.data,[]);assert.equal(result.stale,false);assert.ok(result.sports.updated_at);
});
test('marks cached data stale on upstream failure and expires it after 24h',async()=>{
  let now=Date.parse('2026-10-18T03:00:00Z'),fail=false;
  const get=createCatalogService({includeEmbedTV:false,clock:()=>now,fetcher:async()=>{if(fail)throw Error('DNS');return ok([event]);}});
  const fresh=await get(); fail=true;now+=REFRESH_MS+1;
  const stale=await get();assert.equal(stale.stale,true);assert.equal(stale.sports.updated_at,fresh.sports.updated_at);assert.equal(stale.sports.data.length,1);
  now+=86400000;const expired=await get();assert.equal(expired.sports.updated_at,null);assert.equal(expired.sports.data.length,0);
});
test('cold upstream failure is unavailable, never a successful mock response',async()=>{
  const get=createCatalogService({includeEmbedTV:false,fetcher:async()=>new Response('',{status:503})});const r=await get();
  assert.equal(r.stale,true);assert.equal(r.channels.updated_at,null);assert.match(r.channels.error,/503/);
});
test('normalizes numeric ids and rejects non-HTTPS embeds and malformed results',()=>{
  const [r]=normalize([{id:2,name:'TV',embeds:[{embed_url:'javascript:alert(1)'},{embed_url:'https://example.com/ok'}]}],'channel');
  assert.equal(r.id,'2');assert.equal(r.embeds.length,1);assert.throws(()=>normalize({},'event'));
});
