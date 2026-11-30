export function selectHighlights(events, limit=3) {
  const unique = [...new Map(events.filter(e=>e.teams?.home?.name&&e.teams?.away?.name&&['live','upcoming'].includes(e.status)).map(e=>[e.id,e])).values()];
  const rank = {live:0,upcoming:1,finished:2};
  const timestamp = e => e.start_timestamp ? Number(e.start_timestamp)*1000 : Date.parse(String(e.start_time||'').replace(' ','T')+(/Z$|[+-]\d\d:\d\d$/.test(e.start_time||'')?'':'-03:00'))||0;
  return unique.sort((a,b)=>(rank[a.status]??3)-(rank[b.status]??3)||(a.status==='finished'?timestamp(b)-timestamp(a):timestamp(a)-timestamp(b))||Number(!!b.popular)-Number(!!a.popular)).slice(0,limit);
}
