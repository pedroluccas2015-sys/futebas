export const SCORE_SOURCE='https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard';
export const SCORE_REFRESH_MS=30000;
const MAX_STALE_MS=300000;
const dayFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const aliases=new Map(Object.entries({
 'los angeles fc':'lafc','los angeles galaxy':'la galaxy','athletico pr':'athletico paranaense','atletico go':'atletico goianiense','operario ferroviario':'operario','operario pr':'operario','athletic club':'athletic','sport recife':'sport','inter miami cf':'inter miami','red bull new york':'new york red bulls','sao bernardo fc':'sao bernardo','crb al':'crb','fc porto':'porto'
}));
const clean=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const teamKey=value=>{const key=clean(value);return aliases.get(key)||key;};
export function eventStart(event){
 if(event.start_timestamp&&Number.isFinite(Number(event.start_timestamp)))return Number(event.start_timestamp)*1000;
 let date=String(event.start_time||'');if(/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(date))date=date.replace(' ','T')+'-03:00';
 return Date.parse(date);
}
function pair(event){if(event.teams?.home?.name&&event.teams?.away?.name)return [event.teams.home.name,event.teams.away.name];const names=String(event.title||'').split(/\s+x\s+/i);return names.length===2?names:null;}
function numericScore(value){if(value&&typeof value==='object')value=value.displayValue??value.value;return /^(0|[1-9]\d*)$/.test(String(value))?Number(value):null;}
function names(team){return [...new Set([team?.displayName,team?.shortDisplayName,team?.name].filter(Boolean).map(teamKey))];}
export function parseScoreEvents(body){
 if(!Array.isArray(body?.events))throw Error('Invalid scoreboard');
 return body.events.flatMap(event=>{
  const game=event.competitions?.[0],home=game?.competitors?.find(c=>c.homeAway==='home'),away=game?.competitors?.find(c=>c.homeAway==='away');
  if(!home||!away)return [];
  const type=game.status?.type||event.status?.type||{},start=Date.parse(game.date||event.date);
  if(!Number.isFinite(start))return [];
  const name=String(type.name||'');
  const state=/POSTPON|CANCEL|SUSPEND|DELAY|ABANDON/.test(name)?'interrupted':type.completed||type.state==='post'?'finished':type.state==='in'?'live':type.state==='pre'?'upcoming':'unavailable';
  const label=/POSTPON/.test(name)?'Adiado':/CANCEL/.test(name)?'Cancelado':/SUSPEND|ABANDON/.test(name)?'Suspenso':/DELAY/.test(name)?'Atrasado':/HALFTIME/.test(name)?'Intervalo':state==='finished'?'Encerrado':state==='live'?'Ao vivo':state==='upcoming'?'Em breve':'Sem atualização';
  const link=event.links?.find(l=>l.rel?.includes('summary'))?.href;
  return [{id:String(event.id),start,home:names(home.team),away:names(away.team),state,label,clock:state==='live'?String(game.status?.displayClock||event.status?.displayClock||''):null,home_score:state==='upcoming'?null:numericScore(home.score),away_score:state==='upcoming'?null:numericScore(away.score),home_penalties:numericScore(home.shootoutScore),away_penalties:numericScore(away.shootoutScore),source_url:typeof link==='string'&&/^https:\/\/www\.espn\.com\//.test(link)?link:'https://www.espn.com/soccer/scoreboard'}];
 });
}
export function matchScore(event,scores){
 if(event.category!=='Futebol')return null;
 const teams=pair(event),start=eventStart(event);if(!teams||!Number.isFinite(start))return null;
 const [home,away]=teams.map(teamKey);if(!home||!away||home===away)return null;
 const matches=scores.flatMap(score=>{
  if(Math.abs(score.start-start)>6*3600000||dayFmt.format(new Date(score.start))!==dayFmt.format(new Date(start)))return [];
  const forward=score.home.includes(home)&&score.away.includes(away),reverse=score.home.includes(away)&&score.away.includes(home);
  return forward||reverse?[{score,reverse:!forward}]:[];
 });
 if(matches.length!==1)return null;
 const {score,reverse}=matches[0];
 return {source_event_id:score.id,state:score.state,label:score.label,clock:score.clock,home_score:reverse?score.away_score:score.home_score,away_score:reverse?score.home_score:score.away_score,home_penalties:reverse?score.away_penalties:score.home_penalties,away_penalties:reverse?score.home_penalties:score.away_penalties,source_url:score.source_url,updated_at:score.updated_at,stale:score.stale};
}
export function createScoresService({fetcher=fetch,clock=Date.now,cache=null}={}){
 const memory=new Map(),pending=new Map();
 async function load(day){
  const key=new Request('https://futebas-cache.invalid/scores-v1/'+day);
  let previous=memory.get(day);
  if(!previous&&cache)try{const hit=await cache.match(key);if(hit)previous=await hit.json();}catch{}
  if(previous&&clock()-Date.parse(previous.updated_at)<SCORE_REFRESH_MS)return {...previous,stale:false};
  if(pending.has(day))return pending.get(day);
  const job=(async()=>{try{
   const r=await fetcher(SCORE_SOURCE+'?dates='+day+'&limit=1000',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Error('HTTP '+r.status);
   const events=parseScoreEvents(await r.json()),value={events,updated_at:new Date(clock()).toISOString()};
   memory.set(day,value);if(memory.size>16)memory.delete(memory.keys().next().value);
   if(cache)try{await cache.put(key,new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=300'}}));}catch{}
   return {...value,stale:false};
  }catch{return previous&&clock()-Date.parse(previous.updated_at)<MAX_STALE_MS?{...previous,stale:true}:{events:[],updated_at:null,stale:true};}
  finally{pending.delete(day);}})();pending.set(day,job);return job;
 }
 return async events=>{
  // Public score queries are derived only from current catalog dates, never arbitrary URLs.
  const days=[...new Set(events.filter(e=>e.category==='Futebol').flatMap(e=>{const start=eventStart(e);return Number.isFinite(start)?[dayFmt.format(new Date(start)).replaceAll('-',''),new Date(start).toISOString().slice(0,10).replaceAll('-','')]:[];}))].sort((a,b)=>Math.abs(Date.parse(a.slice(0,4)+'-'+a.slice(4,6)+'-'+a.slice(6))-clock())-Math.abs(Date.parse(b.slice(0,4)+'-'+b.slice(4,6)+'-'+b.slice(6))-clock())).slice(0,7);
  const pages=await Promise.all(days.map(load));
  const unique=new Map();for(const page of pages)for(const score of page.events){const value={...score,updated_at:page.updated_at,stale:page.stale};const prev=unique.get(score.id);if(!prev||Date.parse(value.updated_at)>Date.parse(prev.updated_at))unique.set(score.id,value);}
  const scores=[...unique.values()],data={};
  for(const event of events)data[event.id]=matchScore(event,scores);
  return {source:'ESPN',checked_at:new Date(clock()).toISOString(),refresh_after_seconds:30,partial:pages.some(p=>p.stale),data};
 };
}
let service;
export function getScores(events){service??=createScoresService({cache:globalThis.caches?.default||null});return service(events);}
