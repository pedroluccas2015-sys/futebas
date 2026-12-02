import { configurePlayerSandbox } from './player-policy.js?v=2';

function sourceURL(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

// Each panel owns its media node for its entire lifetime. Resizing, selecting
// audio and refreshing the schedule must never reload a running broadcast.
export function mountPlayer(container, game, audible, providerIndex = 0) {
  const embed = game.embeds?.[providerIndex];
  const url = sourceURL(embed?.embed_url);
  if (!url) {
    container.textContent = 'Este servidor está indisponível.';
    return { audioMode: 'unavailable', setAudible() {}, dispose: () => container.replaceChildren() };
  }

  const title = game.title || 'Transmissão do jogo';
  const video = document.createElement('video');
  const nativeMedia = /\.(mp4|webm)$/i.test(url.pathname) ||
    (/\.m3u8$/i.test(url.pathname) && !!video.canPlayType('application/vnd.apple.mpegurl'));
  if (nativeMedia) {
    // The panel controls volume; if autoplay is blocked, keep a play button.
    video.playsInline = true;
    video.muted = !audible;
    video.setAttribute('aria-label', title);
    video.src = url.href;
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'mosaic-resume';
    play.textContent = '▶ Reproduzir';
    play.hidden = true;
    let disposed = false;
    const start = () => video.play().catch(() => { if (!disposed) play.hidden = false; });
    video.addEventListener('playing', () => { play.hidden = true; });
    video.addEventListener('pause', () => { if (!disposed) play.hidden = false; });
    play.addEventListener('click', start);
    container.replaceChildren(video, play);
    void start();
    return {
      audioMode: 'automatic',
      setAudible(value) { video.muted = !value; },
      dispose() {
        disposed = true;
        video.pause();
        video.removeAttribute('src');
        video.load();
        container.replaceChildren();
      }
    };
  }

  const frame = document.createElement('iframe');
  frame.title = title;
  configurePlayerSandbox(frame, embed, url);
  frame.allowFullscreen = true;
  frame.referrerPolicy = embed.referrer_policy === 'no-referrer' ? 'no-referrer' : 'strict-origin-when-cross-origin';
  // Permissions Policy only controls automatic starts. These providers retain
  // control of their own mute buttons after the viewer starts playback.
  const permissions = value => (value ? "autoplay" : "autoplay 'none'") + '; encrypted-media; fullscreen; picture-in-picture';
  frame.allow = permissions(audible);
  frame.src = url.href;
  container.replaceChildren(frame);
  return {
    audioMode: 'manual',
    setAudible(value) { frame.allow = permissions(value); },
    dispose() { frame.remove(); }
  };
}
