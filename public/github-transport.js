// The published Pages build uses snapshots collected by GitHub Actions.
// The original Sites runtime continues to use its own API routes.
export const pagesMode=()=>document.documentElement.dataset.hosting==='github-pages';
let scoresService,leagueService,catalogService;
export async function fetchFutebas(input,options={}){
 if(!pagesMode())return fetch(input,options);
 const u=new URL(input,location.href);let path;
 if(u.pathname==='/api/catalog'){
  const snapshotResponse=await fetch(new URL('data/catalog.json',document.baseURI),options);
  if(!snapshotResponse.ok)return snapshotResponse;
  const snapshot=await snapshotResponse.json();
  try{
   const {createCatalogService}=await import('./modules/catalog.mjs');
   const {mergeChannels,mergeEvents}=await import('./modules/catalog-merge.mjs?v=event-order-1');
   catalogService??=createCatalogService({includeEmbedTV:false});
   const live=await catalogService();
   const imported=(items,channels=false)=>(items||[]).map(x=>({...x,id:channels?x.id.replace(/^embedtv-/,''):x.id,source:'embedtv',embeds:(x.embeds||[]).filter(e=>e.source==='embedtv')})).filter(x=>x.embeds.length);
   if(!live.channels.stale)snapshot.channels={...live.channels,data:mergeChannels(live.channels.data,imported(snapshot.channels.data,true))};
   const directory=snapshot.sports.data.flatMap(e=>e.embeds.filter(p=>p.source==='embedcanais').map(p=>({name:p.provider.replace(/^Embed Canais · /,''),embed_url:p.embed_url})));
   const {attachEventChannels}=await import('./modules/event-channels.mjs?v=event-order-1');
   if(!live.sports.stale)snapshot.sports={...live.sports,data:attachEventChannels(mergeEvents(live.sports.data,[...imported(snapshot.sports.data).map(e=>({...e,tops_url:undefined})),...snapshot.sports.data.filter(e=>e.tops_url).map(e=>({...e,source:"tops",embeds:(e.embeds||[]).filter(p=>p.source==="tops").slice(0,1),source_url:e.tops_url}))]),directory)};
   const source=snapshot.sources?.find(s=>s.id==='rdc');
   if(source){source.stale=live.stale;source.updated_at=live.channels.updated_at;}
   snapshot.stale=snapshot.sources?.some(s=>s.stale)||false;
   snapshot.checked_at=new Date().toISOString();
  }catch{}
  return Response.json(snapshot);
 }
 else if(u.pathname==='/api/scores'){
  try{
   const r=await fetchFutebas('/api/catalog',options);
   if(!r.ok)throw Error('Grade indisponível');
   const catalog=await r.json();
   const {createScoresService}=await import('./modules/scores.mjs');
   scoresService??=createScoresService();
   const value=await scoresService(catalog.sports.data);
   if(!value.partial)return Response.json(value);
  }catch{}
  path='data/scores.json';
 }
 else if(u.pathname==='/api/standings'){
  const league=u.searchParams.get('league')||'bra.1',date=u.searchParams.get('date');
  if(!/^[a-z]{3}\.\d$/.test(league)||date&&!/^\d{4}-\d\d-\d\d$/.test(date))return Response.json({error:'Consulta inválida'},{status:400});
  // ESPN exposes a public browser-readable API, including arbitrary fixture dates.
  try{
   const {createLeagueService}=await import('./modules/leagues.mjs');
   leagueService??=createLeagueService();
   const value=await leagueService(league,date);
   return Response.json(value);
  }catch{}
  path='data/leagues/'+league+'/'+(date||'table')+'.json';
 }else return fetch(input,options);
 return fetch(new URL(path,document.baseURI),options);
}
