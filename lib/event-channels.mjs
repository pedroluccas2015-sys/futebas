import {createEmbedTVService, excludedChannel, textKey, attr} from './embedtv.mjs';

export const EMBED_CANAIS = 'https://embedcanais.online/';
const aliases = {
  premiere:'premiereclubes', premiere1:'premiereclubes', primevideo:'amazonprime',
  amazonprimevideo:'amazonprime', globors:'globoportoalegre', globorj:'globorio',
  globosp:'globosaopaulo', globomg:'globominas', globoes:'globoespiritosanto',
  sbtrj:'sbtrio', sbtsp:'sbtsaopaulo', recordrj:'recordrio', recordsp:'recordsaopaulo'
};
function channelName(name) {
  const key = textKey(String(name).replace(/\s*\((?:alternativo|alternativa)\)\s*$/i,'').replace(/\+/g,'plus')).replace(/0+(\d+)$/, '$1');
  return aliases[key] || key;
}
export function parseEmbedCanais(html) {
  const match = html.match(/\bconst\s+CHANNELS\s*=\s*(\[[\s\S]*?\])\s*;/);
  if (!match) throw Error('Catálogo de canais indisponível');
  const channels = [];
  for (const row of JSON.parse(match[1])) {
    if (!row.name || excludedChannel(row)) continue;
    try {
      const url = new URL(attr(row.iframe || '', 'src'));
      if (url.protocol === 'https:' && url.hostname === 'embedcanaisdetv.xyz' && url.pathname === '/e/index.php' && url.searchParams.get('canal') === row.slug)
        channels.push({name:row.name,embed_url:url.href});
    } catch {}
  }
  if (!channels.length) throw Error('Nenhum iframe de canal reconhecido');
  return {channels,events:[]};
}
export function createEventChannelService(options) {
  return createEmbedTVService({...options,source:EMBED_CANAIS,parse:parseEmbedCanais,cacheName:'embedcanais-directory-v1',name:'Embed Canais',ttl:900000});
}
export function attachEventChannels(events, channels) {
  const lookup = new Map(channels.map(c=>[channelName(c.name),c]));
  return events.map(event=>{
    const embeds = [...event.embeds];
    const seen = new Set(embeds.map(e=>e.embed_url));
    for (const e of event.embeds) {
      if (e.source && !['rdc','embedtv'].includes(e.source)) continue;
      const channel = lookup.get(channelName((e.provider||'').replace(/^(?:Rei dos Canais|EmbedTV)\s*·\s*/i,'')));
      if (channel && !seen.has(channel.embed_url)) {
        embeds.push({provider:'Embed Canais · '+channel.name,embed_url:channel.embed_url,source:'embedcanais'});
        seen.add(channel.embed_url);
      }
    }
    return {...event,embeds};
  });
}
