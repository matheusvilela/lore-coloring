import { useCallback, useEffect, useRef, useState } from 'react';
import type { LangId } from '../data/letters';

/** URL do clipe da letra latina, respeitando a base do Vite (/lore-coloring/). */
export function letterSoundUrl(letter: string): string {
  return `${import.meta.env.BASE_URL}audio/${letter}.mp3`;
}

/**
 * Som da letra atual (só alfabeto latino — D18).
 *
 * Um único elemento tocando por vez: reapertar reinicia o clipe do começo,
 * trocar de letra ou de alfabeto para o som, e nada toca sozinho ao navegar.
 * Os clipes da letra atual e das vizinhas são pré-carregados para o toque
 * responder na hora; falha de carga é silenciosa (nada de erro para a criança).
 */
export function useLetterSound(langId: LangId, letter: string, neighbors: readonly string[]) {
  const cacheRef = useRef(new Map<string, HTMLAudioElement>());
  const playingRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  const elementFor = useCallback((item: string): HTMLAudioElement => {
    let audio = cacheRef.current.get(item);
    if (!audio) {
      audio = new Audio(letterSoundUrl(item));
      audio.preload = 'auto';
      cacheRef.current.set(item, audio);
    }
    return audio;
  }, []);

  const stop = useCallback(() => {
    const audio = playingRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      playingRef.current = null;
    }
    setPlaying(false);
  }, []);

  // trocar de letra ou de alfabeto silencia o clipe anterior
  useEffect(() => {
    stop();
  }, [langId, letter, stop]);

  // pré-carrega atual + vizinhas (mesma ideia do preload das imagens)
  useEffect(() => {
    if (langId !== 'latin') return;
    for (const item of [letter, ...neighbors]) {
      elementFor(item).load();
    }
  }, [langId, letter, neighbors, elementFor]);

  useEffect(() => stop, [stop]);

  const play = useCallback(() => {
    if (langId !== 'latin') return;
    const audio = elementFor(letter);
    if (playingRef.current && playingRef.current !== audio) {
      playingRef.current.pause();
      playingRef.current.currentTime = 0;
    }
    playingRef.current = audio;
    audio.currentTime = 0;
    audio.onended = () => {
      if (playingRef.current === audio) playingRef.current = null;
      setPlaying(false);
    };
    audio.onerror = () => {
      if (playingRef.current === audio) playingRef.current = null;
      setPlaying(false);
    };
    setPlaying(true);
    audio.play().catch(() => {
      if (playingRef.current === audio) playingRef.current = null;
      setPlaying(false);
    });
  }, [langId, letter, elementFor]);

  return { playing, play };
}
