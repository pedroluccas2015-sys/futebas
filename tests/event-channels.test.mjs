import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachEventChannels} from '../lib/event-channels.mjs';

test('adds one exact broadcaster alternative and preserves regions and numbered channels',()=>{
 const directory=['ESPN 2','Globo Rio','SporTV 2'].map((name,i)=>({name,embed_url:'https://example.org/'+i}));
 const events=['ESPN2','ESPN3','Globo RJ','Globo SP','SporTV'].map(provider=>({embeds:[{provider:'EmbedTV · '+provider,source:'embedtv',embed_url:'https://example.net/'+provider}]}));
 const merged=attachEventChannels(attachEventChannels(events,directory),directory);
 assert.deepEqual(merged.map(e=>e.embeds.length),[2,1,2,1,1]);
});
