import {getLeague,LEAGUES} from '../../../lib/leagues.mjs';
export async function GET(request:Request){
 const params=new URL(request.url).searchParams,league=params.get('league')||'bra.1',date=params.get('date');
 if(!LEAGUES.some(l=>l.id===league)||date&&(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date))return Response.json({error:'Liga ou data inválida.'},{status:400});
 try{return Response.json(await getLeague(league,date),{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
 catch{return Response.json({error:'A fonte pública não respondeu. Tente novamente em instantes.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
