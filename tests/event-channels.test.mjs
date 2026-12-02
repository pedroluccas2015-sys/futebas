import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachEventChannels} from '../lib/event-channels.mjs';
import {mergeChannels, mergeEvents} from '../lib/catalog-merge.mjs';

test('adds one exact broadcaster alternative and preserves regions and numbered channels',()=>{
 const directory=['ESPN 2','Globo Rio','SporTV 2'].map((name,i)=>({name,embed_url:'https://example.org/'+i}));
 const events=['ESPN2','ESPN3','Globo RJ','Globo SP','SporTV'].map(provider=>({embeds:[{provider:'EmbedTV · '+provider,source:'embedtv',embed_url:'https://example.net/'+provider}]}));
 const merged=attachEventChannels(attachEventChannels(events,directory),directory);
 assert.deepEqual(merged.map(e=>e.embeds.length),[2,1,2,1,1]);
});


test('prioritizes event providers with or without a matching channel', () => {
  const embed = (source, provider, id) => ({
    source, provider, embed_url: 'https://example.net/' + id,
  });
  const tv = embed('embedtv', 'EmbedTV · ESPN2', 'tv');
  const reiPremium = embed('rdc', 'Rei dos Canais · ESPN2', 'rei-premium');
  const reiBackup = embed('rdc', 'Rei dos Canais · Outro servidor', 'rei-backup');
  const tops = embed('tops', 'Canais Tops · Primeiro player', 'tops');
  const event = {title:'Time A x Time B', embeds:[tv, tops, reiPremium, reiBackup]};
  const directory = [{name:'ESPN 2', embed_url:'https://example.net/embed-canais'}];
  const order = ({embeds}) => embeds.map(player => player.source);

  const [withDirectory] = attachEventChannels([event], directory);
  assert.deepEqual(order(withDirectory), ['embedcanais', 'rdc', 'rdc', 'embedtv', 'tops']);
  assert.deepEqual(withDirectory.embeds.slice(1, 3), [reiPremium, reiBackup]);
  assert.deepEqual(order(attachEventChannels([event], [])[0]), ['rdc', 'rdc', 'embedtv', 'tops']);
  assert.deepEqual(order(attachEventChannels([{embeds:[tv]}], [])[0]), ['embedtv']);
  assert.deepEqual(order(event), ['embedtv', 'tops', 'rdc', 'rdc']);

  const [restored] = mergeEvents([withDirectory], []);
  assert.deepEqual(order(restored), order(withDirectory));
  assert.equal(restored.embeds[0].provider, 'Embed Canais · ESPN 2');

  const [channel] = mergeChannels([{id:'espn2', name:'ESPN 2', embeds:[reiPremium]}], [
    {id:'espn2', name:'ESPN 2', embeds:[tv]},
  ]);
  assert.deepEqual(order(channel), ['rdc', 'embedtv']);
});
