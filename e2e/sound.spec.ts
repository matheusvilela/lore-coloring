import { expect, test, type Page } from '@playwright/test';

type SoundEvent = { type: 'play' | 'pause'; src: string; currentTime: number };

/** Registra play/pause sem tocar áudio de verdade no CI. */
async function stubAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const events: SoundEvent[] = [];
    (window as unknown as { __soundEvents: SoundEvent[] }).__soundEvents = events;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      events.push({ type: 'play', src: this.src, currentTime: this.currentTime });
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function (this: HTMLMediaElement) {
      events.push({ type: 'pause', src: this.src, currentTime: this.currentTime });
    };
  });
}

async function soundEvents(page: Page): Promise<SoundEvent[]> {
  return page.evaluate(
    () => (window as unknown as { __soundEvents: SoundEvent[] }).__soundEvents,
  );
}

const soundButton = (page: Page) => page.getByRole('button', { name: /Ouvir a letra/ });

/** Píxeis opacos na camada de cor (mesma asserção dos outros specs). */
async function paintPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.layer--paint');
    if (!canvas) return -1;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
    return n;
  });
}

async function plays(page: Page): Promise<SoundEvent[]> {
  return (await soundEvents(page)).filter((event) => event.type === 'play');
}

/** Centro da folha, onde o gesto de segurar acontece. */
async function sheetCenter(page: Page): Promise<{ cx: number; cy: number }> {
  const box = (await page.locator('.sheet').boundingBox())!;
  return { cx: box.x + box.width / 2, cy: box.y + box.height / 2 };
}

/** Segura parado bem acima do limiar de 550 ms do long press (D19). */
async function holdStill(page: Page, cx: number, cy: number): Promise<void> {
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.waitForTimeout(800);
}

test('desktop grande: som no meio do dock, entre os dois grupos', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  const sound = soundButton(page);
  await expect(sound).toHaveCount(1);
  await expect(sound).toBeVisible();
  await expect(sound).toHaveAccessibleName('Ouvir a letra A');

  const size = page.getByRole('button', { name: 'Tamanho do traço' });
  const grid = page.getByRole('button', { name: 'Grade de letras' });
  const [soundBox, sizeBox, gridBox] = await Promise.all([
    sound.boundingBox(),
    size.boundingBox(),
    grid.boundingBox(),
  ]);
  expect(soundBox).not.toBeNull();
  expect(sizeBox).not.toBeNull();
  expect(gridBox).not.toBeNull();
  // ferramentas | som | controle, na mesma linha e no centro da tela
  expect(soundBox!.x).toBeGreaterThan(sizeBox!.x + sizeBox!.width);
  expect(gridBox!.x).toBeGreaterThan(soundBox!.x + soundBox!.width);
  expect(Math.abs(soundBox!.y - sizeBox!.y)).toBeLessThan(1);
  expect(Math.abs(soundBox!.x + soundBox!.width / 2 - 640)).toBeLessThan(2);
  // dois divisores: um de cada lado do som
  await expect(page.locator('.dock__sep--v:visible')).toHaveCount(2);
});

test('celular: som no centro do pager, entre as setas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const sound = soundButton(page);
  await expect(sound).toHaveCount(1);
  await expect(sound).toBeVisible();

  const prev = page.getByRole('button', { name: 'Letra anterior' });
  const next = page.getByRole('button', { name: 'Próxima letra' });
  const [soundBox, prevBox, nextBox] = await Promise.all([
    sound.boundingBox(),
    prev.boundingBox(),
    next.boundingBox(),
  ]);
  expect(soundBox).not.toBeNull();
  expect(prevBox).not.toBeNull();
  expect(nextBox).not.toBeNull();
  expect(soundBox!.x).toBeGreaterThan(prevBox!.x + prevBox!.width);
  expect(nextBox!.x).toBeGreaterThan(soundBox!.x + soundBox!.width);
  expect(Math.abs(soundBox!.y - prevBox!.y)).toBeLessThan(1);
  expect(Math.abs(soundBox!.x + soundBox!.width / 2 - 195)).toBeLessThan(2);
});

test('faixa intermediária deitada: som na canaleta direita, sem tampar a folha', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 600 });
  await page.goto('/');

  const sound = soundButton(page);
  await expect(sound).toHaveCount(1);
  await expect(sound).toBeVisible();

  const next = page.getByRole('button', { name: 'Próxima letra' });
  const sheet = page.locator('.sheet');
  const [soundBox, nextBox, sheetBox] = await Promise.all([
    sound.boundingBox(),
    next.boundingBox(),
    sheet.boundingBox(),
  ]);
  expect(soundBox).not.toBeNull();
  expect(nextBox).not.toBeNull();
  expect(sheetBox).not.toBeNull();
  // abaixo da seta de próxima, alinhado com ela e fora da folha
  expect(soundBox!.y).toBeGreaterThan(nextBox!.y + nextBox!.height);
  expect(Math.abs(soundBox!.x - nextBox!.x)).toBeLessThan(1);
  expect(soundBox!.x).toBeGreaterThanOrEqual(sheetBox!.x + sheetBox!.width - 1);
});

test('apertar toca a letra, reapertar reinicia e navegar para o som', async ({ page }) => {
  await stubAudio(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  const sound = soundButton(page);
  await expect(sound).toBeVisible();
  await sound.click();
  await expect(sound).toHaveClass(/is-playing/);
  await sound.click();

  let events = await soundEvents(page);
  let plays = events.filter((event) => event.type === 'play');
  expect(plays).toHaveLength(2);
  expect(plays[0]!.src).toContain('/audio/A.mp3');
  expect(plays[1]!.src).toContain('/audio/A.mp3');
  // reapertar volta ao começo
  expect(plays[0]!.currentTime).toBe(0);
  expect(plays[1]!.currentTime).toBe(0);

  // navegar para o som e o botão passa a anunciar a nova letra, sem autoplay
  await page.getByRole('button', { name: 'Próxima letra' }).click();
  await expect(sound).toHaveAccessibleName('Ouvir a letra B');
  await expect(sound).not.toHaveClass(/is-playing/);
  events = await soundEvents(page);
  expect(events.some((event) => event.type === 'pause' && event.src.includes('/audio/A.mp3'))).toBe(
    true,
  );
  expect(events.filter((event) => event.type === 'play')).toHaveLength(2);

  await sound.click();
  events = await soundEvents(page);
  plays = events.filter((event) => event.type === 'play');
  expect(plays).toHaveLength(3);
  expect(plays[2]!.src).toContain('/audio/B.mp3');
});

/** Troca para o coreano pela grade e abre a letra ㄱ. */
async function openKoreanGiyeok(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Grade de letras' }).click();
  await page.getByRole('button', { name: 'Alfabeto: Português. Trocar alfabeto' }).click();
  await page.getByRole('menuitemradio', { name: 'Coreano' }).click();
  await page.getByRole('button', { name: 'Letra ㄱ', exact: true }).click();
  await expect(page.locator('.sheet')).toHaveAttribute('data-letter', 'giyeok');
}

test('coreano: botão toca o clipe coreano e navegar troca sem autoplay', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'troca de alfabeto uma vez só');

  await stubAudio(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await openKoreanGiyeok(page);

  const sound = soundButton(page);
  await expect(sound).toHaveCount(1);
  await expect(sound).toBeVisible();
  await expect(sound).toHaveAccessibleName('Ouvir a letra ㄱ');

  await sound.click();
  await expect(sound).toHaveClass(/is-playing/);
  let events = await plays(page);
  expect(events).toHaveLength(1);
  expect(events[0]!.src).toContain('/audio/coreano/giyeok.mp3');

  // navegar para o som, anuncia a nova letra e não toca sozinho (D18/D22)
  await page.getByRole('button', { name: 'Próxima letra' }).click();
  await expect(sound).toHaveAccessibleName('Ouvir a letra ㄴ');
  await expect(sound).not.toHaveClass(/is-playing/);
  expect(await plays(page)).toHaveLength(1);

  await sound.click();
  events = await plays(page);
  expect(events).toHaveLength(2);
  expect(events[1]!.src).toContain('/audio/coreano/nieun.mp3');
});

test('segurar na folha toca a letra sem pintar; arrastar com o mesmo toque não pinta', async ({
  page,
}) => {
  await stubAudio(page);
  await page.goto('/');
  const sound = soundButton(page);
  await expect(sound).toBeVisible();
  const { cx, cy } = await sheetCenter(page);

  await holdStill(page, cx, cy);
  await expect.poll(async () => (await plays(page)).length).toBe(1);
  expect((await plays(page))[0]!.src).toContain('/audio/A.mp3');
  // o botão anima junto, pelo mesmo caminho de reprodução
  await expect(sound).toHaveClass(/is-playing/);

  // ainda com o dedo/mouse apertado: arrastar não começa a pintar
  await page.mouse.move(cx + 140, cy, { steps: 14 });
  await page.mouse.up();
  expect(await paintPixels(page)).toBe(0);
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled();

  // soltar e segurar de novo toca de novo
  await holdStill(page, cx, cy);
  await expect.poll(async () => (await plays(page)).length).toBe(2);
  await page.mouse.up();
  expect(await paintPixels(page)).toBe(0);
});

test('arrastar antes do limiar pinta normalmente e não toca', async ({ page }) => {
  await stubAudio(page);
  await page.goto('/');
  await expect(soundButton(page)).toBeVisible();
  const { cx, cy } = await sheetCenter(page);

  await page.mouse.move(cx - 80, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 80, cy, { steps: 16 });
  // mesmo esperando parado depois do arrasto, o gesto já virou pintura
  await page.waitForTimeout(800);
  await page.mouse.up();

  expect(await plays(page)).toHaveLength(0);
  await expect.poll(() => paintPixels(page)).toBeGreaterThan(800);
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeEnabled();
});

test('balde segurado toca sem preencher; borracha segurada não toca', async ({ page }) => {
  await stubAudio(page);
  await page.goto('/');
  await expect(soundButton(page)).toBeVisible();
  const { cx, cy } = await sheetCenter(page);

  await page.getByRole('button', { name: 'Balde de tinta' }).click();
  await holdStill(page, cx, cy);
  await expect.poll(async () => (await plays(page)).length).toBe(1);
  await page.mouse.up();
  // soltar depois do som não preenche a região
  expect(await paintPixels(page)).toBe(0);
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled();

  await page.getByRole('button', { name: 'Borracha' }).click();
  await holdStill(page, cx, cy);
  await page.mouse.up();
  expect(await plays(page)).toHaveLength(1);
});

test('coreano: segurar na folha toca a letra sem pintar', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'troca de alfabeto uma vez só');

  await stubAudio(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await openKoreanGiyeok(page);

  const sound = soundButton(page);
  await expect(sound).toBeVisible();
  const { cx, cy } = await sheetCenter(page);

  await holdStill(page, cx, cy);
  await expect.poll(async () => (await plays(page)).length).toBe(1);
  expect((await plays(page))[0]!.src).toContain('/audio/coreano/giyeok.mp3');
  await expect(sound).toHaveClass(/is-playing/);
  await page.mouse.up();
  expect(await paintPixels(page)).toBe(0);
});

/** Troca para o russo pela grade e abre a letra А. */
async function openRussianA(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Grade de letras' }).click();
  await page.getByRole('button', { name: 'Alfabeto: Português. Trocar alfabeto' }).click();
  await page.getByRole('menuitemradio', { name: 'Russo' }).click();
  await page.getByRole('button', { name: 'Letra А', exact: true }).click();
  await expect(page.locator('.sheet')).toHaveAttribute('data-letter', 'a');
}

test('russo: botão toca o clipe russo e navegar troca sem autoplay', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'troca de alfabeto uma vez só');

  await stubAudio(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await openRussianA(page);

  const sound = soundButton(page);
  await expect(sound).toHaveCount(1);
  await expect(sound).toBeVisible();
  await expect(sound).toHaveAccessibleName('Ouvir a letra А');

  await sound.click();
  await expect(sound).toHaveClass(/is-playing/);
  let events = await plays(page);
  expect(events).toHaveLength(1);
  expect(events[0]!.src).toContain('/audio/russo/a.mp3');

  // navegar para o som, anuncia a nova letra e não toca sozinho (D18/D21)
  await page.getByRole('button', { name: 'Próxima letra' }).click();
  await expect(sound).toHaveAccessibleName('Ouvir a letra Б');
  await expect(sound).not.toHaveClass(/is-playing/);
  expect(await plays(page)).toHaveLength(1);

  await sound.click();
  events = await plays(page);
  expect(events).toHaveLength(2);
  expect(events[1]!.src).toContain('/audio/russo/be.mp3');
});

test('russo: segurar na folha toca a letra sem pintar', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'troca de alfabeto uma vez só');

  await stubAudio(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await openRussianA(page);

  const sound = soundButton(page);
  await expect(sound).toBeVisible();
  const { cx, cy } = await sheetCenter(page);

  await holdStill(page, cx, cy);
  await expect.poll(async () => (await plays(page)).length).toBe(1);
  expect((await plays(page))[0]!.src).toContain('/audio/russo/a.mp3');
  await expect(sound).toHaveClass(/is-playing/);
  await page.mouse.up();
  expect(await paintPixels(page)).toBe(0);
});
