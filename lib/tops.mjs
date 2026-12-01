import {createEmbedTVService, plain, attr} from './embedtv.mjs';

export const TOPS_SOURCE = 'https://canaistops.site/embedtv-assistir-tv-online-canais-top/';

export function parseTops(html, {now = Date.now()} = {}) {
  const events = new Map();
  let recognized = false;
  for (const [article] of html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)) {
    const heading = plain(article.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1]);
    const match = heading.match(/^(.+?)\s*[-–—]\s*(?:ao vivo\s*[-–—]\s*)?(\d{2})\/(\d{2})\/(\d{4})\s*[-–—]\s*(\d{1,2})[h:]([0-5]\d)$/i);
    const anchor = [...article.matchAll(/<a\b[^>]*>/gi)].find(([tag]) => attr(tag,'class').split(/\s+/).includes('lnk-blk'));
    if (!match || !anchor) continue;
    let url;
    try { url = new URL(attr(anchor[0], 'href'), TOPS_SOURCE); } catch { continue; }
    if (url.origin !== new URL(TOPS_SOURCE).origin || !/^\/assistir\/[\w-]+\/$/.test(url.pathname)) continue;
    const [, raw, day, month, year, hour, minute] = match;
    const start_time = year+'-'+month+'-'+day+'T'+hour.padStart(2,'0')+':'+minute+':00-03:00';
    const start = Date.parse(start_time);
    if (!Number.isFinite(start)) continue;
    recognized = true;
    if (start < now - 24*3600000) continue;
    const sport = raw.match(/^([^:]+):\s*(.+)$/);
    const title = sport ? sport[2] : raw;
    const names = title.split(/\s+(?:x|vs\.?)\s+/i);
    events.set(url.pathname, {
      id:'tops-'+url.pathname.split('/')[2], kind:'event', source:'tops', title,
      category:/NBA|basquete/i.test(raw)?'Basquete':sport?sport[1]:'Futebol',
      competition:sport?.[1] || '', start_timestamp:start/1000, start_time, status_inferred:true,
      status:now<start?'upcoming':now-start<3*3600000?'live':'finished',
      teams:names.length===2?{home:{name:names[0]},away:{name:names[1]}}:null,
      source_url:url.href, tops_url:url.href, embeds:[]
    });
  }
  if (!recognized && !html.includes('class="mv-list ')) throw Error('Grade Canais Tops indisponível');
  return {events:[...events.values()],channels:[],excluded_count:0};
}

export function createTopsService(options) {
  const load = createEmbedTVService({...options, source:TOPS_SOURCE, parse:parseTops, cacheName:'canaistops-events-v1', name:'Canais Tops'});
  const verified = new Map();
  let pending;
  async function collect() {
    const catalog = await load();
    const now = options.clock();
    const active = new Set(catalog.events.map(e=>e.tops_url));
    for (const url of verified.keys()) if (!active.has(url)) verified.delete(url);
    const queue = catalog.events.filter(e=>e.status!=='finished' && !(verified.get(e.tops_url)?.expires > now)).slice(0,12);
    async function check() {
      while (queue.length) {
        const {tops_url} = queue.shift();
        try {
          const embed = await firstTopsPlayer(tops_url,options.fetcher);
          verified.set(tops_url,{embed,expires:now+900000});
        } catch { verified.set(tops_url,{embed:null,expires:now+60000}); }
      }
    }
    await Promise.all(Array.from({length:4},check));
    return {...catalog,events:catalog.events.map(e=>{
      const embed = verified.get(e.tops_url)?.embed;
      return embed ? {...e,embeds:[embed]} : e;
    })};
  }
  return () => pending ??= collect().finally(()=>{pending=null;});
}
export async function firstTopsPlayer(page, fetcher = fetch) {
  const origin = new URL(TOPS_SOURCE).origin;
  const listing = new URL(page);
  if (listing.origin !== origin || !listing.pathname.startsWith('/assistir/')) return null;
  const get = url => fetcher(url, {redirect:'error',signal:AbortSignal.timeout(5000)});
  const detail = await get(page);
  if (!detail.ok) throw Error('Página indisponível');
  const first = [...(await detail.text()).matchAll(/<div\b[^>]*>/gi)]
    .find(([tag]) => attr(tag,'class').split(/\s+/).includes('op-srv'));
  const encoded = first && attr(first[0],'data-src');
  if (!encoded) return null;
  const url = new URL(atob(encoded), origin);
  if (url.origin !== origin || url.pathname !== '/' || !url.searchParams.has('trembed') || !url.searchParams.has('trid')) return null;
  const player = await get(url.href);
  const framePolicy = player.headers.get('x-frame-options') || '';
  const csp = player.headers.get('content-security-policy') || '';
  const ancestors = csp.match(/(?:^|;)\s*frame-ancestors\s+([^;]+)/i)?.[1]?.trim().split(/\s+/);
  const allowed = player.ok && !/deny|sameorigin/i.test(framePolicy) &&
    (!ancestors || ancestors.includes('*') || ancestors.includes('https:') ||
      ['https://futebas.pedroluccas2015.workers.dev','https://pedroluccas2015-sys.github.io'].every(site=>ancestors.includes(site)));
  await player.body?.cancel();
  return allowed ? {source:'tops',provider:'Canais Tops · Primeiro player',embed_url:url.href} : null;
}
