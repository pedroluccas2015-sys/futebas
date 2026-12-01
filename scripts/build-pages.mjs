import fs from 'node:fs/promises';
import path from 'node:path';
import {createCatalogService} from '../lib/catalog.mjs';
import {createScoresService} from '../lib/scores.mjs';
import {createLeagueService,LEAGUES} from '../lib/leagues.mjs';
import {mergeChannels,mergeEvents} from '../lib/catalog-merge.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'pages-dist');
await fs.mkdir(out,{recursive:true});
await fs.cp(path.join(root,'public'),out,{recursive:true});
await fs.mkdir(path.join(out,'modules'),{recursive:true});
for(const file of ['leagues.mjs','scores.mjs','catalog.mjs','catalog-merge.mjs','embedtv.mjs','tops.mjs','event-channels.mjs'])await fs.copyFile(path.join(root,'lib',file),path.join(out,'modules',file));
const html=(await fs.readFile(path.join(root,'app/index-template.html'),'utf8')).replace('<html lang="pt-BR">','<html lang="pt-BR" data-hosting="github-pages">');
await fs.writeFile(path.join(out,'index.html'),html);
await fs.writeFile(path.join(out,'.nojekyll'),'');
const write=async(file,value)=>{const target=path.join(out,'data',file);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,JSON.stringify(value));};
const previousURL=process.env.PAGES_URL;
async function previous(file){
 if(previousURL)try{const r=await fetch(new URL('data/'+file,previousURL.endsWith('/')?previousURL:previousURL+'/'),{signal:AbortSignal.timeout(8000)});if(r.ok){const value=await r.json();if(file!=='catalog.json'||value.channels?.data?.some(c=>(c.embeds||[]).some(e=>e.source==='embedtv')))return value;}}catch{}
 try{return JSON.parse(await fs.readFile(path.join(root,'seed',file),'utf8'));}catch{return null;}
}
const diagnosticFetch=async(url,options)=>{
 try{const r=await fetch(url,options);if(!r.ok)console.warn('Fonte respondeu HTTP',r.status,new URL(url).hostname);return r;}
 catch(error){console.warn('Falha na fonte:',new URL(url).hostname,error.cause?.code||error.name);throw error;}
};
const catalog=await createCatalogService({fetcher:diagnosticFetch})();
// Preserve each source independently when it temporarily goes offline.
if(catalog.stale){
 const old=await previous('catalog.json');
 if(old){for(const name of ['sports','channels']){
  const failed=new Set(catalog.sources.filter(s=>s.stale).map(s=>s.id));
  const missing=(old[name]?.data||[]).flatMap(item=>{
   const embeds=(item.embeds||[]).filter(e=>failed.has(e.source||'rdc'));
   if(name==="sports" && failed.has("tops") && item.tops_url && !embeds.length)return [{...item,source:"tops",source_url:item.tops_url,embeds:[]}];
   if(!embeds.length)return [];
   const source=embeds[0].source||'rdc';
   return [{...item,id:name==='channels'&&source==='embedtv'?item.id.replace(/^embedtv-/,''):item.id,embeds,source}];
  });
  if(missing.length&&Date.now()-Date.parse(old[name].updated_at)<86400000){
   catalog[name].data=(name==='channels'?mergeChannels:mergeEvents)(catalog[name].data,missing);
   catalog[name].updated_at=old[name].updated_at;
  }
 }}
}
if(!catalog.channels.updated_at&&!catalog.sports.updated_at)throw Error('As duas fontes falharam e não há grade recente para preservar. A publicação anterior será mantida.');
await write('catalog.json',catalog);
let scores=await createScoresService()(catalog.sports.data);
if(scores.partial){const old=await previous('scores.json');if(old&&Date.now()-Date.parse(old.checked_at)<300000){for(const [id,v]of Object.entries(old.data||{}))if(!scores.data[id]&&v)scores.data[id]={...v,stale:true};}}
await write('scores.json',scores);
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const getLeague=createLeagueService();
// Bound external traffic to three parallel league tasks.
const tasks=LEAGUES.map(l=>async()=>{
 for(const date of [null,day]){
  const file='leagues/'+l.id+'/'+(date||'table')+'.json';
  try{await write(file,await getLeague(l.id,date));}
  catch{const old=await previous(file);if(old)await write(file,{...old,stale:true});console.warn('ESPN indisponível:',file);}
 }
});
await Promise.all(Array.from({length:3},async()=>{while(tasks.length)await tasks.shift()();}));
await write('health.json',{generated_at:new Date().toISOString(),channels:catalog.channels.data.length,events:catalog.sports.data.length,stale:catalog.stale,sources:catalog.sources});
console.log('GitHub Pages pronto:',catalog.channels.data.length,'canais,',catalog.sports.data.length,'eventos.');
