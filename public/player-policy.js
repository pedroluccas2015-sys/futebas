export const PLAYER_SANDBOX = 'allow-scripts allow-same-origin allow-presentation';
const REI_DOS_CANAIS_ORIGINS = new Set(['https://rdcanais.cc', 'https://reidoscanais.im']);

export function configurePlayerSandbox(frame, embed, address) {
  const isReiDosCanais = embed?.source === 'rdc' ||
    (!embed?.source && /^Rei dos Canais\s*·/.test(embed?.provider ?? ''));
  if (isReiDosCanais && REI_DOS_CANAIS_ORIGINS.has(new URL(address).origin)) return;
  frame.setAttribute('sandbox', PLAYER_SANDBOX);
}
