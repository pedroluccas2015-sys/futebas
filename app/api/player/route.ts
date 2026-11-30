import {getCatalog} from '../../../lib/catalog.mjs';
import {resolvePlayer} from '../../../lib/player.mjs';
const resolved=new Map<string,{url:string;resolved:boolean;until:number}>();

export async function GET(request:Request){
  const query=new URL(request.url).searchParams;
  const id=query.get('id');const kind=query.get('kind');const index=Number(query.get('provider')||0);
  if(!id||!['event','channel'].includes(kind||'')||!Number.isInteger(index)||index<0)return Response.json({error:'Transmissão inválida.'},{status:400});
  const catalog=await getCatalog();
  const list=kind==='channel'?catalog.channels.data:catalog.sports.data;
  const item=list.find((e:{id:string})=>e.id===id);
  const embed=item?.embeds?.[index];
  if(!embed)return Response.json({error:'Transmissão não encontrada na grade atual.'},{status:404});
  const cached=resolved.get(embed.embed_url);
  if(cached&&cached.until>Date.now())return Response.json(cached,{headers:{'Cache-Control':'no-store'}});
  try{
    const result=await resolvePlayer(embed);const value={...result,until:Date.now()+300000};resolved.set(embed.embed_url,value);
    return Response.json(value,{headers:{'Cache-Control':'no-store'}});
  }catch(error){const message=error instanceof Error&&error.message.startsWith('Servidor de transmissão')?error.message:'Não foi possível consultar este servidor. Tente outra transmissão.';return Response.json({url:embed.embed_url,resolved:false,error:message},{headers:{'Cache-Control':'no-store'}});}
}
