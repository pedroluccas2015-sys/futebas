import fs from 'node:fs';
const base='https://futebas-tv.creamy-stork-3799.chatgpt.site';
const catalog=await fetch(base+'/api/catalog').then(r=>r.json());const list=catalog.channels.data;const results=[];let cursor=0;
await Promise.all(Array.from({length:4},async()=>{while(cursor<list.length){const channel=list[cursor++];try{const r=await fetch(base+'/api/player?kind=channel&id='+encodeURIComponent(channel.id)+'&provider=0',{signal:AbortSignal.timeout(22000)});const j=await r.json();results.push({id:channel.id,name:channel.name,http:r.status,url:j.url,resolved:j.resolved,error:j.error||null});}catch(e){results.push({id:channel.id,name:channel.name,error:e.message});}if(results.length%25===0)console.log('Verificados',results.length,'de',list.length);}}));
fs.writeFileSync('../channel-audit.json',JSON.stringify(results,null,2));console.log(JSON.stringify({total:results.length,resolved:results.filter(x=>x.resolved).length,errors:results.filter(x=>x.error)}));
