import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseTops} from '../lib/tops.mjs';
import {mergeEvents} from '../lib/catalog-merge.mjs';

test('imports dated listings and preserves the in-app player when teams use aliases',()=>{
  const article = '<article><h2>Coventry City x Ipswich Town &#8211; Ao Vivo &#8211; 01/12/2026 &#8211; 17h00</h2><a class="lnk-blk" href="/assistir/coventry-ipswich/"></a></article>';
  const {events} = parseTops(article+article,{now:Date.parse('2026-12-01T20:01:00Z')});
  assert.equal(events.length,1);
  assert.equal(events[0].status,'live');
  const original = {...events[0],id:'existing',source:'embedtv',teams:{home:{name:'Coventry'},away:{name:'Ipswich'}},tops_url:null,embeds:[{embed_url:'https://example.org/player'}]};
  const [merged,...rest] = mergeEvents([],[original,...events]);
  assert.equal(rest.length,0);
  assert.equal(merged.embeds.length,1);
  assert.deepEqual(merged.sources,['embedtv','tops']);
  assert.equal(merged.tops_url,'https://canaistops.site/assistir/coventry-ipswich/');
});
test('checks only the first server and skips a same-origin-only player',async()=>{
  const {firstTopsPlayer}=await import('../lib/tops.mjs');
  const page='https://canaistops.site/assistir/fixture/';
  const first='https://canaistops.site/?trembed=0&trid=7';
  const detail=[first,first.replace('=0','=1')].map(url=>'<div class="op-srv" data-src="'+btoa(url)+'"></div>').join('');
  for (const blocked of [true,false]) {
    const urls=[];
    const embed=await firstTopsPlayer(page,async url=>{
      urls.push(url);
      return new Response(url===page?detail:'Player',{headers:blocked?{'Content-Security-Policy':"frame-ancestors 'self'"}:{}});
    });
    assert.deepEqual(urls,[page,first]);
    assert.equal(embed?.embed_url||null,blocked?null:first);
  }
});
