import {mountPlayer} from './mosaic-player.js?v=2';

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
    <div class="mx-compact-tools">
      <button type="button" data-view="inicio" aria-label="Voltar ao início">‹ Início</button>
      <strong>Mosaico</strong>
      <button type="button" class="mx-fullscreen" aria-label="Tela cheia">⛶</button>
      <button type="button" class="mx-games-toggle" aria-controls="mx-game-panel" aria-expanded="true">Jogos</button>
      <button type="button" class="mx-compact-play"></button>
    </div>
    <div class="mx-layout"><div class="mx-stage"></div>
    <aside id="mx-game-panel" class="mx-panel"><div class="mx-panel-head"><h2>Jogos escolhidos</h2><span class="mx-count"></span></div>
    <div class="mx-selection"></div><label class="mx-size" hidden>Tamanho do jogo principal <input type="range" min="48" max="78" value="62"></label>
    <button type="button" class="mx-start"></button>
    <details class="mx-audio-help" open>
      <summary>Como ouvir só um jogo</summary>
      <ol>
        <li>Clique em <strong>Reproduzir mosaico</strong>.</li>
        <li>Deixe o volume ligado no jogo que você quer ouvir.</li>
        <li>Nos outros jogos, silencie <strong>cada vídeo manualmente</strong> pelo ícone de alto-falante do próprio player.</li>
      </ol>
      <p>Se os controles estiverem ocultos, passe o mouse sobre o vídeo ou toque na tela.</p>
    </details>
    <div class="mx-search"><label>Adicionar jogos<input type="search" placeholder="Buscar na grade"></label></div>
    <div class="mx-options"></div></aside></div>`;
  const get = selector => root.querySelector(selector);
  const stage = get('.mx-stage'), search = get('.mx-search input'), size = get('.mx-size input');
  const landscape = window.matchMedia('(orientation: landscape) and (max-height: 600px) and (max-width: 1200px)');
  const gamesToggle = get('.mx-games-toggle'), compactPlay = get('.mx-compact-play');
  const start = get('.mx-start');
  const picked = new Map(), tiles = new Map();
  let games = [], active = false, playing = false, focused = null, enlarged = null;
  const fold = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function setPanel(open) {
    root.classList.toggle('mx-panel-open', open);
    gamesToggle.setAttribute('aria-expanded', String(open));
  }

  async function enterFullscreen() {
    if (!landscape.matches || root.hidden || document.fullscreenElement || !root.requestFullscreen) return;
    try {
      await root.requestFullscreen();
      if (root.hidden && document.fullscreenElement === root) await document.exitFullscreen();
    } catch {
      // The compact layout still fills the viewport when fullscreen is unavailable.
    }
  }

  function togglePlayback() {
    if (picked.size < 2) return;
    playing = !playing;
    if (landscape.matches) {
      setPanel(!playing);
      if (playing) void enterFullscreen();
    }
    draw();
  }

  const audioHelp = get('.mx-audio-help');
  if (landscape.matches) audioHelp.open = false;
  landscape.addEventListener?.('change', ({matches}) => {
    if (matches) audioHelp.open = false;
    else if (document.fullscreenElement === root) void document.exitFullscreen().catch(() => {});
  });
  setPanel(true);
  gamesToggle.onclick = () => {
    setPanel(!root.classList.contains('mx-panel-open'));
    void enterFullscreen();
  };
  get('.mx-fullscreen').onclick = enterFullscreen;
  start.onclick = compactPlay.onclick = togglePlayback;

  function options() {
    const list = get('.mx-options');
    list.replaceChildren();
    const query = fold(search.value.trim());
    for (const game of games) {
      const name = title(game);
      if (!fold(name + ' ' + (game.competition || '')).includes(query)) continue;
      const chosen = picked.has(game.id);
      const start = eventDate(game);
      const hasStart = !isNaN(start);
      const startLabel = hasStart ? 'Início às ' + time(game) : 'Início a confirmar';
      const opt = button('', (chosen ? 'Remover ' : 'Adicionar ') + name + '. ' + startLabel, () => toggle(game), chosen);
      opt.className = 'mx-option';
      opt.disabled = !chosen && picked.size === 6;
      const info = node('span', 'mx-option-info');
      const kickoff = node(hasStart ? 'time' : 'span', '', startLabel);
      if (hasStart) kickoff.dateTime = start.toISOString();
      const meta = node('small', 'mx-option-meta');
      meta.append(kickoff, document.createTextNode(' · ' + status(game)));
      info.append(node('strong', '', name), meta);
      const toggleMark = node('span', 'mx-option-mark', chosen ? '✓' : '+');
      toggleMark.setAttribute('aria-hidden', 'true');
      opt.append(teamCrests(game, true), info, toggleMark);
      list.append(opt);
    }
    if (!list.childElementCount) list.append(node('p','mx-hint',query ? 'Nenhum jogo encontrado.' : 'Aguardando jogos com transmissão na grade.'));
  }

  function expandTile(id, restoreFocus = true) {
    const previous = tiles.get(enlarged);
    if (previous) {
      previous.el.classList.remove('is-enlarged');
      previous.close.hidden = true;
    }
    const next = tiles.get(id);
    enlarged = next ? id : null;
    stage.classList.toggle('has-enlarged', Boolean(next));
    if (next) {
      next.el.classList.add('is-enlarged');
      next.close.hidden = false;
      next.close.focus();
    } else if (restoreFocus) {
      previous?.expand?.focus();
    }
  }

  function removeTile(id) {
    const tile = tiles.get(id);
    if (!tile) return;
    if (enlarged === id) expandTile(null, false);
    tile.player?.dispose();
    tile.el.remove();
    tiles.delete(id);
  }

  function toggle(game) {
    if (picked.has(game.id)) {
      picked.delete(game.id);
      removeTile(game.id);
      if (focused === game.id) focused = null;
      if (picked.size < 2) {
        playing = false;
        setPanel(true);
      }
    } else if (picked.size < 6) {
      picked.set(game.id, game);
    }
    draw();
  }

  function teamCrests(game, miniature = false) {
    const logos = node(miniature ? 'span' : 'div', miniature ? 'mx-option-crests' : 'mx-logos');
    if (miniature) logos.setAttribute('aria-hidden', 'true');
    for (const team of [game.teams?.home, game.teams?.away]) {
      if (miniature && !team) continue;
      if (team?.logo && /^https?:\/\//i.test(team.logo)) {
        const img = node('img');
        img.alt = miniature ? '' : team.name || '';
        if (miniature) img.loading = 'lazy';
        img.dataset.fallback = (team.name || 'FC').slice(0, 3).toUpperCase();
        if (team.logoAlternates?.length) img.dataset.crestAlternates = JSON.stringify(team.logoAlternates);
        img.src = team.logo;
        logos.append(img);
      } else logos.append(node('b','',(team?.name || game.category || 'TV').slice(0,3).toUpperCase()));
    }
    return logos;
  }

  function preview(game) {
    const el = node('div','mx-preview');
    el.append(teamCrests(game), node('small','',time(game) + ' · ' + status(game)));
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
    const audioId = focused ?? picked.keys().next().value;
    for (const [id, tile] of tiles) {
      if (id !== audioId && tile.audible) {
        tile.player?.setAudible(false);
        tile.audible = false;
      }
    }
    for (const [id, game] of picked) {
      let tile = tiles.get(id);
      if (!tile) {
        const el = node('article','mx-tile'), screen = node('div','mx-screen');
        el.append(screen, node('div','mx-caption',title(game))); stage.append(el);
        const close = button('Voltar ao mosaico', 'Voltar ao mosaico', () => expandTile(null));
        close.className = 'mx-close-enlarged';
        close.hidden = true;
        el.append(close);
        tile = {el,screen,close,player:null,provider:0}; tiles.set(id,tile);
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
          el.querySelector('.mx-caption').append(select);
        }
      }
      tile.el.classList.toggle('is-focus', focused === id);
      if (playing && !tile.player) tile.player = mountPlayer(tile.screen, game, audioId === id, tile.provider);
      if (!playing) {
        tile.player?.dispose(); tile.player = null;
        tile.screen.replaceChildren(preview(game));
      }
      if (tile.player && tile.audible !== (audioId === id)) tile.player.setAudible(audioId === id);
      tile.audible = audioId === id;
      const row = node('div','mx-row'), actions = node('div','mx-actions');
      const name = title(game);
      tile.expand = button('Ampliar', 'Ampliar ' + name, () => expandTile(id));
      const main = focused === id;
      actions.append(
        tile.expand,
        button('Jogo principal', 'Escolher ' + name + ' como jogo principal', () => {
          focused = main ? null : id;
          draw();
        }, main)
      );
      row.append(teamCrests(game, true), node('strong','mx-row-name',name), actions);
      rows.append(row);
    }
    if (!picked.size) {
      const empty = node('div','mx-empty');
      empty.append(node('h2','','Monte seu mosaico'),node('p','','Selecione os jogos na lista para distribuir as telas.'));
      stage.append(empty);
    }
    start.disabled = compactPlay.disabled = picked.size < 2;
    start.textContent = playing ? 'Parar transmissões' : 'Reproduzir mosaico';
    compactPlay.textContent = playing ? 'Parar' : 'Reproduzir';
    options();
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && enlarged !== null) {
      event.preventDefault();
      expandTile(null);
    }
  });
  search.oninput = options;
  size.oninput = () => stage.style.setProperty('--mx-focus-width', size.value+'%');
  return {
    enterFullscreen,
    update(visible, events) {
      root.hidden = !visible;
      if (!visible) {
        if (active) {
          playing = false;
          setPanel(true);
          for (const id of tiles.keys()) removeTile(id);
          if (document.fullscreenElement === root) void document.exitFullscreen().catch(() => {});
        }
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
