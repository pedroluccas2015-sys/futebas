export const EMBEDTV_SOURCE='https://embedtv.my/';
export const textKey=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
function decode(value){return String(value||'').replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const v=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return v>0&&v<=0x10ffff?String.fromCodePoint(v):'';}).replace(/&(amp|quot|apos|lt|gt|nbsp);/gi,(_,n)=>({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '}[n.toLowerCase()]));}
export const plain=value=>decode(String(value||'').replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
export function attr(tag,name){return decode(tag.match(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*["\']([^"\']*)["\']','i'))?.[1]||'');}
function url(value,embed=false){if(!String(value||'').trim())return null;try{const u=new URL(decode(value),EMBEDTV_SOURCE);const allowed=['embedtv.my','ebtv.lat','embedtv.cc'].some(host=>u.hostname===host||u.hostname.endsWith('.'+host));return u.protocol==='https:'&&(!embed||allowed)?u.href:null;}catch{return null;}}
export function excludedChannel(item){const name=String(item.name||item.title||''),id=String(item.id||''),category=String(item.category||'');return /^(?:PT\s*[-–:]|Portugal\b)/i.test(name)||textKey(category)==='portugal'||/^(?:pt-|portugal-)/i.test(id)||/a\s*fazenda\s*18|afazenda/i.test(name+' '+id+' '+category);}
const categories={abertos:'Canais Abertos',documentarios:'Documentários',noticias:'Notícias',variedades:'Entretenimento'};
function brazilDay(now){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));}
export function scheduledTime(label,now=Date.now()){
 const time=label.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);if(!time)return null;
 let day=brazilDay(now);const offset=/amanh[ãa]/i.test(label)?1:/ontem/i.test(label)?-1:0;
 if(offset)day=new Date(Date.parse(day+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);
 const explicit=label.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);if(explicit)day=`${explicit[3]||day.slice(0,4)}-${explicit[2].padStart(2,'0')}-${explicit[1].padStart(2,'0')}`;
 const value=`${day}T${time[1].padStart(2,'0')}:${time[2]}:00-03:00`;return Number.isNaN(Date.parse(value))?null:value;
}
function eventStatus(article,start,now){
 const explicit=attr(article,'data-status');if(['live','upcoming','finished'].includes(explicit))return {status:explicit,status_inferred:false};
 if(!start)return {status:'upcoming',status_inferred:true};
 const delta=now-Date.parse(start);return {status:delta<0?'upcoming':delta<3*3600000?'live':'finished',status_inferred:true};
}
export function parseEmbedTV(html,{now=Date.now()}={}){
 if(typeof html!=='string'||!/<article\b/i.test(html))throw Error('O catálogo EmbedTV não pôde ser reconhecido.');
 const channels=[],events=[],excluded=new Set();let totalCards=0;
 for(const section of html.matchAll(/<section\b[^>]*>([\s\S]*?)<\/section>/gi)){
  const body=section[1],heading=plain(body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1]);if(!heading)continue;
  const isEvent=textKey(heading)==='eventos';
  for(const card of body.matchAll(/<article\b([^>]*)>([\s\S]*?)<\/article>/gi)){
   totalCards++;const [,attrs,content]=card,id=attr(attrs,'data-id'),name=attr(attrs,'data-busca');
   const input=[...content.matchAll(/<input\b([^>]*)>/gi)].map(m=>attr(m[1],'value')).find(Boolean);
   const embed=url(input,true);if(!id||!embed)continue;
   const images=[...content.matchAll(/<img\b([^>]*)>/gi)].map(m=>({url:url(attr(m[1],'src')),alt:attr(m[1],'alt')}));
   if(isEvent){
    const spans=[...content.matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi)].map(m=>plain(m[1])).filter(Boolean);
    const teamBlocks=[...content.matchAll(/<img\b[^>]*>\s*<span\b[^>]*>([\s\S]*?)<\/span>/gi)].map(m=>plain(m[1]));
    const start=scheduledTime(spans.find(s=>/\d{1,2}:\d{2}/.test(s))||'',now);
    const [home,away]=teamBlocks;const competition=spans.find(s=>s!==home&&s!==away&&!/\d{1,2}:\d{2}|^vs$/i.test(s))||'Evento';
    const title=home&&away?`${home} x ${away}`:name||competition,status=eventStatus(attrs,start,now);
    const sportLabel=competition+' '+title;
    const category=/UFC|MMA|boxe|boxing/i.test(sportLabel)?'UFC/MMA':/NBA|WNBA|NBB|basquete/i.test(sportLabel)?'Basquete':/f[óo]rmula|\bF1\b|moto\s*gp/i.test(sportLabel)?'Automobilismo':/v[ôo]lei|VNL/i.test(sportLabel)?'Vôlei':/NFL|rugby/i.test(sportLabel)?'Outros Esportes':'Futebol';
    events.push({id:`embedtv-${textKey(title)}-${start?start.slice(0,16).replace(/[^0-9]/g,''):'sem-horario'}`,title,category,competition,teams:home&&away?{home:{name:home,logo:images[0]?.url||null},away:{name:away,logo:images[1]?.url||null}}:null,poster:home&&away?null:images[0]?.url||null,start_time:start,start_timestamp:start?Date.parse(start)/1000:null,...status,popular:false,kind:'event',source_url:EMBEDTV_SOURCE,source:'embedtv',embeds:[{provider:`EmbedTV · ${id.toUpperCase()}`,quality:'',embed_url:embed,source:'embedtv',referrer_policy:'no-referrer'}]});
   }else{
    const item={id,name,category:categories[textKey(heading)]||heading};
    if(excludedChannel(item)){excluded.add(id);continue;}
    channels.push({...item,kind:'channel',logo_url:images.find(i=>i.url&&!/\.prev\./i.test(i.url))?.url||images[0]?.url||null,poster:images.find(i=>i.url&&/\.prev\./i.test(i.url))?.url||null,source:'embedtv',source_url:EMBEDTV_SOURCE,embeds:[{provider:`EmbedTV · ${name}`,quality:'',embed_url:embed,source:'embedtv',referrer_policy:'no-referrer'}]});
   }
  }
 }
 if(!totalCards||(!channels.length&&!events.length))throw Error('O catálogo EmbedTV não pôde ser reconhecido.');
 return {channels,events,excluded_count:excluded.size,total_cards:totalCards};
}

export function createEmbedTVService({fetcher=fetch,clock=Date.now,cache=null,ttl=60000,source=EMBEDTV_SOURCE,parse=parseEmbedTV,cacheName="embedtv-my-v2",name="EmbedTV"}={}){
 let previous=null,pending=null,failedAt=0;
 const key=new Request('https://futebas-cache.invalid/'+cacheName);
 return async function get(){
  const now=clock();if(!previous&&cache)try{const r=await cache.match(key);if(r)previous=await r.json();}catch{}
  if(previous&&now-Date.parse(previous.updated_at)<ttl)return {...previous,stale:false,error:null};
  const fallback=()=>previous&&now-Date.parse(previous.updated_at)<86400000?{...previous,stale:true,error:name+' temporariamente indisponível.'}:{channels:[],events:[],excluded_count:0,total_cards:0,updated_at:null,stale:true,error:name+' temporariamente indisponível.'};
  if(failedAt&&now-failedAt<30000)return fallback();if(pending)return pending;
  pending=(async()=>{try{
   const r=await fetcher(source,{headers:{Accept:'text/html'},signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('EmbedTV indisponível');
   const parsed=parse(await r.text(),{now:clock()});previous={...parsed,updated_at:new Date(clock()).toISOString()};failedAt=0;
   if(cache)try{await cache.put(key,new Response(JSON.stringify(previous),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=86400'}}));}catch{}
   return {...previous,stale:false,error:null};
  }catch{failedAt=clock();return fallback();}finally{pending=null;}})();return pending;
 };
}
