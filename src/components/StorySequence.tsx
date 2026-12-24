import { useEffect, useRef, useState } from 'react';
import { createStoryScenePlayer, type StorySceneController } from '../game/storyScenes';
import { sound } from '../game/audio';
import { useI18n } from '../i18n/I18nContext';

interface StorySequenceProps {
  onComplete: () => void;
}

export function StorySequence({ onComplete }: StorySequenceProps) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<StorySceneController | null>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [wordCount, setWordCount] = useState(0);
  const [fadingVeil, setFadingVeil] = useState(true);

  const lines = t.storyScenes;
  const currentLine = lines[sceneIdx] || '';
  const words = currentLine.split(/\s+/).filter(Boolean);

  const linesRef = useRef(lines);
  linesRef.current = lines;
  const wordsLenRef = useRef(words.length);
  wordsLenRef.current = words.length;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const initialBundleRef = useRef(t);

  useEffect(() => {
    if (!containerRef.current) return;
    const ctrl = createStoryScenePlayer(containerRef.current, initialBundleRef.current);
    playerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    playerRef.current?.setLanguageBundle(t);
  }, [t]);

  useEffect(() => {
    const totalWords = wordsLenRef.current;
    const totalLines = linesRef.current.length;
    playerRef.current?.setScene(sceneIdx);
    setWordCount(0);
    setFadingVeil(true);
    const fadeInTimer = setTimeout(() => setFadingVeil(false), 75);

    if (sceneIdx === 9) {
      sound.playCutsceneCue('phone');
    } else if (sceneIdx > 0) {
      sound.playCutsceneCue('transition');
    }

    // Smooth typewriter reveal for story scene subtitle
    const interval = setInterval(() => {
      setWordCount((prev) => {
        if (prev >= totalWords) {
          clearInterval(interval);
          return prev;
        }
        if (prev % 3 === 0) sound.tone(420, 0.025, 'sine', 0.025);
        return prev + 1;
      });
    }, 105);

    const holdMs = Math.max(4800, totalWords * 145 + 1700);
    const fadeOutTimer = setTimeout(() => setFadingVeil(true), Math.max(400, holdMs - 380));
    const autoAdvance = setTimeout(() => {
      if (sceneIdx + 1 >= totalLines) {
        onCompleteRef.current();
      } else {
        setSceneIdx((i) => i + 1);
      }
    }, holdMs);

    return () => {
      clearTimeout(fadeInTimer);
      clearTimeout(fadeOutTimer);
      clearInterval(interval);
      clearTimeout(autoAdvance);
    };
  }, [sceneIdx]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onCompleteRef.current();
      else if (e.code === 'Space' || e.code === 'Enter') {
        if (wordCount < wordsLenRef.current) {
          setWordCount(wordsLenRef.current);
        } else if (sceneIdx + 1 >= linesRef.current.length) {
          onCompleteRef.current();
        } else {
          setSceneIdx((i) => i + 1);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sceneIdx, wordCount]);

  const handleAdvance = () => {
    if (wordCount < words.length) {
      setWordCount(words.length);
    } else if (sceneIdx + 1 >= lines.length) {
      onComplete();
    } else {
      setSceneIdx((i) => i + 1);
    }
  };

  return (
    <div
      onClick={handleAdvance}
      className="fixed inset-0 z-40 bg-black cursor-pointer select-none"
    >
      <div ref={containerRef} className="absolute inset-0" />

      {/* Subtle cinema film grain + soft lens edge falloff (no backdrop-filter) */}
      <div className="fixed inset-0 cinema-film-grain" />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 46%, rgba(0,0,0,0.74) 100%)',
        }}
      />
      {/* Cross-fade transition veil */}
      <div
        className="fixed inset-0 pointer-events-none transition-opacity duration-500 bg-black"
        style={{ opacity: fadingVeil ? 0.94 : 0 }}
      />

      {/* Cinematic letterbox bars */}
      <div className="fixed top-0 inset-x-0 bg-black z-10 border-b border-[#e6c670]/15 shadow-[0_8px_24px_rgba(0,0,0,0.85)]">
        <div className="h-14 sm:h-16 flex items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-[#e6c670] animate-pulse" />
            <span className="font-mono text-[11px] sm:text-xs tracking-[0.22em] uppercase text-[#e6c670]/90">
              {t.storyHeader} · {String(sceneIdx + 1).padStart(2, '0')}/
              {String(lines.length).padStart(2, '0')}
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onComplete();
            }}
            className="px-3 py-1 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-mono text-[11px] tracking-[0.18em] uppercase cursor-pointer"
          >
            {t.skipBtn}
          </button>
        </div>
        {/* Segmented chapter timeline */}
        <div className="grid grid-cols-10 gap-0.5 px-6 sm:px-10 pb-2">
          {lines.map((_, idx) => (
            <div
              key={idx}
              className={`h-0.5 transition-colors duration-300 ${
                idx < sceneIdx
                  ? 'bg-[#e6c670]/60'
                  : idx === sceneIdx
                    ? 'bg-[#e6c670]'
                    : 'bg-white/15'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="fixed bottom-0 inset-x-0 min-h-28 sm:min-h-32 bg-black border-t border-[#e6c670]/15 shadow-[0_-10px_28px_rgba(0,0,0,0.9)] z-10 flex flex-col items-center justify-center px-6 py-4 text-center">
        <p
          key={sceneIdx}
          className="cinema-subtitle-in max-w-3xl font-mono text-sm sm:text-base md:text-lg leading-relaxed text-[#f4efe3] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
        >
          {words.slice(0, wordCount).join(' ')}
        </p>
        <div className="mt-2 font-mono text-[10px] tracking-[0.22em] uppercase text-white/40">
          {t.clickOrEscSkip}
        </div>
      </div>
    </div>
  );
}
