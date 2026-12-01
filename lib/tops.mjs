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
  return createEmbedTVService({...options, source:TOPS_SOURCE, parse:parseTops, cacheName:'canaistops-events-v1', name:'Canais Tops'});
}
