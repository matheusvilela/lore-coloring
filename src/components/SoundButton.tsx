type Props = {
  letter: string;
  playing: boolean;
  onPlay: () => void;
  className: string;
};

/**
 * Botão que fala a letra atual (D18). O mesmo botão mora em lugares
 * diferentes conforme o layout — centro do dock, centro do pager ou
 * canaleta direita — quem decide é o App/Dock; aqui só o visual.
 */
export function SoundButton({ letter, playing, onPlay, className }: Props) {
  return (
    <button
      type="button"
      className={`${className} sound-btn${playing ? ' is-playing' : ''}`}
      onClick={onPlay}
      aria-label={`Ouvir a letra ${letter}`}
    >
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" aria-hidden="true">
        <path
          d="M4 9.5v5h3.2L12 18.6V5.4L7.2 9.5H4Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          className="sound-wave sound-wave--1"
          d="M15.2 9.4a3.7 3.7 0 0 1 0 5.2"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          className="sound-wave sound-wave--2"
          d="M17.8 7a7.2 7.2 0 0 1 0 10"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
