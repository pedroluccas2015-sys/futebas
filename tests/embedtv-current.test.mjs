import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEmbedTV,EMBEDTV_SOURCE} from '../lib/embedtv.mjs';
test('rejects a source page whose cards have no recognized player URLs',()=>{
 assert.throws(()=>parseEmbedTV('<section><h2>Esportes</h2><article data-id="sportv" data-busca="Sportv"><input value=""></article></section>'));
});
test('imports published my-domain players from ebtv.lat and rejects lookalike hosts',()=>{
 assert.equal(EMBEDTV_SOURCE,'https://embedtv.my/');
 const html='<section><h2>Abertos</h2><article data-id="globo" data-busca="Globo"><input value="//w1.ebtv.lat/globosp"></article><article data-id="fake" data-busca="Fake"><input value="//ebtv.lat.fake.test/globo"></article></section>';
 const result=parseEmbedTV(html);assert.equal(result.channels.length,1);assert.equal(result.channels[0].embeds[0].embed_url,'https://w1.ebtv.lat/globosp');
});
