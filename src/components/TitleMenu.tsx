import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSelector } from './LanguageSelector';
import { HorrorText } from './HorrorText';
import { sound } from '../game/audio';

interface TitleMenuProps {
  savedNight: number;
  showHelp: boolean;
  modalOpen?: boolean;
  onToggleHelp: () => void;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenCityMap: () => void;
  onOpenMap: () => void;
  onOpenSettings: () => void;
}

export function TitleMenu({
  savedNight,
  showHelp,
  modalOpen = false,
  onToggleHelp,
  onNewGame,
  onContinue,
  onOpenCityMap,
  onOpenMap,
  onOpenSettings,
}: TitleMenuProps) {
  const { t } = useI18n();
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string>(savedNight > 1 ? 'continue' : 'new');

  // Authentic horizontal CRT static snow canvas overlay (like FNaF 1 title screen)
  useEffect(() => {
    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastDraw = 0;

    const drawStatic = (now: number) => {
      raf = requestAnimationFrame(drawStatic);
      if (now - lastDraw < 48) return; // ~20fps gritty static snow
      lastDraw = now;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Horizontal bright/dark static streaks across screen
      for (let i = 0; i < 420; i++) {
        const y = Math.random() * h;
        const x = Math.random() * w;
        const sw = 12 + Math.random() * 88;
        const shade = Math.random() > 0.45 ? 235 : 25;
        const alpha = 0.06 + Math.random() * 0.22;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha})`;
        ctx.fillRect(x, y, sw, 1.5);
      }

      // Occasional crisp horizontal glitch line
      if (Math.random() < 0.24) {
        const gy = Math.random() * h;
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(0, gy, w, 2);
      }
    };

    raf = requestAnimationFrame(drawStatic);
    return () => cancelAnimationFrame(raf);
  }, []);

  const titleLines = useMemo(
    () => [...t.gameTitleLine1.split(/\s+/), t.gameTitleLine2],
    [t.gameTitleLine1, t.gameTitleLine2],
  );

  const menuItems = useMemo(
    () => [
      { id: 'new', label: t.newGame, action: onNewGame },
      ...(savedNight > 1
        ? [{ id: 'continue', label: `${t.continueGame} (${t.nightLabel} ${savedNight})`, action: onContinue }]
        : []),
      { id: 'citymap', label: t.cityMapBtn, action: onOpenCityMap },
      { id: 'map', label: t.floorMap, action: onOpenMap },
      { id: 'settings', label: t.settings, action: onOpenSettings },
      { id: 'help', label: t.howToPlay, action: onToggleHelp },
    ],
    [savedNight, t.newGame, t.continueGame, t.nightLabel, t.cityMapBtn, t.floorMap, t.settings, t.howToPlay, onNewGame, onContinue, onOpenCityMap, onOpenMap, onOpenSettings, onToggleHelp],
  );

  useEffect(() => {
    if (modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setHoveredId((curr) => {
          const idx = menuItems.findIndex((m) => m.id === curr);
          const next = menuItems[(idx + 1) % menuItems.length];
          sound.tone(420, 0.03, 'square', 0.04);
          return next.id;
        });
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setHoveredId((curr) => {
          const idx = menuItems.findIndex((m) => m.id === curr);
          const next = menuItems[(idx - 1 + menuItems.length) % menuItems.length];
          sound.tone(420, 0.03, 'square', 0.04);
          return next.id;
        });
      } else if (e.code === 'Enter') {
        const activeItem = menuItems.find((m) => m.id === hoveredId);
        if (activeItem) {
          sound.tone(560, 0.05, 'triangle', 0.07);
          activeItem.action();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, menuItems, hoveredId]);

  const onHoverItem = (id: string) => {
    if (hoveredId !== id) {
      setHoveredId(id);
      sound.tone(420, 0.03, 'square', 0.04);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-7 sm:p-12 md:p-16 pointer-events-none select-none">
      {/* Left dark gradient vignette so left typography reads cleanly while Pip looms on the right */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(4,4,6,0.92) 0%, rgba(4,4,6,0.6) 40%, rgba(4,4,6,0.06) 68%, rgba(4,4,6,0.28) 100%)',
        }}
      />

      {/* Horizontal CRT static snow + FNaF rolling tear bar */}
      <canvas
        ref={staticCanvasRef}
        width={480}
        height={270}
        className="fixed inset-0 w-full h-full pointer-events-none opacity-65"
      />
      <div className="fnaf-scan-bar" />

      {/* Top Bar: Language Selector tucked cleanly at top-right */}
      <div className="relative z-10 flex items-start justify-end pointer-events-auto">
        <LanguageSelector align="right" />
      </div>

      {/* Main Stacked Title & Classic `>>` Menu List */}
      <div className="relative z-10 max-w-md my-auto pointer-events-auto">
        <h1 className="font-display text-3xl sm:text-4xl md:text-[42px] leading-[1.15] tracking-[0.04em] text-[#f5f3ec]">
          {titleLines.map((line, i) => (
            <span key={`${i}-${line}`} className="block">
              <HorrorText
                text={line}
                baseDelayMs={i * 110}
                staggerMs={24}
                flicker
              />
            </span>
          ))}
        </h1>

        <nav className="mt-8 sm:mt-10 flex flex-col items-start gap-2.5">
          {menuItems.map((item, idx) => {
            const active = hoveredId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => onHoverItem(item.id)}
                onFocus={() => onHoverItem(item.id)}
                onClick={() => {
                  sound.tone(560, 0.05, 'triangle', 0.07);
                  item.action();
                }}
                style={{ animationDelay: `${140 + idx * 55}ms` }}
                className={`menu-enter group flex items-center text-left font-mono text-xl sm:text-2xl tracking-[0.04em] transition-all duration-150 cursor-pointer py-0.5 focus-visible:outline-none ${
                  active
                    ? 'text-white translate-x-1.5 menu-btn-active'
                    : 'text-[#d4d0c7]/75 hover:text-white'
                }`}
              >
                <span
                  className={`inline-block w-9 text-[#e6c670] transition-opacity ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  &gt;&gt;
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {showHelp && (
          <div className="menu-enter mt-5 p-3.5 bg-black/88 border border-white/25 font-mono text-xs leading-relaxed text-[#e7e2d5]">
            {t.howToPlayText}
          </div>
        )}
      </div>

      {/* Classic FNaF Corner Footers */}
      <div className="relative z-10 flex items-center justify-between font-mono text-xs text-white/65 tracking-wider">
        <span>{t.menuFooter}</span>
        <span className="shrink-0 ml-4">{t.timeCardEmployer}</span>
      </div>
    </div>
  );
}
