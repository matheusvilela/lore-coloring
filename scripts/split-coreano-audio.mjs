/**
 * Regenera os clipes de som das letras coreanas (public/audio/coreano/<id>.mp3)
 * a partir dos áudios completos dos vídeos-fonte, usando a tabela de
 * recortes de scripts/coreano-audio.json (fonte, início, fim e ganho por
 * letra — D22). Diferente do latim (um vídeo só), o coreano é uma coletânea
 * de três canais (cinco vídeos), então cada fonte é um arquivo separado.
 *
 * Uso:
 *   node scripts/split-coreano-audio.mjs <pasta-com-as-fontes> [pasta-de-saida]
 *
 * Na pasta de fontes, um arquivo por fonte com o nome da tabela
 * (`file` em coreano-audio.json: sfx.m4a, temporada.m4a, extended.m4a,
 * hangul-comp.m4a, hangul-tieut.m4a), baixados localmente — as fontes não moram
 * no repositório. A pasta de saída padrão é public/audio/coreano.
 * Requer ffmpeg no PATH.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [sourcesDir, outArg] = process.argv.slice(2);
if (!sourcesDir) {
  console.error('uso: node scripts/split-coreano-audio.mjs <pasta-com-as-fontes> [pasta-de-saida]');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = outArg ?? join(root, 'public', 'audio', 'coreano');
const manifest = JSON.parse(readFileSync(join(root, 'scripts', 'coreano-audio.json'), 'utf8'));
const { sampleRate, bitrateKbps, fadeMs } = manifest.format;
const fade = fadeMs / 1000;

mkdirSync(outDir, { recursive: true });

for (const clip of manifest.clips) {
  const source = join(sourcesDir, manifest.sources[clip.source].file);
  if (!existsSync(source)) {
    console.error(`fonte faltando para ${clip.letter} (${clip.id}): ${source}`);
    process.exit(1);
  }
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
      join(outDir, `${clip.id}.mp3`),
    ],
    { stdio: 'inherit' },
  );
  console.log(
    `${clip.letter} (${clip.id}) ${clip.source} ${clip.start.toFixed(2)}–${clip.end.toFixed(2)}s ganho ${clip.gainDb}dB`,
  );
}
