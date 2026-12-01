import html from '../app/index-template.html';
import {createCatalogService} from '../lib/catalog.mjs';
import {getLeague,LEAGUES} from '../lib/leagues.mjs';
import {getScores} from '../lib/scores.mjs';
import {resolvePlayer} from '../lib/player.mjs';

export class Grade {
  constructor(state) {
    const sql = state.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, body TEXT, saved INTEGER)');
    const cache = {
      match: async request => {
        const row = sql.exec('SELECT body FROM cache WHERE key=? AND saved>?', request.url, Date.now()-86400000).toArray()[0];
        return row ? new Response(row.body) : undefined;
      },
      put: async (request,response) => {
        const body = await response.text();
        sql.exec('INSERT OR REPLACE INTO cache VALUES (?,?,?)', request.url,body,Date.now());
      }
    };
    this.read = createCatalogService({cache});
  }
  async fetch() {return Response.json(await this.read());}
}
function grade(env) {return env.GRADE.get(env.GRADE.idFromName('principal')).fetch('https://internal/catalog');}
export default {
  async scheduled(controller,env,ctx) {ctx.waitUntil(grade(env).then(async response=>{await response.arrayBuffer();}));},
  async fetch(request,env) {
    const {pathname,searchParams:q}=new URL(request.url);
    if (pathname==='/') return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      if (pathname==='/api/standings') {
        const league=q.get('league')||'bra.1';
        if(!LEAGUES.some(x=>x.id===league)) return Response.json({error:'Liga inválida'},{status:400});
        return Response.json(await getLeague(league,q.get('date')));
      }
      const catalog=await (await grade(env)).json();
      if(pathname==='/api/catalog') return Response.json(catalog);
      if(pathname==='/api/scores') return Response.json(await getScores(catalog.sports.data));
      if(pathname==='/api/player'){
        const list=q.get('kind')==='channel'?catalog.channels.data:catalog.sports.data;
        const embed=list.find(x=>x.id===q.get('id'))?.embeds?.[Number(q.get('provider')||0)];
        if(embed)return Response.json(await resolvePlayer(embed));
      }
      return Response.json({error:'Indisponível'},{status:404});
    }catch{return Response.json({error:'Fonte indisponível'},{status:503});}
  }
};