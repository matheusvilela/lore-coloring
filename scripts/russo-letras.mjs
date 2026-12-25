/**
 * As 33 letras russas na ordem do alfabeto. Fonte da verdade do pipeline
 * (`scripts/build-assets.mjs`); a ordem e os nomes em `src/data/letters.ts`
 * têm que acompanhar esta tabela.
 *
 * `reuso` é a letra latina cuja arte foi reaproveitada (mesmo desenho);
 * as demais são artes novas no mesmo estilo, sem áreas pretas preenchidas
 * (olhos e bocas são contorno + interior branco colorível).
 */
export const RUSSO = [
  { id: 'a', glyph: 'А', reuso: 'A' },
  { id: 'be', glyph: 'Б' },
  { id: 've', glyph: 'В', reuso: 'B' },
  { id: 'ghe', glyph: 'Г' },
  { id: 'de', glyph: 'Д' },
  { id: 'ie', glyph: 'Е', reuso: 'E' },
  { id: 'io', glyph: 'Ё' },
  { id: 'zhe', glyph: 'Ж' },
  { id: 'ze', glyph: 'З' },
  { id: 'i', glyph: 'И' },
  { id: 'i-kratkoe', glyph: 'Й' },
  { id: 'ka', glyph: 'К', reuso: 'K' },
  { id: 'el', glyph: 'Л' },
  { id: 'em', glyph: 'М', reuso: 'M' },
  { id: 'en', glyph: 'Н', reuso: 'H' },
  { id: 'o', glyph: 'О', reuso: 'O' },
  { id: 'pe', glyph: 'П' },
  { id: 'er', glyph: 'Р', reuso: 'P' },
  { id: 'es', glyph: 'С', reuso: 'C' },
  { id: 'te', glyph: 'Т', reuso: 'T' },
  { id: 'u', glyph: 'У' },
  { id: 'ef', glyph: 'Ф' },
  { id: 'kha', glyph: 'Х', reuso: 'X' },
  { id: 'tse', glyph: 'Ц' },
  { id: 'che', glyph: 'Ч' },
  { id: 'sha', glyph: 'Ш' },
  { id: 'shcha', glyph: 'Щ' },
  { id: 'tverdy-znak', glyph: 'Ъ' },
  { id: 'yery', glyph: 'Ы' },
  { id: 'myagky-znak', glyph: 'Ь' },
  { id: 'e', glyph: 'Э' },
  { id: 'iu', glyph: 'Ю' },
  { id: 'ia', glyph: 'Я' },
];
