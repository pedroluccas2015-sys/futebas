import {textKey,excludedChannel} from './embedtv.mjs';
import {orderEventEmbeds} from './event-channels.mjs';
const channelAliases={tvglobo:'globo',globo:'globo',cazetv1:'cazetv',premiere1:'premiere',premiereclubes:'premiere',paramountplus:'paramount',paramount:'paramount',warnerchannel:'warnertv',warner:'warnertv',universal:'universaltv',aparecida:'tvaparecida',cultura:'tvcultura',off:'canaloff',globonovelas:'globoplaynovelas',discoveryhh:'discoveryhomeehealth',discoveryhomehealth:'discoveryhomeehealth',hboplus:'hboplus',hbo:'hbo',ae:'ae'};
export function channelKey(item){let name=String(item.name||item.title||item.id||'').toLowerCase().replace(/\+/g,'plus');name=name.replace(/\s*\b(?:hd|fhd|full\s*hd|4k)\b\s*/gi,' ');name=name.replace(/^(globo|record|sbt|band)\s+(?:am|df|ce|es|mg|go|pb|pe|rj|rs|sp|sc|pr|ba|pi|ma|rn|ac|al|ap|mt|ms|ro|rr|se|to)$/i,'$1');const k=textKey(name);return channelAliases[k]||k;}
function labeled(embeds, fallbackSource){
 return (embeds||[]).map(embed=>{
  const source=embed.source||(/^EmbedTV\s*·/.test(embed.provider||'')?'embedtv':fallbackSource);
  if(source!=='rdc')return {...embed,source};
  return {...embed,source,provider:`Rei dos Canais · ${String(embed.provider||'Servidor').replace(/^Rei dos Canais\s*·\s*/,'')}`};
 });
}
function mergeEmbeds(a,b){return [...new Map([...a,...b].map(e=>[e.embed_url,e])).values()];}
export function mergeChannels(original,added){
 const map=new Map();for(const input of [...original.map(x=>({...x,embeds:labeled(x.embeds,'rdc')})),...added]){
  if(excludedChannel(input))continue;const k=channelKey(input),old=map.get(k);
  if(old)map.set(k,{...old,logo_url:old.logo_url||input.logo_url,embeds:mergeEmbeds(old.embeds,input.embeds),sources:[...new Set([...(old.sources||[old.source||'rdc']),input.source||'rdc'])]});
  else map.set(k,{...input,id:input.source==='embedtv'?`embedtv-${input.id}`:input.id,embeds:mergeEmbeds([],input.embeds||[]),sources:[input.source||'rdc']});
 }return [...map.values()];
}
const teamAliases={vascodagama:"vasco",crvascodagama:"vasco",ecvitoria:"vitoria",vitoriaec:"vitoria",fcbarcelona:"barcelona",barcelonafc:"barcelona",coventrycity:'coventry',ipswichtown:'ipswich',herthaberlim:'herthaberlin',extremadura1924:'extremaduraud',losangelesfc:'lafc',losangelesgalaxy:'lagalaxy',atlanticomineiro:'atleticomineiro',atleticomg:'atleticomineiro',americamg:'americamineiro',atleticopr:'athleticopr',atleticoparanaense:'athleticopr',sportrecife:'sport',operarioferroviario:'operariopr',intermiamicf:'intermiami',atleticogo:'atleticogoianiense'};
function teamKey(name) {
 const key=textKey(name);
 const stripped=textKey(String(name).replace(/^\s*(?:FC|CF|SC|AC|EC)\s+/i,'').replace(/\s+(?:FC|CF|SC|AC|EC)\s*$/i,''));
 return teamAliases[key]||teamAliases[stripped]||stripped||key;
}
function eventTeams(e){if(e.teams?.home?.name&&e.teams?.away?.name)return [e.teams.home.name,e.teams.away.name];const parts=String(e.title||'').split(/\s+(?:x|vs\.?)\s+/i);return parts.length===2?parts:null;}
function start(e){return e.start_timestamp?Number(e.start_timestamp)*1000:Date.parse(String(e.start_time||'').replace(' ','T')+(/Z$|[+-]\d\d:\d\d$/.test(e.start_time||'')?'':'-03:00'));}
function sameEvent(a,b){const ta=eventTeams(a),tb=eventTeams(b);if(!ta||!tb)return textKey(a.title)===textKey(b.title)&&Math.abs(start(a)-start(b))<6*3600000;return ta.map(teamKey).sort().join('|')===tb.map(teamKey).sort().join('|')&&Math.abs(start(a)-start(b))<6*3600000;}
export function mergeEvents(original,added){
 const result=[];
 const incoming=[...original.map(e=>({...e,embeds:labeled(e.embeds,'rdc'),source:e.source||'rdc'})),...added];
 for(const e of incoming){const index=result.findIndex(old=>sameEvent(old,e));if(index<0)result.push({...e,sources:[e.source||'embedtv']});else{const old=result[index];result[index]={...old,tops_url:old.tops_url||e.tops_url,teams:old.teams||e.teams,embeds:mergeEmbeds(old.embeds||[],e.embeds||[]),sources:[...new Set([...(old.sources||[]),e.source||'embedtv'])]};}}
 return result.map(event=>({...event,embeds:orderEventEmbeds(event.embeds||[])}));
}
