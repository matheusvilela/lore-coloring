/**
 * Regenera os clipes de som das letras latinas (public/audio/{A..Z}.mp3)
 * a partir do áudio completo do vídeo-fonte, usando a tabela de recortes
 * de scripts/letter-audio.json (início, fim e ganho por letra — D18).
 *
 * Uso:
 *   node scripts/split-letter-audio.mjs <audio-fonte> [pasta-de-saida]
 *
 * O áudio-fonte não mora no repositório: é o áudio do vídeo
 * "Alfabeto Lore em Português" (SuperSmartClub), baixado localmente.
 * A pasta de saída padrão é public/audio. Requer ffmpeg no PATH.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [source, outArg] = process.argv.slice(2);
if (!source) {
  console.error('uso: node scripts/split-letter-audio.mjs <audio-fonte> [pasta-de-saida]');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = outArg ?? join(root, 'public', 'audio');
const manifest = JSON.parse(readFileSync(join(root, 'scripts', 'letter-audio.json'), 'utf8'));
const { sampleRate, bitrateKbps, fadeMs } = manifest.format;
const fade = fadeMs / 1000;

mkdirSync(outDir, { recursive: true });

for (const clip of manifest.clips) {
  const duration = clip.end - clip.start;
  // mono pela média dos canais (igual ao recorte original), ganho de
  // normalização da tabela e fade curto nas pontas para não dar clique
  const filter = [
    'pan=mono|c0=0.5*c0+0.5*c1',
    `volume=${clip.gainDb}dB`,
    `afade=t=in:st=0:d=${fade}`,
    `afade=t=out:st=${(duration - fade).toFixed(3)}:d=${fade}`,
  ].join(',');
  execFileSync(
    'ffmpeg',
    [
      '-v', 'error', '-y',
      '-ss', String(clip.start),
      '-to', String(clip.end),
      '-i', source,
      '-af', filter,
      '-ar', String(sampleRate),
      '-ac', '1',
      '-codec:a', 'libmp3lame',
      '-b:a', `${bitrateKbps}k`,
      join(outDir, `${clip.letter}.mp3`),
    ],
    { stdio: 'inherit' },
  );
  console.log(`${clip.letter} ${clip.start.toFixed(2)}–${clip.end.toFixed(2)}s ganho ${clip.gainDb}dB`);
}

console.log(`\n${manifest.clips.length} clipes em ${outDir}`);
console.log(`fonte: "${manifest.source.title}" (${manifest.source.channel}) ${manifest.source.url}`);
