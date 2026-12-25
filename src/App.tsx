import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { parseSavedHistory } from './canvas/history';
import { CANVAS_H, CANVAS_W, Painter, type HistoryState } from './canvas/Painter';
import { DEFAULT_SIZE_T, type Tool } from './canvas/tools';
import { usePinchZoom } from './canvas/zoom';
import { Confirm } from './components/Confirm';
import { Dock } from './components/Dock';
import { LetterGrid } from './components/LetterGrid';
import { SoundButton } from './components/SoundButton';
import { ALPHABETS, assetUrl, isLangId, storageKey, type Alphabet, type LangId } from './data/letters';
import { DEFAULT_COLOR } from './data/palette';
import { useLetterSound } from './sound/letterSound';
import {
  getBase,
  getHistory,
  getPaint,
  paintedKeys,
  queueDeleteAllPaint,
  queueLetterPersist,
  queuePaintDelete,
  requestPersistentStorage,
} from './storage/db';

type Screen = 'studio' | 'grid';
type SheetSize = { w: number; h: number; contentW: number; contentH: number };

const LANG_KEY = 'lore:lang';

function savedLang(): LangId {
  try {
    const value = localStorage.getItem(LANG_KEY);
    if (isLangId(value)) return value;
  } catch {
    /* modo privado */
  }
  return 'latin';
}

function preload(alphabet: Alphabet, letter: string | undefined): void {
  if (!letter) return;
  for (const file of ['ink.png', 'region.png']) {
    const img = new Image();
    img.src = assetUrl(alphabet, letter, file);
  }
}

const AUTOSAVE_MS = 800;

function queuePersistLetter(painter: Painter, letter: string): Promise<void> {
  const history = painter.exportHistory();
  const historyJson = history.length > 0 ? JSON.stringify(history) : null;
  const snapshotPromise = Promise.all([painter.exportPaintBlob(), painter.exportBaseBlob()]).then(
    ([paint, base]) => ({ paint, historyJson, base }),
  );
  return queueLetterPersist(letter, snapshotPromise);
}

export default function App() {
  const appRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const pagerRef = useRef<HTMLElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const painterRef = useRef<Painter | null>(null);
  /** Chave (IndexedDB + sessão do painter) da letra na tela. */
  const letterKeyRef = useRef('A');
  /** Letra cujos pixels estão na camada de cor (só muda após loadLetter commitar). */
  const canvasLetterRef = useRef('A');
  const loadGenRef = useRef(0);
  const saveTimer = useRef<number | null>(null);
  const scheduleSaveRef = useRef<() => void>(() => {});

  const [screen, setScreen] = useState<Screen>('studio');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [painted, setPainted] = useState<Set<string>>(new Set());

  const [langId, setLangId] = useState<LangId>(savedLang);
  /** Cada alfabeto guarda a letra em que a criança estava. */
  const [indexByLang, setIndexByLang] = useState<Record<LangId, number>>({ latin: 0, coreano: 0, russo: 0 });
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const onHistoryChange = useCallback((state: HistoryState) => {
    setCanUndo(state.canUndo);
    setCanRedo(state.canRedo);
  }, []);

  const [tool, setTool] = useState<Tool>('brush');
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [sizeT, setSizeT] = useState(DEFAULT_SIZE_T);
  const [painterReady, setPainterReady] = useState(false);
  const [sheetSize, setSheetSize] = useState<SheetSize | null>(null);
  /** null até o Dock medir: nenhum botão de som nasce no lugar errado */
  const [dockStacked, setDockStacked] = useState<boolean | null>(null);
  const [zoomScale, setZoomScale] = useState(1);

  const alphabet = ALPHABETS[langId];
  const index = Math.min(indexByLang[langId] ?? 0, alphabet.letters.length - 1);
  const letterDef = alphabet.letters[index]!;
  /** pasta do asset (`giyeok`), também o `data-letter` do palco */
  const letter = letterDef.id;
  /** chave da pintura (`coreano:giyeok`) */
  const letterKey = storageKey(alphabet, letter);
  letterKeyRef.current = letterKey;

  const hasSound = alphabet.audioDir !== undefined;
  const soundNeighbors = useMemo(
    () =>
      hasSound
        ? [
            alphabet.letters[(index + 1) % alphabet.letters.length]!.id,
            alphabet.letters[(index - 1 + alphabet.letters.length) % alphabet.letters.length]!.id,
          ]
        : [],
    [alphabet, hasSound, index],
  );
  const { playing: soundPlaying, play: playSound } = useLetterSound(
    alphabet,
    letter,
    soundNeighbors,
  );
  /** O Painter nasce uma vez; o long press chama sempre o play da letra atual. */
  const playSoundRef = useRef(playSound);
  playSoundRef.current = playSound;

  const refreshPainted = useCallback(async () => {
    const keys = await paintedKeys();
    const inAlphabet = new Set<string>();
    for (const item of alphabet.letters) {
      if (keys.has(storageKey(alphabet, item.id))) inAlphabet.add(item.id);
    }
    setPainted(inAlphabet);
  }, [alphabet]);

  const cancelSaveTimer = useCallback(() => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
  }, []);

  const flushSave = useCallback(async () => {
    cancelSaveTimer();
    const painter = painterRef.current;
    if (!painter) return;
    const key = canvasLetterRef.current;
    await queuePersistLetter(painter, key);
    await refreshPainted();
  }, [cancelSaveTimer, refreshPainted]);

  const scheduleSave = useCallback(() => {
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      void flushSave();
    }, AUTOSAVE_MS);
  }, [flushSave]);

  scheduleSaveRef.current = scheduleSave;

  const cancelStroke = useCallback(() => {
    painterRef.current?.cancelStroke();
  }, []);

  const onZoomScaleChange = useCallback((scale: number) => {
    setZoomScale((prev) => (Math.abs(prev - scale) < 0.004 ? prev : scale));
  }, []);

  const { reset: resetZoom, zoomIn, zoomOut } = usePinchZoom(
    stageRef,
    sheetRef,
    cancelStroke,
    onZoomScaleChange,
  );

  useEffect(() => {
    void requestPersistentStorage();
    void refreshPainted();
  }, [refreshPainted]);

  useEffect(() => {
    const flush = () => void flushSave();
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    };
  }, [flushSave]);

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;

    const painter = new Painter(
      sheet,
      {
        onHistoryChange,
        onPaintDirty: () => scheduleSaveRef.current(),
        // segurar na folha toca pelo mesmo caminho do botão (D19)
        onLongPress: () => playSoundRef.current(),
      },
      { tool, color, sizeT },
    );
    painterRef.current = painter;
    setPainterReady(true);

    return () => {
      painter.destroy();
      painterRef.current = null;
      setPainterReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // long press na folha só onde há som (latim e russo); no coreano segurar pinta como sempre
  useEffect(() => {
    painterRef.current?.setLongPressEnabled(hasSound);
  }, [hasSound, painterReady]);

  useLayoutEffect(() => {
    const app = appRef.current;
    const tools = app?.querySelector<HTMLElement>('.dock__tools');
    if (!app || !tools) return;

    const place = () => {
      if (!window.matchMedia('(max-width: 759px)').matches) {
        app.style.removeProperty('--dock-tools-bottom');
        return;
      }
      const bottom = Math.round(tools.getBoundingClientRect().bottom);
      app.style.setProperty('--dock-tools-bottom', `${bottom}px`);
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(tools);
    window.addEventListener('resize', place);
    const mq = window.matchMedia('(max-width: 759px)');
    mq.addEventListener('change', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      mq.removeEventListener('change', place);
      app.style.removeProperty('--dock-tools-bottom');
    };
  }, []);

  // No celular as setas ficam sempre na marca logo acima da paleta, sem colar na folha.
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const pager = pagerRef.current;
    const colors = appRef.current?.querySelector<HTMLElement>('.dock__colors');
    if (!stage || !pager || !colors) return;

    const place = () => {
      const gap = parseFloat(getComputedStyle(stage).getPropertyValue('--pager-palette-gap'));
      if (!Number.isFinite(gap)) {
        pager.style.removeProperty('top');
        return;
      }

      const shiftNow = parseFloat(pager.style.top) || 0;
      const naturalTop = pager.getBoundingClientRect().top - shiftNow;
      let desiredTop = colors.getBoundingClientRect().top - gap - pager.offsetHeight;
      const tools = appRef.current?.querySelector<HTMLElement>('.dock__tools');
      if (tools) {
        const minTop = tools.getBoundingClientRect().bottom + gap;
        if (desiredTop < minTop) desiredTop = minTop;
      }
      const shift = Math.round(desiredTop - naturalTop);
      pager.style.top = `${shift}px`;
    };

    place();
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    observer.observe(colors);
    const sheetWrap = stage.querySelector<HTMLElement>('.sheet-wrap');
    if (sheetWrap) observer.observe(sheetWrap);
    window.addEventListener('resize', place);
    const mq = window.matchMedia('(max-width: 759px)');
    mq.addEventListener('change', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      mq.removeEventListener('change', place);
      pager.style.removeProperty('top');
    };
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const pager = pagerRef.current;
    if (!stage || !pager) return;

    const fit = () => {
      const style = getComputedStyle(stage);
      const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

      const pagerOffset =
        getComputedStyle(pager).position === 'absolute'
          ? 0
          : pager.offsetHeight + (parseFloat(style.rowGap) || 0);

      const width = stage.clientWidth - padX;
      const height = stage.clientHeight - padY - pagerOffset;
      if (width <= 0 || height <= 0) return;

      const scale = Math.min(width / CANVAS_W, height / CANVAS_H);
      const contentW = Math.floor(CANVAS_W * scale);
      const contentH = Math.floor(CANVAS_H * scale);
      const desktop = window.matchMedia('(min-width: 760px)').matches;
      setSheetSize(
        desktop
          ? { w: Math.floor(width), h: Math.floor(height), contentW, contentH }
          : { w: contentW, h: contentH, contentW, contentH },
      );
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    const mq = window.matchMedia('(min-width: 760px)');
    const onMq = () => fit();
    mq.addEventListener('change', onMq);
    return () => {
      observer.disconnect();
      mq.removeEventListener('change', onMq);
    };
  }, []);

  useEffect(() => {
    painterRef.current?.setTool({ tool, color, sizeT });
  }, [tool, color, sizeT]);

  useEffect(() => {
    const painter = painterRef.current;
    if (!painter || !painterReady) return;

    const gen = ++loadGenRef.current;
    setCanUndo(false);
    setCanRedo(false);
    void (async () => {
      cancelSaveTimer();

      const { outgoing, token } = painter.hold(letterKey);
      if (outgoing) {
        await queuePersistLetter(painter, outgoing);
        await refreshPainted();
      }

      const { sessionRestored } = await painter.loadLetter(letterKey, letter, alphabet, token);
      if (gen !== loadGenRef.current || painter.getSettledLetter() !== letterKey) return;

      canvasLetterRef.current = letterKey;
      if (!sessionRestored) {
        const historyBlob = await getHistory(letterKey);
        const baseBlob = await getBase(letterKey);
        const paintBlob = await getPaint(letterKey);

        if (historyBlob) {
          const saved = parseSavedHistory(await historyBlob.text());
          if (baseBlob) await painter.restoreBase(baseBlob, token);
          if (gen !== loadGenRef.current || painter.getSettledLetter() !== letterKey) return;
          painter.restoreHistory(saved, token);
        } else if (paintBlob) {
          await painter.restoreBase(paintBlob, token);
        }
      }

      preload(alphabet, alphabet.letters[(index + 1) % alphabet.letters.length]?.id);
      preload(alphabet, alphabet.letters[(index - 1 + alphabet.letters.length) % alphabet.letters.length]?.id);
    })();
  }, [letterKey, letter, alphabet, index, painterReady, cancelSaveTimer, refreshPainted]);

  const openGrid = useCallback(() => {
    void flushSave().then(() => setScreen('grid'));
  }, [flushSave]);

  const pickLetter = useCallback(
    (picked: string) => {
      const next = alphabet.letters.findIndex((item) => item.id === picked);
      if (next >= 0) setIndexByLang((prev) => ({ ...prev, [langId]: next }));
      setScreen('studio');
    },
    [alphabet, langId],
  );

  const pickLang = useCallback((next: LangId) => {
    setLangId(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      /* modo privado */
    }
  }, []);

  const go = useCallback(
    (delta: number) => {
      setIndexByLang((prev) => {
        const current = prev[langId] ?? 0;
        const count = alphabet.letters.length;
        return { ...prev, [langId]: (current + delta + count) % count };
      });
    },
    [alphabet, langId],
  );

  const undo = useCallback(() => {
    painterRef.current?.undo();
  }, []);

  const redo = useCallback(() => {
    painterRef.current?.redo();
  }, []);

  const clearLetter = useCallback(
    (target?: string) => {
      const key = target ?? letterKeyRef.current;
      const painter = painterRef.current;
      if (key === letterKeyRef.current) painter?.clear();
      else painter?.discardSession(key);
      void (async () => {
        await queuePaintDelete(key);
        await refreshPainted();
      })();
    },
    [refreshPainted],
  );

  const clearAll = useCallback(() => {
    setConfirmClearAll(false);
    const painter = painterRef.current;
    painter?.clear();
    painter?.discardAllSessions();
    void (async () => {
      await queueDeleteAllPaint(alphabet.letters.map((item) => storageKey(alphabet, item.id)));
      await refreshPainted();
    })();
  }, [alphabet, refreshPainted]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (meta && key === 'z' && event.shiftKey) {
        event.preventDefault();
        redo();
        return;
      }
      if (meta && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
        return;
      }
      if (meta && key === 'y') {
        event.preventDefault();
        redo();
        return;
      }
      if (event.key === '0') resetZoom();
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, redo, resetZoom, undo]);

  return (
    <div className="app" ref={appRef}>
      <p
        className="letter-status"
        role="status"
        aria-live="polite"
        lang={langId === 'coreano' ? 'ko' : langId === 'russo' ? 'ru' : undefined}
      >
        {letterDef.glyph}
      </p>

      <main className="stage" ref={stageRef}>
        {Math.abs(zoomScale - 1) > 0.01 ? (
          <button
            type="button"
            className="zoom-pill"
            onClick={resetZoom}
            aria-live="polite"
            aria-label={`Zoom ${Math.round(zoomScale * 100)}%. Voltar a 100%`}
          >
            {Math.round(zoomScale * 100)}%
          </button>
        ) : null}
        <div className="sheet-wrap">
          <div
            className="sheet"
            ref={sheetRef}
            data-letter={letter}
            style={
              sheetSize
                ? {
                    width: sheetSize.w,
                    height: sheetSize.h,
                    ['--sheet-content-w' as string]: `${sheetSize.contentW}px`,
                    ['--sheet-content-h' as string]: `${sheetSize.contentH}px`,
                  }
                : undefined
            }
          />
        </div>

        <nav className="pager" ref={pagerRef} aria-label="Trocar de letra">
          <button
            className="btn nav"
            onClick={() => go(-1)}
            aria-label="Letra anterior"
          >
            <Arrow direction="left" />
          </button>

          {hasSound && dockStacked ? (
            <SoundButton
              letter={letterDef.glyph}
              playing={soundPlaying}
              onPlay={playSound}
              className="btn nav"
            />
          ) : null}

          <button
            className="btn nav"
            onClick={() => go(1)}
            aria-label="Próxima letra"
          >
            <Arrow direction="right" />
          </button>
        </nav>
      </main>

      <Dock
        tool={tool}
        color={color}
        sizeT={sizeT}
        canUndo={canUndo}
        canRedo={canRedo}
        onTool={setTool}
        onColor={setColor}
        onSizeT={setSizeT}
        onUndo={undo}
        onRedo={redo}
        onOpenGrid={openGrid}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onClearLetter={() => clearLetter()}
        soundLetter={hasSound ? letterDef.glyph : null}
        soundPlaying={soundPlaying}
        onSound={playSound}
        onStackedChange={setDockStacked}
      />

      {confirmClearAll ? (
        <Confirm
          title="Limpar tudo?"
          message={`Apaga a pintura de ${alphabet.countLabel}. Não dá para desfazer depois de fechar o aviso.`}
          confirmLabel="Limpar tudo"
          onCancel={() => setConfirmClearAll(false)}
          onConfirm={clearAll}
        />
      ) : null}

      {screen === 'grid' ? (
        <LetterGrid
          alphabet={alphabet}
          current={letter}
          painted={painted}
          onPick={pickLetter}
          onClose={() => setScreen('studio')}
          onClearLetter={clearLetter}
          onClearAll={() => setConfirmClearAll(true)}
          onPickLang={pickLang}
        />
      ) : null}
    </div>
  );
}

function Arrow({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path
        d={direction === 'left' ? 'M15 5 L8 12 L15 19' : 'M9 5 L16 12 L9 19'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}