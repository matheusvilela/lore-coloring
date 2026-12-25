import { useCallback, useEffect, useRef, useState } from 'react';
import type { Alphabet } from '../data/letters';

/** URL do clipe da letra, respeitando a base do Vite (/lore-coloring/). */
export function letterSoundUrl(alphabet: Alphabet, letter: string): string {
  return `${import.meta.env.BASE_URL}${alphabet.audioDir}/${letter}.mp3`;
}

/**
 * Som da letra atual, nos alfabetos que têm clipes (latim — D18, russo —
 * D21; o coreano não tem `audioDir` e fica sem som).
 *
 * Um único elemento tocando por vez: reapertar reinicia o clipe do começo,
 * trocar de letra ou de alfabeto para o som, e nada toca sozinho ao navegar.
 * Os clipes da letra atual e das vizinhas são pré-carregados para o toque
 * responder na hora; falha de carga é silenciosa (nada de erro para a criança).
 */
export function useLetterSound(alphabet: Alphabet, letter: string, neighbors: readonly string[]) {
  const cacheRef = useRef(new Map<string, HTMLAudioElement>());
  const playingRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const hasSound = alphabet.audioDir !== undefined;

  const elementFor = useCallback(
    (item: string): HTMLAudioElement => {
      const url = letterSoundUrl(alphabet, item);
      let audio = cacheRef.current.get(url);
      if (!audio) {
        audio = new Audio(url);
        audio.preload = 'auto';
        cacheRef.current.set(url, audio);
      }
      return audio;
    },
    [alphabet],
  );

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
  }, [alphabet, letter, stop]);

  // pré-carrega atual + vizinhas (mesma ideia do preload das imagens)
  useEffect(() => {
    if (!hasSound) return;
    for (const item of [letter, ...neighbors]) {
      elementFor(item).load();
    }
  }, [hasSound, letter, neighbors, elementFor]);

  useEffect(() => stop, [stop]);

  const play = useCallback(() => {
    if (!hasSound) return;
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
  }, [hasSound, letter, elementFor]);

  return { playing, play };
}
