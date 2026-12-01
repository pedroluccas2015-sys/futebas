import test from 'node:test';import assert from 'node:assert/strict';
import {parseEmbedTV,scheduledTime,excludedChannel,createEmbedTVService} from '../lib/embedtv.mjs';
import {mergeChannels,mergeEvents} from '../lib/catalog-merge.mjs';
import {createCatalogService,SOURCE} from '../lib/catalog.mjs';
const now=Date.parse('2026-10-26T02:00:00Z');
const card=(id,name)=>`<article data-id="${id}" data-busca="${name}"><img src="https://images.example.com/${id}.prev.png"><img src="https://images.example.com/${id}.png"><input value="//ww0.embedtv.cc/${id}"></article>`;
const section=(name,content)=>`<section><h2><span>${name}</span></h2>${content}</section>`;
const event=`<article data-id="tnt" data-busca="MLS Los Angeles FC Los Angeles Galaxy"><span><svg></svg>Hoje · 22:00</span><span><span>MLS</span></span><div><img src="https://images.example.com/lafc.png"><span>Los Angeles FC</span></div><span>vs</span><div><img src="https://images.example.com/galaxy.png"><span>Los Angeles Galaxy</span></div><input value="//ww0.embedtv.cc/tnt"></article>`;
const html=section('Eventos',event)+section('Esportes',card('espn','Espn')+card('pt11','PT - Canal 11'))+section('Abertos',card('globosp','Globo SP'))+section('Variedades',card('espn','Espn'))+section('A Fazenda 18',card('afazenda','A Fazenda 18 - 1'))+section('Portugal',card('sporttv','Sport TV 1'));

test('imports events and all permitted streams and filters Portugal even outside its category',()=>{
 const parsed=parseEmbedTV(html,{now});assert.equal(parsed.excluded_count,3);assert.equal(parsed.channels.length,3);assert.equal(new Set(parsed.channels.map(c=>c.id)).size,2);
 assert.ok(parsed.channels.every(c=>!excludedChannel(c)));assert.equal(parsed.events[0].title,'Los Angeles FC x Los Angeles Galaxy');assert.equal(parsed.events[0].competition,'MLS');assert.equal(parsed.events[0].start_time,'2026-10-25T22:00:00-03:00');assert.equal(parsed.events[0].embeds[0].embed_url,'https://ww0.embedtv.cc/tnt');assert.equal(parsed.events[0].status,'live');assert.equal(parsed.events[0].status_inferred,true);
});
test('converts midnight and tomorrow using Brasília calendar',()=>{
 assert.equal(scheduledTime('Hoje · 22:00',now),'2026-10-25T22:00:00-03:00');assert.equal(scheduledTime('Amanhã · 01:00',now),'2026-10-26T01:00:00-03:00');assert.equal(scheduledTime('26/10 · 18:30',now),'2026-10-26T18:30:00-03:00');
});
test('repeated channels and regional Globo options become server choices without duplicate cards',()=>{
 const added=parseEmbedTV(html+section('Abertos',card('globorj','Globo RJ')),{now});
 const merged=mergeChannels([{id:'globo',name:'Globo',category:'Canais Abertos',embeds:[{provider:'Globo Rio',embed_url:'https://rdcanais.org/globorj'}]}],added.channels);
 assert.equal(merged.length,2);const globo=merged.find(c=>c.id==='globo');assert.equal(globo.embeds.length,3);assert.ok(globo.embeds.some(e=>e.provider==='EmbedTV · Globo SP'));assert.equal(merged.find(c=>c.name==='Espn').embeds.length,1);
});
test('merges the same match across title aliases and preserves authoritative status',()=>{
 const added=parseEmbedTV(html,{now}).events;
 const old=[{id:'lafc-galaxy',title:'LAFC x LA Galaxy',status:'upcoming',start_timestamp:added[0].start_timestamp,embeds:[{provider:'TNT',embed_url:'https://esportesembed.org/lafc-1'}]}];
 const merged=mergeEvents(old,added);assert.equal(merged.length,1);assert.equal(merged[0].id,'lafc-galaxy');assert.equal(merged[0].status,'upcoming');assert.equal(merged[0].embeds.length,2);assert.ok(merged[0].teams.home.logo);
 const other=parseEmbedTV(html,{now}).events.map(e=>({...e,start_timestamp:e.start_timestamp+86400}));assert.equal(mergeEvents(old,other).length,2);
});
test('supports non-football and single-title events without dropping the catalog',()=>{
 const body=section('Eventos','<article data-id="f1" data-busca="Fórmula 1 · GP do México"><span>Hoje · 17:00</span><span>Fórmula 1</span><input value="//ww0.embedtv.cc/f1"></article>');
 const parsed=parseEmbedTV(body,{now});assert.equal(parsed.events.length,1);assert.equal(parsed.events[0].category,'Automobilismo');assert.equal(parsed.events[0].teams,null);
});
test('retains previous EmbedTV data on a transient outage instead of clearing servers',async()=>{
 let time=now,fail=false;const get=createEmbedTVService({clock:()=>time,fetcher:async()=>{if(fail)throw Error('offline');return new Response(html);}});
 const a=await get();time+=61000;fail=true;const b=await get();assert.equal(b.stale,true);assert.equal(b.updated_at,a.updated_at);assert.equal(b.channels.length,a.channels.length);
});
test('combined catalog preserves its base when EmbedTV is unavailable, then adds its streams on recovery',async()=>{
 let time=now,fail=true;
 const fetcher=async url=>{if(url==='https://embedtv.my/'){if(fail)throw Error('offline');return new Response(html);}return Response.json({success:true,data:url===SOURCE+'/channels'?[{id:'globo',name:'Globo',category:'Canais Abertos',embeds:[{provider:'Servidor',embed_url:'https://rdcanais.org/globorj'}]}]:[]});};
 const get=createCatalogService({fetcher,clock:()=>time,includeTops:false,includeEventChannels:false});const a=await get();assert.equal(a.channels.data.length,1);assert.equal(a.stale,true);fail=false;time+=61000;const b=await get();assert.equal(b.stale,false);assert.equal(b.channels.data.length,2);assert.equal(b.sports.data.length,1);assert.equal(b.sources[1].excluded,3);
});
