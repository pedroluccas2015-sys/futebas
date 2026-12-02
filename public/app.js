import {createMosaic} from './mosaic.js?v=landscape-2';
import {fetchFutebas,pagesMode} from './github-transport.js?v=event-order-1';
import {configurePlayerSandbox} from './player-policy.js?v=2';
import {createLeagueView} from './leagues-ui.js?v=17';
import {waitForEventStart} from './event-start.js';
import {selectHighlights} from './catalog-ui.js?v=active-14';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const API='/api/catalog';
const leagueView=createLeagueView(document.querySelector('#league-content'));
const mosaic=createMosaic(document.querySelector('#mosaic-view'), {title,time,status,eventDate});
let scoreData={},scoreBusy=false,scoreChecked=null,scoreError=false,scoreAttempt=0;
async function refreshScores(){if(scoreBusy||state.view!=='agenda'||document.hidden)return;scoreBusy=true;scoreAttempt=Date.now();try{const r=await fetchFutebas('/api/scores',{cache:'no-store',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error();const body=await r.json();scoreData=body.data||{};scoreChecked=body.checked_at;scoreError=body.partial;}catch{scoreError=true;}finally{scoreBusy=false;if(state.view==='agenda')render();}}
setInterval(()=>{if(state.view==='agenda'&&!document.hidden&&Date.now()-scoreAttempt>=30000)void refreshScores();},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshScores();});
window.addEventListener('online',()=>void refreshScores());
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL=u=>{if(!u)return '';try{const v=new URL(u,location.href);return ['https:','http:'].includes(v.protocol)?v.href:'';}catch{return '';}};
const readSaved=()=>{try{const a=JSON.parse(localStorage.getItem('futebas-favorites')||'[]');return new Set(Array.isArray(a)?a:[]);}catch{return new Set();}};
const state={sports:[],channels:[],view:'inicio',category:'all',query:'',status:'all',competition:'all',date:'',favorites:readSaved(),hero:0,selected:null,refreshing:false,updated:null,stale:true};
const fmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
const dateFmt=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit'});
const dateKey=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
function eventDate(e){if(e.start_timestamp)return new Date(e.start_timestamp*1000);let v=e.start_time||'';if(/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(v))v=v.replace(' ','T')+'-03:00';return new Date(v);}
function time(e){const d=eventDate(e);return isNaN(d)?'A confirmar':fmt.format(d);}
function date(e){const d=eventDate(e);return isNaN(d)?'Data a confirmar':dateFmt.format(d);}
function status(e){if(e.status_inferred&&e.status==='live')return 'Horário iniciado';return {live:'Ao vivo',upcoming:'Em breve',finished:'Encerrado'}[e.status]||'A confirmar';}
const key=e=>(e.kind==='channel'?'channel:':'event:')+e.id;
const normalized=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function title(e){return e.title||e.name||'Transmissão';}
function find(k){return [...state.sports,...state.channels].find(e=>key(e)===k);}
function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('visible'),2400);}
function save(k){state.favorites.has(k)?state.favorites.delete(k):state.favorites.add(k);let persistent=true;try{localStorage.setItem('futebas-favorites',JSON.stringify([...state.favorites]));}catch{persistent=false;}render();renderHero();updatePlayerSave();toast(persistent?(state.favorites.has(k)?'Adicionado à sua lista':'Removido da sua lista'):'Lista atualizada nesta sessão.');}
function crest(team) {
  if (!team) return '';
  const label = escape((team.name || 'FC').slice(0, 3).toUpperCase());
  if (!team.logo) return `<span class="fallback-crest">${label}</span>`;
  const alternates = team.logoAlternates?.length
    ? ` data-crest-alternates="${escape(JSON.stringify(team.logoAlternates))}"` : '';
  return `<img src="${escape(team.logo)}" alt="Escudo ${escape(team.name)}" loading="lazy" data-fallback="${label}"${alternates}>`;
}
document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image.classList.contains('event-poster')) {
    image.remove();
    return;
  }
  if (image.dataset.crestAlternates) {
    const [next, ...remaining] = JSON.parse(image.dataset.crestAlternates);
    if (remaining.length) image.dataset.crestAlternates = JSON.stringify(remaining);
    else delete image.dataset.crestAlternates;
    image.src = next;
    return;
  }
  if (!image.dataset.fallback && image.closest('.league-team')) {
    image.remove();
    return;
  }
  const fallback = document.createElement('span');
  fallback.className = 'fallback-crest';
  fallback.textContent = image.dataset.fallback || 'TV';
  image.replaceWith(fallback);
}, true);
function card(e){const saved=state.favorites.has(key(e));const saveButton=`<button class="save-button ${saved?'saved':''}" data-save="${escape(key(e))}" aria-label="${saved?'Remover':'Adicionar'} ${escape(title(e))} ${saved?'da':'à'} minha lista" aria-pressed="${saved}">${saved?'✓':'+'}</button>`;
if(e.kind==='channel')return `<article class="card channel-card">${saveButton}<button class="card-main" data-play="${escape(key(e))}" aria-label="Assistir ${escape(title(e))}"><div class="channel-art" data-channel="${escape(e.id)}">${e.logo_url&&safeURL(e.logo_url)?`<img src="${escape(safeURL(e.logo_url))}" alt="${escape(title(e))}" loading="lazy">`:`<span class="channel-word">${escape(title(e))}</span>`}</div><div class="card-info"><h3>${escape(title(e))}</h3>${e.epg?.current?.title?`<p class="channel-now">${escape(e.epg.current.title)}</p>`:""}<div class="card-bottom"><span>${escape(e.category)}</span><span class="provider-tag">▶ Assistir</span></div></div></button></article>`;
return `<article class="card">${saveButton}<button class="card-main" data-play="${escape(key(e))}" aria-label="Ver transmissão ${escape(title(e))}"><div class="match-art" style="--tint:${/^#[a-f0-9]{6}$/i.test(e.tint)?e.tint:'#17452e'}">${safeURL(e.poster)?`<img class="event-poster" src="${escape(safeURL(e.poster))}" alt="" loading="lazy">`:""}<span class="badge ${e.status==='live'?'live':''}">${escape(status(e))}</span>${e.category==='UFC/MMA'?'<span class="ufc-art">UFC</span>':`${crest(e.teams?.home)}<span class="versus">×</span>${crest(e.teams?.away)}`}<span class="art-label">${escape(e.competition||e.category)}</span><span class="match-time">${escape(time(e))}</span><span class="play-hover"><span>▶</span></span></div><div class="card-info"><span>${escape(e.competition||e.category)}</span><h3>${escape(title(e))}</h3><div class="card-bottom"><span>${escape(date(e))} · ${escape(time(e))}</span><span class="provider-tag">${escape(e.embeds?.[0]?.provider||(e.tops_url?'Canais Tops ↗':'Consultar canais'))} ↗</span></div></div></button></article>`;}
let railId=0;
function rail(heading,items,subtitle=''){if(!items.length)return '';const id='rail-'+(++railId);return `<section class="rail-section"><div class="section-heading"><div><h2><span class="accent"></span>${escape(heading)} <small>${items.length} ${items[0].kind==='channel'?'canais':'eventos'}</small></h2>${subtitle?`<div class="section-subtitle">${escape(subtitle)}</div>`:''}</div><div class="rail-buttons"><button data-scroll="${id}" data-direction="-1" aria-label="Anterior: ${escape(heading)}">‹</button><button data-scroll="${id}" data-direction="1" aria-label="Próximo: ${escape(heading)}">›</button></div></div><div class="rail" id="${id}">${items.map(card).join('')}</div></section>`;}
function matches(e){const text=normalized([title(e),e.category,e.competition,...(e.embeds||[]).map(x=>x.provider),e.teams?.home?.name,e.teams?.away?.name].join(' '));return (!state.query||text.includes(normalized(state.query)))&&(state.category==='all'||e.category===state.category)&&(state.status==='all'||(e.kind!=='channel'&&e.status===state.status))&&(state.competition==='all'||e.competition===state.competition)&&(!state.date||(e.kind!=='channel'&&!isNaN(eventDate(e))&&dateKey(eventDate(e))===state.date));}
function empty(){return '<div class="empty"><h2>Nada por aqui. Por enquanto.</h2><p>'+ (state.view==='lista'&&!state.query&&state.category==='all'?'Toque no + de um jogo ou canal para montar sua lista.':'Nenhum resultado para estes filtros na grade disponível.')+'</p><button class="primary" data-reset>Explorar o catálogo</button></div>';}
function agenda(events){const info=`<div class="score-info"><div><strong>Placares · ESPN</strong><p>${scoreChecked?'Consultado em '+escape(new Date(scoreChecked).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})):'Consultando placares…'}${scoreError?' · Atualização parcial ou indisponível':''}</p><small>Consulta a cada 30 segundos com esta aba aberta. A cobertura e o tempo de atualização dependem da fonte.</small></div><button id="scores-refresh" ${scoreBusy?'disabled':''}>↻ Atualizar placares</button></div>`;if(!events.length)return info+empty();const grouped={};for(const e of [...events].sort((a,b)=>eventDate(a)-eventDate(b)))(grouped[date(e)]??=[]).push(e);return info+Object.entries(grouped).map(([day,list])=>`<section><h2 class="page-heading">${escape(day)} <span class="section-subtitle">· Horário de Brasília</span></h2>${list.map(e=>{const raw=scoreData[e.id],age=raw?Date.now()-Date.parse(raw.updated_at):Infinity,s=age<300000?raw:null,old=s&&(s.stale||scoreError||age>90000);return `<article class="agenda-row"><time>${escape(time(e))}</time><div class="agenda-teams">${crest(e.teams?.home)}${crest(e.teams?.away)}<div><strong>${escape(title(e))}</strong><small>${escape(e.competition)} · ${escape(e.embeds?.map(x=>x.provider).join(' · ')||'Canal a confirmar')}</small></div></div><div class="agenda-score ${s?.state==='live'&&!old?'is-live':''}"><strong>${s?.home_score!=null?escape(s.home_score)+' : '+escape(s.away_score):'—'}</strong><small>${s?escape(s.label)+(s.clock?' · '+escape(s.clock):'')+(old?' · Dados anteriores':''):e.category==='Futebol'?'Sem placar disponível':'Sem cobertura de placar'}</small>${s?`<a href="${escape(safeURL(s.source_url))}" target="_blank" rel="noopener noreferrer">ESPN · ${escape(new Date(s.updated_at).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo'}))} ↗</a>`:''}</div><button data-play="${escape(key(e))}">Ver transmissão ↗</button></article>`;}).join('')}</section>`).join('');}
function render(){leagueView.setActive(state.view==='classificacoes');document.body.classList.toggle('standings-view',state.view==='classificacoes');$('#content').hidden=state.view==='classificacoes';const inMosaic=state.view==='mosaico';mosaic.update(inMosaic,state.sports);document.body.classList.toggle('mosaic-open',inMosaic);if(inMosaic){document.body.classList.add('hero-hidden');$('#featured').hidden=true;$('#content').hidden=true;$$('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===state.view));return;}railId=0;let sports=[...state.sports].filter(matches).sort((a,b)=>({live:0,upcoming:1,finished:2}[a.status]??3)-({live:0,upcoming:1,finished:2}[b.status]??3)||(a.status==="finished"?eventDate(b)-eventDate(a):eventDate(a)-eventDate(b))),channels=state.channels.filter(matches);document.body.classList.toggle('hero-hidden',state.view!=='inicio');$$('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===state.view));$$('[data-category]').forEach(b=>{b.classList.toggle('selected',b.dataset.category===state.category);b.setAttribute('aria-pressed',b.dataset.category===state.category);});$('#page-title').textContent={inicio:'Seu próximo play.',jogos:'A bola está com você.',canais:'Sua TV, do seu jeito.',agenda:'Não perca o apito inicial.',lista:'Minha lista.',classificacoes:'A disputa, posição por posição.'}[state.view];let html='';
if(state.view==='agenda')html=agenda(sports);else if(state.view==='lista'){const items=[...sports,...channels].filter(e=>state.favorites.has(key(e)));html=items.length?`<div class="section-subtitle">${items.length} favoritos · Salvos neste navegador</div><section class="grid rail-section">${items.map(card).join('')}</section>`:empty();}else if(state.view==='canais'){for(const category of [...new Set(channels.map(e=>e.category))])html+=rail(category,channels.filter(e=>e.category===category));}else if(state.view==='jogos'){html=sports.length?`<section class="grid rail-section">${sports.map(card).join('')}</section>`:empty();}else{html+=rail(sports.some(e=>e.status==='live')?'Acontecendo agora':'Jogos em destaque',sports.some(e=>e.status==='live')?sports.filter(e=>e.status==='live'):sports.filter(e=>e.category==='Futebol'),'Escolha o jogo. Encontre sua transmissão.');html+=rail('A TV aberta está aqui',channels.filter(e=>e.category==='Canais Abertos'));html+=rail('O esporte não para',channels.filter(e=>e.category==='Esportes'));for(const category of [...new Set(channels.map(e=>e.category))].filter(c=>!['Canais Abertos','Esportes'].includes(c)))html+=rail(category,channels.filter(e=>e.category===category));html+=rail('Dentro do octógono',sports.filter(e=>e.category==='UFC/MMA'));html+=rail('Mais esportes',sports.filter(e=>!['Futebol','UFC/MMA'].includes(e.category)));}
$('#content').innerHTML=html||empty();renderFeatured();observeCards();}
function renderFeatured(){
  const section=$('#featured');if(!section)return;
  section.hidden=state.view!=='inicio';if(section.hidden)return;
  const events=heroItems();
  section.innerHTML='<div class="featured-heading"><div><span class="eyebrow">SELEÇÃO FUTEBAS</span><h2>Três destaques. Toda a emoção.</h2></div><span class="featured-update"><i></i> Acompanha a grade do dia</span></div><div class="featured-grid">'+Array.from({length:3},(_,i)=>{
    const e=events[i];
    if(!e)return `<article class="featured-card featured-placeholder"><span class="featured-rank">0${i+1}</span><h3>O próximo destaque vem aí.</h3><p>Este espaço será atualizado quando a fonte publicar novos jogos.</p></article>`;
    const saved=state.favorites.has(key(e));
    return `<article class="featured-card featured-theme-${i+1} reveal" style="--order:${i}"><span class="featured-rank">0${i+1}</span><div class="featured-card-top"><span>${escape(e.competition||e.category)}</span><span class="featured-state ${e.status==='live'?'live':''}">${escape(status(e))}</span></div><div class="featured-shields">${crest(e.teams.home)}<span>×</span>${crest(e.teams.away)}</div><div class="featured-copy"><span class="featured-date">${escape(date(e))} <b>·</b> ${escape(time(e))} <small>Brasília</small></span><h3>${escape(title(e))}</h3><p>${escape(e.embeds?.map(p=>p.provider).slice(0,2).join(' · ')||'Transmissão a confirmar')}</p></div><div class="featured-actions"><button class="featured-play" data-play="${escape(key(e))}"><span>▶</span> Ver transmissão</button><button class="featured-save ${saved?'saved':''}" aria-label="${saved?'Remover':'Adicionar'} destaque ${escape(title(e))} ${saved?'da':'à'} lista" aria-pressed="${saved}" data-save="${escape(key(e))}">${saved?'✓':'＋'}</button></div></article>`;
  }).join('')+'</div>';
}
let revealObserver;
function observeCards(){
  if(!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  revealObserver??=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('entered');revealObserver.unobserve(entry.target);}},{threshold:.08});
  document.querySelectorAll('.reveal:not(.entered)').forEach(el=>revealObserver.observe(el));
}

function heroItems(){return selectHighlights(state.sports);}
function renderHero(){const items=heroItems();state.hero=Math.min(state.hero,Math.max(0,items.length-1));const e=items[state.hero%items.length];if(!e){$('#hero').hidden=true;return;}$('#hero').hidden=false;$('#hero-title').innerHTML=`${escape(e.teams.home.name.toUpperCase())} <small>×</small><br>${escape(e.teams.away.name.toUpperCase())}`;$('#hero-meta').innerHTML=`${escape(e.competition||'FUTEBOL').toUpperCase()} <span>•</span> DESTAQUE DA GRADE`;$('#hero-info').innerHTML=`<span class="state">${escape(status(e))}</span><span>${escape(date(e))} · ${escape(time(e))}</span><span>${escape(e.embeds?.[0]?.provider||'Consultar')}</span><span class="quality">${escape(e.embeds?.[0]?.quality||'TV')}</span>`;$('#hero-crest').innerHTML=`${crest(e.teams.home)}<span class="versus">VS</span>${crest(e.teams.away)}`;$('#hero-save').innerHTML=`<span>${state.favorites.has(key(e))?'✓':'＋'}</span> Minha lista`;$('#hero-save').setAttribute('aria-pressed',state.favorites.has(key(e)));$('#hero-pagination').innerHTML=items.map((x,i)=>`<button class="${i===state.hero?'active':''}" data-hero="${i}" aria-label="Destacar ${escape(title(x))}" aria-pressed="${i===state.hero}"></button>`).join('');$('.hero-side span').textContent=`0${state.hero+1} / 0${items.length}`;}
function navigate(view){heroLastChange=Date.now();state.view=view;state.category='all';state.status='all';state.competition='all';state.date='';state.query='';syncInputs();history.replaceState(null,'','#'+view);render();if(view==='mosaico')void mosaic.enterFullscreen();if(view==='agenda')void refreshScores();window.scrollTo({top:0,behavior:'smooth'});}
function syncInputs(){$('#search').value=state.query;$('#status').value=state.status;$('#competition').value=state.competition;$('#date').value=state.date;}
function reset(){state.category='all';state.query='';state.status='all';state.competition='all';state.date='';if(state.view==='lista')state.view='inicio';syncInputs();render();}
function updatePlayerSave(){if(state.selected)$('#player-save').textContent=(state.favorites.has(key(state.selected))?'✓':'＋')+' Minha lista';}
let cancelEventWait=()=>{};
async function mountEmbed(){
  cancelEventWait();
  const item=state.selected;if(!item)return;
  const generation=++playerGeneration;
  const index=Number($('#provider').value)||0;
  const embed=item.embeds?.[index];
  const original=safeURL(embed?.embed_url);
  if(!original && item.tops_url){$('#player-container').innerHTML='<div class="player-message"><strong>Servidores no Canais Tops</strong>Use o link abaixo para escolher o servidor na página da partida.</div>';$('#player-note').textContent='O Canais Tops disponibiliza esses servidores na própria página.';return;}
  if(!original){$('#player-container').innerHTML='<div class="player-message"><strong>Transmissão indisponível</strong>Consulte a página de origem ou escolha outro servidor.</div>';return;}
  $('#player-container').innerHTML='<div class="player-message">Conectando à transmissão…</div>';
  let url=original,warning='';
  try{
    const response=await fetch(`/api/player?kind=${encodeURIComponent(item.kind)}&id=${encodeURIComponent(item.id)}&provider=${index}`,{cache:'no-store',signal:AbortSignal.timeout(20000)});
    const result=await response.json();
    if(response.ok&&safeURL(result.url))url=safeURL(result.url);
    if(result.error)warning=result.error+' ';
  }catch{warning=pagesMode()?'':'A consulta ao servidor demorou. ';}
  if(generation!==playerGeneration||state.selected!==item)return;
  const frame=document.createElement('iframe');configurePlayerSandbox(frame,embed,url);frame.src=url;frame.title='Transmissão: '+title(item);
  frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;
  frame.referrerPolicy=embed?.referrer_policy==='no-referrer'?'no-referrer':'strict-origin-when-cross-origin';
  $('#player-container').replaceChildren(frame);
  $('#player-note').textContent=warning+'Se o canal não abrir, use Outro servidor ou selecione uma transmissão acima. O vídeo é fornecido por um player externo.';
}

function openPlayer(k){const e=find(k);if(!e)return;cancelEventWait();state.selected=e;$('#player-title').textContent=title(e);$('#player-category').textContent=e.category||'TRANSMISSÃO';$('#provider').innerHTML=(e.embeds||[]).map((p,i)=>`<option value="${i}">${escape(p.provider||'Servidor '+(i+1))} · ${escape(p.quality||'TV')}</option>`).join('');$('#provider').disabled=!e.embeds?.length;$('#source-link').textContent=e.tops_url?'Ver servidores no Canais Tops ↗':'Abrir na página de origem ↗';$('#source-link').href=safeURL(e.tops_url||e.source_url)||`https://reidoscanais.im/${e.kind==='channel'?'canal':'assistir'}/${encodeURIComponent(e.id)}`;updatePlayerSave();$('#player-note').textContent='Transmissão incorporada de um provedor externo. A reprodução não é garantida.';if(e.kind==='event'&&e.status!=='finished'&&eventDate(e).getTime()>Date.now()){
  $('#player-container').innerHTML='<div class="player-message upcoming-message"><span class="upcoming-symbol" aria-hidden="true">◷</span><strong>A emoção começa em breve!</strong><p>O jogo está marcado para <b>'+escape(date(e))+' às '+escape(time(e))+'</b> (horário de Brasília).</p><p>O player será liberado automaticamente no horário do evento.</p><button class="primary" id="load-upcoming">Assistir ao canal mesmo assim ▶</button></div>';
  $('#load-upcoming').onclick=()=>void mountEmbed();
  cancelEventWait=waitForEventStart(eventDate(e).getTime(),()=>{if(state.selected===e)void mountEmbed();});
}else if(e.status==='finished'&&e.kind==='event'){$('#player-container').innerHTML='<div class="player-message"><strong>O apito final já soou.</strong>Este evento está marcado como encerrado na grade.<br>O player pode estar fora do ar ou exibindo outra programação.<br><button class="primary" id="load-finished">Abrir player mesmo assim ▶</button></div>';$('#load-finished').onclick=mountEmbed;}else mountEmbed();$('#player-dialog').showModal();document.body.classList.add('modal-open');}
function closePlayer(){$('#player-dialog').close();}
$('#player-dialog').addEventListener('close',()=>{playerGeneration++;cancelEventWait();$('#player-container').replaceChildren();document.body.classList.remove('modal-open');state.selected=null;});
$('#player-dialog').addEventListener('click',e=>{if(e.target===$('#player-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePlayer();}});
$('#close-player').onclick=closePlayer;$('#provider').onchange=mountEmbed;$('#reload-player').onclick=mountEmbed;$('#next-provider').onclick=()=>{const select=$('#provider');if(select.options.length>1){select.value=String((Number(select.value)+1)%select.options.length);void mountEmbed();}else toast('A fonte disponibilizou apenas um servidor para este canal.');};$('#player-save').onclick=()=>state.selected&&save(key(state.selected));$('#fullscreen').onclick=async()=>{try{await $('#player-container').requestFullscreen();}catch{toast('Use o botão de tela cheia dentro do player.');}};
document.addEventListener('click',e=>{const b=e.target.closest('button,a.brand');if(!b)return;if(b.matches('a.brand')){e.preventDefault();navigate('inicio');}if(b.id==='scores-refresh')void refreshScores();if(b.dataset.view)navigate(b.dataset.view);if(b.dataset.category){state.category=b.dataset.category;render();}if(b.dataset.save)save(b.dataset.save);if(b.dataset.play)openPlayer(b.dataset.play);if(b.dataset.scroll)document.getElementById(b.dataset.scroll)?.scrollBy({left:document.getElementById(b.dataset.scroll).clientWidth*.8*Number(b.dataset.direction),behavior:'smooth'});if(b.dataset.hero!==undefined){void slideHero(Number(b.dataset.hero));}if(b.hasAttribute('data-reset'))reset();});
function showFilters(force){const p=$('#filter-panel');p.hidden=force===undefined?!p.hidden:!force;$('#filter-toggle').setAttribute('aria-expanded',!p.hidden);}
$('#filter-toggle').onclick=()=>showFilters();$('#search-toggle').onclick=()=>{if(state.view==='mosaico'){document.querySelector('.mx-search input').focus();return;}showFilters(true);$('#catalog').scrollIntoView({behavior:'smooth'});$('#search').focus({preventScroll:true});};$('#search').oninput=e=>{state.query=e.target.value;render();};$('#status').onchange=e=>{state.status=e.target.value;render();};$('#competition').onchange=e=>{state.competition=e.target.value;render();};$('#date').onchange=e=>{state.date=e.target.value;render();};$('#reset').onclick=reset;$('#hero-play').onclick=()=>{const e=heroItems()[state.hero];if(e)openPlayer(key(e));};$('#hero-save').onclick=()=>{const e=heroItems()[state.hero];if(e)save(key(e));};
function ingest(data,type){if(!Array.isArray(data)||data.some(x=>!x||typeof x.id!=='string'))throw Error('Formato da grade inválido');return data.map(e=>({...e,kind:type}));}
function updateFilters(){const options=[...new Set(state.sports.map(e=>e.competition).filter(Boolean))];$('#competition').innerHTML='<option value="all">Todos os campeonatos</option>'+options.map(c=>`<option>${escape(c)}</option>`).join('');if(!options.includes(state.competition))state.competition='all';$('#competition').value=state.competition;const categories=[...new Set([...state.channels,...state.sports].map(e=>e.category).filter(Boolean))];const known=new Set($$('[data-category]').map(e=>e.dataset.category));categories.filter(c=>!known.has(c)).forEach(c=>{const b=document.createElement('button');b.dataset.category=c;b.textContent=c;$('#chips').append(b);});}
let lastAttempt=0;let clubLogos={};let playerGeneration=0;
const TEAM_LOGOS={'sao paulo':2026,'vasco da gama':3454,'athletico-pr':3458,'palmeiras':2029,'botafogo':6086,'chapecoense':9318,'atletico mineiro':7632,'coritiba':3456,'atlanta united':18418,'inter miami':20232,'america mineiro':6154,'operario pr':18187,'ceara':9969,'juventude':6270};
function enrichTeams(events) {
  return events.map(event => {
    let teams = event.teams;
    if (!teams && event.category === 'Futebol') {
      const names = String(event.title || '').split(/\s+(?:x|vs\.?)\s+/i);
      if (names.length === 2) teams = {home: {name: names[0]}, away: {name: names[1]}};
    }
    if (!teams) return {...event, teams: null};
    const entries = Object.entries(teams).map(([side, team]) => {
      const name = normalized(team?.name).trim();
      const known = event.category === 'Futebol' && Object.hasOwn(clubLogos, name) ? clubLogos[name] : '';
      const id = event.category === 'Futebol' ? (/^assets\/(?:clubs\/)?(\d+)\.png$/.exec(known)?.[1] ||
        (Object.hasOwn(TEAM_LOGOS, name) ? TEAM_LOGOS[name] : null)) : null;
      const espn = id ? `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png` : '';
      const candidates = [known, team?.logo, ...(team?.logoAlternates || []), espn];
      const [logo, ...logoAlternates] = [...new Set(candidates.map(safeURL).filter(Boolean))];
      return [side, {...team, logo, logoAlternates}];
    });
    return {...event, teams: Object.fromEntries(entries)};
  });
}
function storeCatalog(){try{localStorage.setItem('futebas-live-catalog-merged-v2',JSON.stringify({sports:state.sports,channels:state.channels,updated:state.updated}));}catch{}}
function statusText(catalog){
  const stamps=[catalog.sports.updated_at,catalog.channels.updated_at].filter(Boolean).map(x=>new Date(x));
  if(!stamps.length){$('#data-status').textContent='A fonte da grade está indisponível. Nova tentativa automática em 1 minuto.';return;}
  const oldest=new Date(Math.min(...stamps));
  const label=`${dateFmt.format(oldest)} às ${fmt.format(oldest)}`;const missing=(catalog.sources||[]).filter(s=>s.stale).map(s=>s.name).join(" e ");
  $('#data-status').textContent=catalog.stale?`Atualização parcial${missing?" · "+missing+" indisponível":""} · Última grade em ${label}. Nova tentativa automática.`:`Sincronizado com Rei dos Canais, EmbedTV, Canais Tops e Embed Canais · ${label} · ${pagesMode()?"Consulta local a cada minuto / GitHub sincroniza a grade a cada 5 minutos (sujeito a atraso)":"Atualiza a cada minuto"}`;
}
function unavailable(){
  if(state.sports.length||state.channels.length)return;
  $('#content').innerHTML='<div class="empty"><h2>Aguardando a atualização da grade</h2><p>A fonte não respondeu neste momento.<br>Vamos tentar novamente automaticamente. Você também pode atualizar agora.</p><button class="primary" id="retry-source">Tentar novamente</button><p><a href="https://reidoscanais.im/agenda" target="_blank" rel="noopener noreferrer">Consultar a agenda na origem ↗</a></p></div>';
  $('#retry-source').onclick=refresh;
}
async function refresh(){
  if(state.refreshing)return;
  state.refreshing=true;lastAttempt=Date.now();$('#refresh').disabled=true;$('#refresh').textContent='↻ Atualizando…';
  try{
    const response=await fetchFutebas(API,{cache:'no-store',signal:AbortSignal.timeout(22000)});
    const catalog=await response.json();
    if(!catalog.sports||!catalog.channels)throw Error('Resposta inválida');
    for(const name of ['sports','channels']){
      const section=catalog[name];
      if(section.updated_at){state[name]=ingest(section.data,name==='sports'?'event':'channel');if(name==='sports')state.sports=enrichTeams(state.sports);}
    }
    state.stale=catalog.stale;
    if(catalog.sports.updated_at||catalog.channels.updated_at){state.updated=catalog.checked_at;storeCatalog();}
    state.hero=Math.min(state.hero,Math.max(0,heroItems().length-1));updateFilters();renderHero();render();statusText(catalog);
    if(!response.ok)unavailable();
  }catch{
    state.stale=true;$('#data-status').textContent='Não foi possível atualizar a grade. Tentaremos novamente automaticamente.';unavailable();
  }finally{state.refreshing=false;$('#refresh').disabled=false;$('#refresh').textContent='↻ Atualizar';}
}
$('#refresh').onclick=refresh;
async function init(){
  try{clubLogos=await fetch(new URL("club-logos.json?v=2",document.baseURI)).then(r=>r.json());}catch{}
  // Only restore a previously fetched live catalog. Never use the development snapshot.
  try{const cache=JSON.parse(localStorage.getItem('futebas-live-catalog-merged-v2'));if(cache&&Date.now()-Date.parse(cache.updated)<86400000){state.sports=enrichTeams(ingest(cache.sports,'event'));state.channels=ingest(cache.channels,'channel');state.updated=cache.updated;}}catch{}
  const hash=location.hash.slice(1);if(['inicio','jogos','canais','agenda','lista','classificacoes','mosaico'].includes(hash))state.view=hash;
  $('#today').textContent=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',weekday:'long',day:'numeric',month:'long'}).format(new Date());
  updateFilters();renderHero();render();$('#data-status').textContent='Consultando a grade atual das fontes…';
  void refresh();void refreshScores();
  setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-lastAttempt>=60000)void refresh();},15000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastAttempt>=60000)void refresh();});
  window.addEventListener('online',()=>void refresh());
}

let heroMoving=false,heroPaused=false,heroLastChange=Date.now();
async function slideHero(index,direction){
  const count=heroItems().length;if(count<2||heroMoving)return;
  const next=((index%count)+count)%count;heroLastChange=Date.now();if(next===state.hero)return;
  heroMoving=true;
  const sign=direction|| (next>state.hero?1:-1);
  const targets=[$('.hero-content'),$('#hero-crest')];
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{
    if(!reduce)await Promise.all(targets.map(el=>el.animate([{opacity:1,translate:'0px 0px'},{opacity:0,translate:(-sign*140)+'px 0px'}],{duration:220,easing:'ease-in',fill:'none'}).finished));
    state.hero=next%Math.max(1,heroItems().length);renderHero();
    if(!reduce)await Promise.all(targets.map(el=>el.animate([{opacity:0,translate:(sign*160)+'px 0px'},{opacity:1,translate:'0px 0px'}],{duration:380,easing:'cubic-bezier(.22,.61,.36,1)',fill:'none'}).finished));
  }finally{heroMoving=false;}
}
$('#hero-prev').onclick=()=>void slideHero(state.hero-1,-1);
$('#hero-next').onclick=()=>void slideHero(state.hero+1,1);
$('#hero-pause').onclick=()=>{
 heroPaused=!heroPaused;heroLastChange=Date.now();
 $('#hero-pause').textContent=heroPaused?'▶':'Ⅱ';
 $('#hero-pause').setAttribute('aria-label',heroPaused?'Retomar troca automática dos destaques':'Pausar troca automática dos destaques');
 $('#hero-pause').setAttribute('aria-pressed',String(heroPaused));
};
let heroPointer=null;
$('#hero').addEventListener('pointerdown',e=>{if(!e.isPrimary||e.target.closest('button,a,input,select'))return;heroPointer={id:e.pointerId,x:e.clientX,y:e.clientY};});
$('#hero').addEventListener('pointerup',e=>{
 const p=heroPointer;heroPointer=null;if(!p||p.id!==e.pointerId)return;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;
 if(Math.abs(dx)>=55&&Math.abs(dx)>Math.abs(dy)*1.4)void slideHero(state.hero+(dx<0?1:-1),dx<0?1:-1);
});
$('#hero').addEventListener('pointercancel',()=>{heroPointer=null;});
setInterval(()=>{
 if(document.visibilityState!=='visible'||state.view!=='inicio'||state.selected||heroPaused){heroLastChange=Date.now();return;}
 if(Date.now()-heroLastChange>=12000)void slideHero(state.hero+1,1);
},250);
document.addEventListener('visibilitychange',()=>{heroLastChange=Date.now();});

init();

$('#dns-retry').onclick=()=>void mountEmbed();
document.querySelectorAll('[data-copy-dns]').forEach(button=>button.addEventListener('click',async()=>{
 const value=button.dataset.copyDns;
 try{await navigator.clipboard.writeText(value);$('#dns-copy-status').textContent='Endereço copiado: '+value;}
 catch{$('#dns-copy-status').textContent='Selecione e copie o endereço manualmente: '+value;}
}));
