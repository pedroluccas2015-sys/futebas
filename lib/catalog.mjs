import {attachEventChannels,createEventChannelService,EMBED_CANAIS} from './event-channels.mjs';
import {createTopsService,TOPS_SOURCE} from './tops.mjs';
import {createEmbedTVService,EMBEDTV_SOURCE} from './embedtv.mjs';
import {mergeChannels,mergeEvents} from './catalog-merge.mjs';
export const SOURCE = 'https://api.reidoscanais.im';
export const REFRESH_MS = 60000;
const MAX_STALE_MS = 86400000;

function validURL(value) {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; }
}

export function normalize(data, kind) {
  if (!Array.isArray(data)) throw new Error('A fonte retornou uma grade inválida.');
  return data.map(item => {
    if (!item || !['string','number'].includes(typeof item.id) || !(item.title || item.name)) throw new Error('A fonte retornou um item inválido.');
    const id = String(item.id);
    const embeds = Array.isArray(item.embeds) ? item.embeds.filter(e=>validURL(e?.embed_url)).map(e=>({provider:String(e.provider || 'Transmissão'),quality:String(e.quality || ''),embed_url:validURL(e.embed_url)})) : [];
    let teams=item.teams;
    if(kind==='event'&&!teams){const names=String(item.title||'').split(/\s+(?:x|vs\.?)\s+/i);if(names.length===2)teams={home:{name:names[0]},away:{name:names[1]}};}
    return {...item,id,kind,teams,embeds,source_url:`https://reidoscanais.im/${kind === 'channel' ? 'canal' : 'assistir'}/${encodeURIComponent(id)}`};
  });
}

export function createCatalogService({fetcher = fetch, clock = Date.now, cache = null, includeEmbedTV=true, includeTops=includeEmbedTV, includeEventChannels=includeEmbedTV} = {}) {
  // Each service has isolated state; production keeps one service per Worker isolate.
  const localMemory = new Map(), localPending = new Map(), localFailures = new Map();
  const getEmbedTV=includeEmbedTV?createEmbedTVService({fetcher,clock,cache,ttl:REFRESH_MS}):null;
  const getEventChannels=includeEventChannels?createEventChannelService({fetcher,clock,cache}):null;
  const getTops=includeTops?createTopsService({fetcher,clock,cache}):null;
  async function section(name) {
    const now = clock();
    const cacheKey = new Request(`https://futebas-cache.invalid/catalog-im-v1/${name}`);
    let previous = localMemory.get(name);
    if (!previous && cache) {
      try { const hit = await cache.match(cacheKey); if(hit) previous = await hit.json(); } catch {}
    }
    if (previous && now - Date.parse(previous.updated_at) < REFRESH_MS) return {...previous,stale:false,error:null};
    const fallback = error => previous && now - Date.parse(previous.updated_at) < MAX_STALE_MS
      ? {...previous,stale:true,error}
      : {data:[],updated_at:null,stale:true,error};
    const failed = localFailures.get(name);
    if (failed && now-failed.at<30000) return fallback(failed.message);
    if (localPending.has(name)) return localPending.get(name);
    const job = (async()=>{
      try {
        const response = await fetcher(`${SOURCE}/${name}`,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
        if(!response.ok) throw new Error(`Fonte indisponível (HTTP ${response.status}).`);
        const json = await response.json();
        if(json.success === false) throw new Error('A fonte informou falha ao consultar a grade.');
        const value={data:normalize(json.data,name==='sports'?'event':'channel'),updated_at:new Date(clock()).toISOString()};
        localMemory.set(name,value); localFailures.delete(name);
        if(cache) { try {await cache.put(cacheKey,new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=86400'}}));} catch {} }
        return {...value,stale:false,error:null};
      } catch(error) {
        const message=error?.name==='TimeoutError'?'A fonte demorou para responder.':/^Fonte|^A fonte/.test(error?.message)?error.message:'Não foi possível conectar à fonte da grade.';
        localFailures.set(name,{at:clock(),message}); return fallback(message);
      } finally {localPending.delete(name);}
    })();
    localPending.set(name,job); return job;
  }
  return async()=>{
    const [originalSports,originalChannels,embed,tops,directory]=await Promise.all([section('sports'),section('channels'),getEmbedTV?getEmbedTV():null,getTops?getTops():null,getEventChannels?getEventChannels():null]);
    if(!embed)return {source:SOURCE,checked_at:new Date(clock()).toISOString(),refresh_after_seconds:60,stale:originalSports.stale||originalChannels.stale,sports:originalSports,channels:originalChannels};
    function combined(original,data){const stamps=[original.updated_at,embed.updated_at].filter(Boolean).map(Date.parse);return {...original,data,updated_at:stamps.length?new Date(Math.min(...stamps)).toISOString():null,stale:original.stale||embed.stale,error:[original.error,embed.error].filter(Boolean).join(' ')||null};}
    const sports=combined(originalSports,mergeEvents(originalSports.data,[...embed.events,...(tops?.events||[])]));
    if(directory)sports.data=attachEventChannels(sports.data,directory.channels);
    if(tops?.stale || directory?.stale)sports.stale=true;
    const channels=combined(originalChannels,mergeChannels(originalChannels.data,embed.channels));
    return {source:SOURCE,checked_at:new Date(clock()).toISOString(),refresh_after_seconds:60,stale:sports.stale||channels.stale,sports,channels,sources:[
      {id:'rdc',name:'Rei dos Canais',url:SOURCE,channels:originalChannels.data.length,events:originalSports.data.length,updated_at:originalSports.updated_at||originalChannels.updated_at,stale:originalSports.stale||originalChannels.stale},
      {id:'embedtv',name:'EmbedTV',url:EMBEDTV_SOURCE,channels:new Set(embed.channels.map(c=>c.id)).size,events:embed.events.length,excluded:embed.excluded_count,updated_at:embed.updated_at,stale:embed.stale,error:embed.error},
      ...(directory?[{id:"embedcanais",name:"Embed Canais",url:EMBED_CANAIS,channels:directory.channels.length,events:sports.data.filter(e=>e.embeds.some(p=>p.source==="embedcanais")).length,updated_at:directory.updated_at,stale:directory.stale,error:directory.error}]:[]),
      ...(tops?[{id:"tops",name:"Canais Tops",url:TOPS_SOURCE,channels:0,events:tops.events.length,updated_at:tops.updated_at,stale:tops.stale,error:tops.error}]:[])
    ]};
  };
}

let service;
export function getCatalog() {
  service ??= createCatalogService({cache:globalThis.caches?.default || null});
  return service();
}
