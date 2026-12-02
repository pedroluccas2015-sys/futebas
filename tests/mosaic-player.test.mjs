import test from 'node:test';
import assert from 'node:assert/strict';
import {mountPlayer} from '../public/mosaic-player.js';

test('unselected external players stay detached while direct video can keep playing muted', (t) => {
  const originalDocument = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      return {
        tag, setAttribute() {}, removeAttribute() {}, addEventListener() {},
        play: async () => {}, pause() {}, load() {},
      };
    },
  };
  t.after(() => {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  });
  const screen = () => ({replaceChildren(...nodes) { this.nodes = nodes; }});
  const game = (path) => ({title:'Teste', embeds:[{embed_url:'https://example.com/' + path}]});
  const first = screen(), second = screen(), direct = screen();
  const preview = {tag:'preview'};
  const playerA = mountPlayer(first, game('a'), true, 0, () => preview);
  const playerB = mountPlayer(second, game('b'), false, 0, () => preview);
  const videoPlayer = mountPlayer(direct, game('video.mp4'), false, 0, () => preview);
  assert.equal(first.nodes[0].tag, 'iframe');
  assert.equal(second.nodes[0], preview);
  assert.equal(direct.nodes[0].tag, 'video');
  assert.equal(direct.nodes[0].muted, true);

  playerA.setAudible(false);
  playerB.setAudible(true);
  assert.equal(first.nodes[0], preview);
  assert.equal(second.nodes[0].tag, 'iframe');
  playerB.setAudible(false);
  videoPlayer.setAudible(true);
  assert.equal(second.nodes[0], preview);
  assert.equal(direct.nodes[0].muted, false);
  videoPlayer.setAudible(false);
  assert.equal(direct.nodes[0].muted, true);
});
