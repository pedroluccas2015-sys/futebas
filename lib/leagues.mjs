import {parseScoreEvents} from './scores.mjs';
export const LEAGUES=[{id:'bra.1',name:'Brasileirão Série A'},{id:'bra.2',name:'Brasileirão Série B'},{id:'por.1',name:'Liga Portugal'},{id:'usa.1',name:'MLS'},{id:'eng.1',name:'Premier League'},{id:'esp.1',name:'LaLiga'},{id:'ita.1',name:'Serie A · Itália'},{id:'ger.1',name:'Bundesliga'},{id:'fra.1',name:'Ligue 1'}];
const rulesA='https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/REC_Brasileiro_Serie_A_2026_c984f8cf05.pdf';
const rulesB='https://www.cbf.com.br/futebol-brasileiro/noticias/competicoes-ranking/a/brasileirao-serie-b-comeca-com-novo-formato';
const zone=(label,kind,color)=>({label,kind,color});
export function standingZone(entry,league,season,rank,count){
 if(league==='bra.2'&&season===2026&&count===20){if(rank<=2)return zone('Acesso direto','promotion','#38e48c');if(rank<=6)return zone('Playoffs de acesso','playoff','#67b7ff');if(rank>=17)return zone('Rebaixamento','relegation','#ff797e');}
 if(league==='bra.1'&&season===2026&&count===20){if(rank<=4)return zone('Libertadores · grupos','qualification','#38e48c');if(rank===5)return zone('Pré-Libertadores','qualification','#67b7ff');if(rank>=17)return zone('Rebaixamento','relegation','#ff797e');}
 const text=String(entry.note?.description||'');if(!text)return null;
 const kind=/relegation/i.test(text)?'relegation':/promotion/i.test(text)?'promotion':/playoff|qualif|champions|europa|conference/i.test(text)?'qualification':'other';
 let label=text.replace(/Relegation playoff/ig,'Playoff de permanência').replace(/Relegation/ig,'Rebaixamento').replace(/Promotion playoff/ig,'Playoff de acesso').replace(/Promotion/ig,'Acesso').replace(/Champions League qualifying/ig,'Pré-Champions League').replace(/Europa League qualifying/ig,'Qualificação · Europa League').replace(/Conference League qualifying/ig,'Qualificação · Conference League').replace(/Qualifies for MLS Cup Playoffs - Round One Best-of-3 series/ig,'Playoffs MLS · primeira fase').replace(/Qualifies for MLS Cup Playoffs - Wild Card Matches/ig,'Playoffs MLS · repescagem');
 return zone(label,kind,kind==='relegation'?'#ff797e':kind==='promotion'?'#38e48c':/^#[a-f0-9]{6}$/i.test(entry.note?.color)?entry.note.color:'#67b7ff');
}
export function parseStandings(body,league){
 if(!Array.isArray(body.children))throw Error('Tabela inválida');
 const year=Number(body.season?.year),groups=[];
 function visit(group){
  if(group.standings?.entries){const count=group.standings.entries.length;
   const rows=group.standings.entries.map((entry,index)=>{const stats=Object.fromEntries((entry.stats||[]).map(s=>[s.name,Number.isFinite(s.value)?s.value:null]));const rank=stats.rank??index+1;
    return {id:String(entry.team.id),name:entry.team.displayName||entry.team.name,logo:entry.team.logos?.[0]?.href||null,rank,played:stats.gamesPlayed??null,wins:stats.wins??null,draws:stats.ties??null,losses:stats.losses??null,goals_for:stats.pointsFor??null,goals_against:stats.pointsAgainst??null,goal_difference:stats.pointDifferential??null,points:stats.points??null,zone:standingZone(entry,league,year,rank,count)};
   }).sort((a,b)=>a.rank-b.rank);
   if(rows.length)groups.push({name:group.name==='Eastern Conference'?'Conferência Leste':group.name==='Western Conference'?'Conferência Oeste':group.name,rows});
  }
  for(const child of group.children||[])visit(child);
 }
 body.children.forEach(visit);if(!groups.length)throw Error('Tabela vazia');
 return {league,season:body.season?.displayName||String(year||''),year,groups,source_url:'https://www.espn.com/soccer/standings/_/league/'+league,rules_url:year===2026&&league==='bra.1'?rulesA:year===2026&&league==='bra.2'?rulesB:null,zones_note:'As cores indicam faixas na classificação atual, não vagas garantidas. Copas, decisões oficiais e critérios de desempate podem alterar a classificação final.'};
}
export function parseRound(body,league,date){
 const parsed=new Map(parseScoreEvents(body).map(e=>[e.id,e]));
 return {league,date,events:(body.events||[]).flatMap(event=>{const score=parsed.get(String(event.id));if(!score)return [];const comp=event.competitions[0],home=comp.competitors.find(c=>c.homeAway==='home'),away=comp.competitors.find(c=>c.homeAway==='away');return [{...score,home:home.team.displayName,away:away.team.displayName,home_logo:home.team.logo||null,away_logo:away.team.logo||null,date:new Date(score.start).toISOString(),round:event.week?.number??comp.week?.number??null}];}),source_url:'https://www.espn.com/soccer/scoreboard/_/league/'+league+'/date/'+date.replaceAll('-','')};
}
export function createLeagueService({fetcher=fetch,clock=Date.now,cache=null}={}){
 const memory=new Map(),pending=new Map();
 return async function get(league,date=null){
  if(!LEAGUES.some(l=>l.id===league))throw Error('Liga inválida');
  if(date&&(!/^\d{4}-\d\d-\d\d$/.test(date)||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date))throw Error('Data inválida');
  const id=league+(date?'/'+date:'/table'),ttl=date?30000:300000,key=new Request('https://futebas-cache.invalid/league-v2/'+id);
  let old=memory.get(id);if(!old&&cache)try{const hit=await cache.match(key);if(hit)old=await hit.json();}catch{}
  if(old&&clock()-Date.parse(old.updated_at)<ttl)return {...old,stale:false};
  if(pending.has(id))return pending.get(id);
  const job=(async()=>{try{
   const url=date?'https://site.api.espn.com/apis/site/v2/sports/soccer/'+league+'/scoreboard?dates='+date.replaceAll('-','')+'&limit=1000':'https://site.api.espn.com/apis/v2/sports/soccer/'+league+'/standings';
   const response=await fetcher(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('Fonte indisponível');
   const body=await response.json(),value={...(date?parseRound(body,league,date):parseStandings(body,league)),updated_at:new Date(clock()).toISOString(),source:'ESPN'};
   memory.set(id,value);if(memory.size>32)memory.delete(memory.keys().next().value);
   if(cache)try{await cache.put(key,new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=3600'}}));}catch{}
   return {...value,stale:false};
  }catch(error){if(old&&clock()-Date.parse(old.updated_at)<(date?300000:3600000))return {...old,stale:true};throw error;}
  finally{pending.delete(id);}})();pending.set(id,job);return job;
 };
}
let service;
export function getLeague(league,date=null){service??=createLeagueService({cache:globalThis.caches?.default||null});return service(league,date);}
