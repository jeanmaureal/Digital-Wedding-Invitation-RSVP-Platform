import { Music, Pause, Play, Volume2 } from 'lucide-react';
import {
  forwardRef,
  type JSX,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

export interface BackgroundMusicPlayerProps {
  readonly src: string;
  readonly title?: string | null | undefined;
  readonly autoplay?: boolean | undefined;
  readonly waitForEnvelopeOpen?: boolean | undefined;
  readonly coupleNames: string;
}

export interface BackgroundMusicPlayerHandle {
  readonly tryStartPlayback: () => void;
}

export const BackgroundMusicPlayer = forwardRef<
  BackgroundMusicPlayerHandle,
  BackgroundMusicPlayerProps
>(function BackgroundMusicPlayer(
  { src, title, autoplay = true, waitForEnvelopeOpen = false, coupleNames },
  ref,
): JSX.Element {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasUserPausedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const attemptPlayback = useCallback((ignoreUserPause: boolean) => {
    if (!ignoreUserPause && hasUserPausedRef.current) {
      return;
    }
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        void playPromise
          .then(() => {
            setIsPlaying(true);
          })
          .catch(() => {
            // Browser blocked autoplay before user interaction; floating toggle remains available.
          });
      } else {
        setIsPlaying(true);
      }
    } catch {
      // Ignore synchronous playback errors from restricted browser policies.
    }
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      tryStartPlayback: () => {
        if (!autoplay) {
          return;
        }
        attemptPlayback(false);
      },
    }),
    [attemptPlayback, autoplay],
  );

  useEffect(() => {
    if (!autoplay || waitForEnvelopeOpen) {
      return;
    }

    const handleFirstGesture = () => {
      attemptPlayback(false);
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [attemptPlayback, autoplay, waitForEnvelopeOpen, src]);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
    };
  }, [src]);

  const handleToggle = () => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    if (isPlaying || !audio.paused) {
      hasUserPausedRef.current = true;
      audio.pause();
      setIsPlaying(false);
      return;
    }

    hasUserPausedRef.current = false;
    attemptPlayback(true);
  };

  const displayTitle = title?.trim() || 'Music';
  const ariaLabel = isPlaying
    ? `Pause background music${title?.trim() ? `: ${title.trim()}` : ` for ${coupleNames}`}`
    : `Play background music${title?.trim() ? `: ${title.trim()}` : ` for ${coupleNames}`}`;

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-40 sm:right-6 sm:bottom-6 print:hidden">
      <audio
        key={src}
        ref={audioRef}
        src={src}
        loop
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        aria-hidden="true"
      />
      <button
        type="button"
        data-testid="invitation-music-toggle"
        onClick={handleToggle}
        aria-pressed={isPlaying}
        aria-label={ariaLabel}
        title={ariaLabel}
        className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          backgroundColor: 'var(--inv-surface, rgba(252, 250, 245, 0.92))',
          borderColor: 'var(--inv-border, rgba(154, 123, 79, 0.35))',
          color: 'var(--inv-text, #2C3527)',
        }}
      >
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-full"
          style={{
            backgroundColor: 'var(--inv-accent, #9A7B4F)',
            color: '#FFFFFF',
          }}
          aria-hidden="true"
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
          )}
        </span>
        <span className="max-w-[140px] truncate">{displayTitle}</span>
        {isPlaying ? (
          <Volume2
            className="h-3.5 w-3.5 shrink-0 opacity-80"
            style={{ color: 'var(--inv-accent, #9A7B4F)' }}
            aria-hidden="true"
          />
        ) : (
          <Music className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
        )}
      </button>
    </div>
  );
});
