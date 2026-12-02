import {mountPlayer} from './mosaic-player.js?v=audio-1';

function node(tag, cls, label) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (label) el.textContent = label;
  return el;
}

function button(label, hint, action, pressed) {
  const el = node('button', '', label);
  el.type = 'button';
  el.title = hint;
  el.setAttribute('aria-label', hint);
  if (pressed !== undefined) el.setAttribute('aria-pressed', String(pressed));
  el.onclick = action;
  return el;
}

export function createMosaic(root, {title, time, status, eventDate}) {
  root.innerHTML = `
    <div class="mx-heading"><span class="eyebrow">SALA DE TRANSMISSÃO</span><h1>Mosaico</h1><p>Escolha de dois a seis jogos para assistir lado a lado.</p></div>
    <div class="mx-layout"><div class="mx-stage"></div>
    <aside class="mx-panel"><div class="mx-panel-head"><h2>Suas telas</h2><span class="mx-count"></span></div>
    <div class="mx-selection"></div><label class="mx-size" hidden>Tamanho do destaque <input type="range" min="48" max="78" value="62"></label>
    <button type="button" class="mx-start"></button><p class="mx-hint" role="status"></p>
    <div class="mx-search"><label>Adicionar jogos<input type="search" placeholder="Buscar na grade"></label></div>
    <div class="mx-options"></div></aside></div>`;
  const get = selector => root.querySelector(selector);
  const stage = get('.mx-stage'), search = get('.mx-search input'), size = get('.mx-size input');
  const picked = new Map(), tiles = new Map();
  let games = [], active = false, playing = false, focused = null, sound = null;
  const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function options() {
    const list = get('.mx-options');
    list.replaceChildren();
    const query = fold(search.value.trim());
    for (const game of games) {
      const name = title(game);
      if (!fold(name + ' ' + (game.competition || '')).includes(query)) continue;
      const chosen = picked.has(game.id);
      const opt = button('', (chosen ? 'Remover ' : 'Adicionar ') + name, () => toggle(game), chosen);
      opt.className = 'mx-option';
      opt.disabled = !chosen && picked.size === 6;
      opt.append(node('strong', '', name), node('small', '', status(game) + ' · ' + time(game)), node('span','',chosen ? '✓' : '+'));
      list.append(opt);
    }
    if (!list.childElementCount) list.append(node('p','mx-hint',query ? 'Nenhum jogo encontrado.' : 'Aguardando jogos com transmissão na grade.'));
  }

  function removeTile(id) {
    const tile = tiles.get(id);
    if (!tile) return;
    tile.player?.dispose();
    tile.el.remove();
    tiles.delete(id);
  }

  function toggle(game) {
    if (picked.has(game.id)) {
      picked.delete(game.id);
      removeTile(game.id);
      if (sound === game.id) sound = picked.keys().next().value ?? null;
      if (focused === game.id) focused = null;
      if (picked.size < 2) playing = false;
    } else if (picked.size < 6) {
      picked.set(game.id, game);
      sound ??= game.id;
    }
    draw();
  }

  function preview(game, suspended = false) {
    const el = node('div','mx-preview');
    const logos = node('div','mx-logos');
    for (const team of [game.teams?.home, game.teams?.away]) {
      if (team?.logo && /^https?:\/\//i.test(team.logo)) {
        const img = node('img');
        img.alt = team.name || '';
        img.dataset.fallback = (team.name || 'FC').slice(0, 3).toUpperCase();
        if (team.logoAlternates?.length) img.dataset.crestAlternates = JSON.stringify(team.logoAlternates);
        img.src = team.logo;
        logos.append(img);
      } else logos.append(node('b','',(team?.name || game.category || 'TV').slice(0,3).toUpperCase()));
    }
    el.append(logos, node('small','',time(game) + ' · ' + status(game)));
    if (suspended) el.append(node('small','mx-suspended','Pausado · selecione o som'));
    return el;
  }

  function draw() {
    stage.querySelector('.mx-empty')?.remove();
    stage.dataset.count = picked.size;
    stage.classList.toggle('has-focus', Boolean(focused));
    stage.style.setProperty('--mx-focus-width', size.value + '%');
    get('.mx-size').hidden = !focused;
    get('.mx-count').textContent = picked.size + ' / 6';
    const rows = get('.mx-selection');
    rows.replaceChildren();
    // Silence the previous tile before mounting or unmuting the selected one.
    for (const [id, tile] of tiles) {
      if (id !== sound && tile.audible) {
        tile.player?.setAudible(false);
        tile.audible = false;
      }
    }
    let suspended = false;
    for (const [id, game] of picked) {
      let tile = tiles.get(id);
      if (!tile) {
        const el = node('article','mx-tile'), screen = node('div','mx-screen');
        el.append(screen, node('div','mx-caption',title(game))); stage.append(el);
        tile = {el,screen,player:null,provider:0}; tiles.set(id,tile);
        if (game.embeds.length > 1) {
          const select = node('select');
          select.setAttribute('aria-label','Servidor de ' + title(game));
          game.embeds.forEach((embed, index) => select.add(new Option(embed.provider || 'Servidor ' + (index+1), index)));
          select.onchange = () => {
            tile.provider = Number(select.value);
            tile.player?.dispose();
            tile.player = null;
            draw();
          };
          el.lastElementChild.append(select);
        }
      }
      tile.el.classList.toggle('is-focus', focused === id);
      if (playing) {
        const audible = sound === id;
        if (!tile.player) tile.player = mountPlayer(tile.screen, game, audible, tile.provider, () => preview(game, true));
        else if (tile.audible !== audible) tile.player.setAudible(audible);
        tile.audible = audible;
        suspended ||= !audible && tile.player.audioMode === 'selected-only';
      } else {
        tile.player?.dispose();
        tile.player = null;
        tile.audible = false;
        tile.screen.replaceChildren(preview(game));
      }
      const row = node('div','mx-row'), actions = node('div','mx-actions');
      const name = title(game);
      actions.append(
        button(sound === id ? 'Som selecionado' : 'Som', 'Escolher áudio de ' + name, () => {sound=id;draw();}, sound===id),
        button(focused === id ? 'Restaurar' : 'Ampliar', 'Alternar destaque de ' + name, () => {focused=focused===id?null:id;draw();}, focused===id),
        button('×','Remover ' + name,()=>toggle(game))
      );
      row.append(node('strong','mx-row-name',name),actions); rows.append(row);
    }
    if (!picked.size) {
      const empty = node('div','mx-empty');
      empty.append(node('h2','','Monte seu mosaico'),node('p','','Selecione os jogos na lista para distribuir as telas.'));
      stage.append(empty);
    }
    const start = get('.mx-start');
    start.disabled = picked.size < 2;
    start.textContent = playing ? 'Parar transmissões' : 'Reproduzir mosaico';
    get('.mx-hint').textContent = suspended ? 'Players externos sem controle de áudio ficam pausados até você selecionar o som deles.' : '';
    options();
  }

  search.oninput = options;
  size.oninput = () => stage.style.setProperty('--mx-focus-width', size.value+'%');
  get('.mx-start').onclick = () => {playing = !playing; draw();};
  return {
    update(visible, events) {
      root.hidden = !visible;
      if (!visible) {
        if (active) {playing=false; for (const id of tiles.keys()) removeTile(id);}
        active = false; return;
      }
      games = events.filter(e=>e.status!=='finished' && e.embeds?.length).sort((a,b)=>
        Number(b.status==='live')-Number(a.status==='live') || eventDate(a)-eventDate(b));
      for (const game of games) if (picked.has(game.id)) picked.set(game.id, game);
      if (active) options(); else draw();
      active = true;
    }
  };
}
