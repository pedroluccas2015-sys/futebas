import test from 'node:test';
import assert from 'node:assert/strict';
import {resolvePlayer,publicHTTPS} from '../lib/player.mjs';
test('preserves provider initialization and session context without extracting or fetching nested players',async()=>{
  for(const url of ['https://rdcanais.org/globorj','https://esportesembed.org/test','https://provider.example.com/watch']){
    const result=await resolvePlayer({embed_url:url},{fetcher:()=>{throw Error('must not fetch provider sessions');}});
    assert.deepEqual(result,{url,resolved:false});
  }
});
test('rejects invalid, credential-bearing and private targets',async()=>{
  for(const url of ['javascript:alert(1)','http://example.com','https://127.0.0.1/watch','https://192.168.1.1','https://metadata.local/','https://user:password@example.com']){
    assert.equal(publicHTTPS(url),null);await assert.rejects(resolvePlayer({embed_url:url}));
  }
});
