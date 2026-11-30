export function publicHTTPS(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname.includes('.')&&u.hostname!=='localhost'&&!u.username&&!u.password&&!/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)&&!u.hostname.endsWith('.local')?u.href:null;}catch{return null;}}
// Keep provider initialization, referrer and session context intact.
// Extracting the first iframe skips that context and caches expiring URLs.
export async function resolvePlayer(embed){
  const url=publicHTTPS(embed?.embed_url);
  if(!url)throw new Error('Endereço de transmissão inválido.');
  return {url,resolved:false};
}
