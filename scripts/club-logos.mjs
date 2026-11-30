import fs from 'node:fs';
const out={};
for(const league of ['bra.1','bra.2','por.1','usa.1']){const r=await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/teams?limit=100`);if(!r.ok)throw Error(`${league}: ${r.status}`);const j=await r.json();for(const {team} of j.sports[0].leagues[0].teams){const logo=team.logos?.[0]?.href;if(!logo)continue;for(const name of [team.displayName,team.name,team.shortDisplayName])if(name)out[name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()]=logo;}}
const aliases={'operario ferroviario':'operario pr','sport recife':'sport','atletico-go':'atletico goianiense','gil vicente':'gil vicente','new york red bulls':'red bull new york','red bull bragantino':'red bull bragantino','atletico-mg':'atletico-mg','botafogo-sp':'botafogo-sp'};
for(const [alias,key] of Object.entries(aliases))if(out[key])out[alias]=out[key];
fs.writeFileSync('public/club-logos.json',JSON.stringify(out));
const games=JSON.parse(fs.readFileSync('../catalog-published.json')).sports.data;for(const game of games.filter(x=>x.category==='Futebol')){for(const name of game.title.split(/\s+x\s+/i)){const k=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();console.log(name,!!out[k]);}}
