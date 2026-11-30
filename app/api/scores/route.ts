import {getCatalog} from '../../../lib/catalog.mjs';
import {getScores} from '../../../lib/scores.mjs';
export async function GET(){
 const catalog=await getCatalog();
 if(!catalog.sports.updated_at)return Response.json({error:'A grade está indisponível.',data:{}},{status:503,headers:{'Cache-Control':'no-store'}});
 const result=await getScores(catalog.sports.data);
 return Response.json(result,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
