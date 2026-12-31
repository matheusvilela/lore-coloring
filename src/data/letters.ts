/**
 * Alfabetos do app. Cada um é um diretório em `public/` com uma pasta por
 * letra (`ink.png`, `region.png`, `thumb.webp`), todas no mesmo canvas.
 *
 * A chave de pintura (`storageKey`) do latim é a própria letra, formato antigo
 * (`lore:paint:A`): mudar isso apagaria o que as crianças já pintaram. O
 * coreano, que nasceu depois, entra prefixado (`lore:paint:coreano:giyeok`).
 */

export type LangId = 'latin' | 'coreano' | 'russo';

export type LetterDef = {
  /** pasta em `public/<dir>/` e sufixo da chave de pintura */
  id: string;
  /** o que a tela mostra e o leitor de tela anuncia (letra ou jamo) */
  glyph: string;
};

export type Alphabet = {
  id: LangId;
  /** nome no seletor, na língua da interface */
  label: string;
  /** diretório dos assets em `public/` */
  dir: string;
  /** prefixo da chave de pintura ('' no latim, por compatibilidade) */
  storagePrefix: string;
  /** como o aviso de "limpar tudo" se refere ao conjunto */
  countLabel: string;
  /**
   * Diretório dos clipes de som em `public/` (`<audioDir>/<id>.mp3`), ou
   * ausente quando o alfabeto não tem som (os três alfabetos têm som — D18/D21/D22).
   */
  audioDir?: string;
  letters: readonly LetterDef[];
};

const LATIN: LetterDef[] = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((glyph) => ({
  id: glyph,
  glyph,
}));

/**
 * Os 40 jamo na ordem de leitura da folha (consoantes, aspiradas, vogais...).
 * Fonte da verdade do recorte e do traço: `scripts/coreano-jamo.mjs` — a ordem
 * e os nomes aqui têm que acompanhar aquela tabela.
 */
const COREANO: LetterDef[] = (
  [
    ['giyeok', 'ㄱ'],
    ['nieun', 'ㄴ'],
    ['digeut', 'ㄷ'],
    ['rieul', 'ㄹ'],
    ['mieum', 'ㅁ'],
    ['bieup', 'ㅂ'],
    ['siot', 'ㅅ'],
    ['ieung', 'ㅇ'],
    ['jieut', 'ㅈ'],
    ['chieut', 'ㅊ'],
    ['kieuk', 'ㅋ'],
    ['tieut', 'ㅌ'],
    ['pieup', 'ㅍ'],
    ['hieut', 'ㅎ'],
    ['a', 'ㅏ'],
    ['ya', 'ㅑ'],
    ['eo', 'ㅓ'],
    ['yeo', 'ㅕ'],
    ['o', 'ㅗ'],
    ['yo', 'ㅛ'],
    ['u', 'ㅜ'],
    ['yu', 'ㅠ'],
    ['eu', 'ㅡ'],
    ['i', 'ㅣ'],
    ['ssang-giyeok', 'ㄲ'],
    ['ssang-digeut', 'ㄸ'],
    ['ssang-bieup', 'ㅃ'],
    ['ssang-siot', 'ㅆ'],
    ['ssang-jieut', 'ㅉ'],
    ['ae', 'ㅐ'],
    ['yae', 'ㅒ'],
    ['e', 'ㅔ'],
    ['ye', 'ㅖ'],
    ['wa', 'ㅘ'],
    ['wae', 'ㅙ'],
    ['oe', 'ㅚ'],
    ['wo', 'ㅝ'],
    ['we', 'ㅞ'],
    ['wi', 'ㅟ'],
    ['ui', 'ㅢ'],
  ] as const
).map(([id, glyph]) => ({ id, glyph }));

/**
 * As 33 letras russas na ordem do alfabeto. Fonte da verdade do pipeline:
 * `scripts/russo-letras.mjs` — a ordem e os nomes aqui têm que acompanhar
 * aquela tabela. 11 letras reaproveitam a arte latina de mesmo desenho
 * (А=A, В=B, Е=E, К=K, М=M, Н=H, О=O, Р=P, С=C, Т=T, Х=X).
 */
const RUSSO: LetterDef[] = (
  [
    ['a', 'А'],
    ['be', 'Б'],
    ['ve', 'В'],
    ['ghe', 'Г'],
    ['de', 'Д'],
    ['ie', 'Е'],
    ['io', 'Ё'],
    ['zhe', 'Ж'],
    ['ze', 'З'],
    ['i', 'И'],
    ['i-kratkoe', 'Й'],
    ['ka', 'К'],
    ['el', 'Л'],
    ['em', 'М'],
    ['en', 'Н'],
    ['o', 'О'],
    ['pe', 'П'],
    ['er', 'Р'],
    ['es', 'С'],
    ['te', 'Т'],
    ['u', 'У'],
    ['ef', 'Ф'],
    ['kha', 'Х'],
    ['tse', 'Ц'],
    ['che', 'Ч'],
    ['sha', 'Ш'],
    ['shcha', 'Щ'],
    ['tverdy-znak', 'Ъ'],
    ['yery', 'Ы'],
    ['myagky-znak', 'Ь'],
    ['e', 'Э'],
    ['iu', 'Ю'],
    ['ia', 'Я'],
  ] as const
).map(([id, glyph]) => ({ id, glyph }));

export const ALPHABETS: Record<LangId, Alphabet> = {
  latin: {
    id: 'latin',
    label: 'Português',
    dir: 'letras',
    storagePrefix: '',
    countLabel: 'todas as 26 letras',
    audioDir: 'audio',
    letters: LATIN,
  },
  coreano: {
    id: 'coreano',
    label: 'Coreano',
    dir: 'coreano',
    storagePrefix: 'coreano:',
    countLabel: 'os 40 jamo',
    audioDir: 'audio/coreano',
    letters: COREANO,
  },
  russo: {
    id: 'russo',
    label: 'Russo',
    dir: 'russo',
    storagePrefix: 'russo:',
    countLabel: 'todas as 33 letras',
    audioDir: 'audio/russo',
    letters: RUSSO,
  },
};

export const ALPHABET_LIST: readonly Alphabet[] = [
  ALPHABETS.latin,
  ALPHABETS.coreano,
  ALPHABETS.russo,
];

export function isLangId(value: unknown): value is LangId {
  return value === 'latin' || value === 'coreano' || value === 'russo';
}

/** URL de um asset da letra, respeitando a base do Vite (/lore-coloring/). */
export function assetUrl(alphabet: Alphabet, letter: string, file: string): string {
  return `${import.meta.env.BASE_URL}${alphabet.dir}/${letter}/${file}`;
}

/** Chave da pintura salva (IndexedDB) para uma letra de um alfabeto. */
export function storageKey(alphabet: Alphabet, letter: string): string {
  return `${alphabet.storagePrefix}${letter}`;
}
