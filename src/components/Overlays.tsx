import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { LanguageSelector } from './LanguageSelector';
import { HorrorText } from './HorrorText';
import { formatText, LANGUAGES } from '../i18n/translations';
import { sound } from '../game/audio';
import type { QualityPreset } from '../game/engine';

interface SettingsModalProps {
  volume: number;
  sensitivity: number;
  quality: QualityPreset;
  onVolumeChange: (v: number) => void;
  onSensitivityChange: (s: number) => void;
  onQualityChange: (q: QualityPreset) => void;
  onClose: () => void;
}

export function SettingsModal({
  volume,
  sensitivity,
  quality,
  onVolumeChange,
  onSensitivityChange,
  onQualityChange,
  onClose,
}: SettingsModalProps) {
  const { lang, t } = useI18n();
  const currentLang = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="menu-enter relative overflow-hidden w-full max-w-md bg-[#0e0c12] border border-[#e6c670]/35 p-6 font-mono text-[#f2eee4] shadow-2xl"
      >
        {/* Phosphor CRT sweep across the settings panel whenever language changes */}
        <span
          key={`sweep-${lang}`}
          aria-hidden="true"
          className="lang-switch-sweep absolute inset-0 bg-gradient-to-r from-transparent via-[#e6c670]/20 to-transparent"
        />

        <div className="relative z-10 flex items-center justify-between border-b border-white/15 pb-3 mb-5">
          <h2 className="font-display text-lg tracking-[0.16em] uppercase text-[#e6c670]">
            <HorrorText key={`st-${lang}`} text={t.settings} flicker={false} staggerMs={22} />
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-xs px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer"
          >
            {t.backBtn} [Esc]
          </button>
        </div>

        <div className="relative z-10 space-y-5 text-xs">
          {/* Language with live phosphor feedback */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-col gap-0.5">
              <span className="uppercase tracking-wider text-[#c5bfb2]">
                <HorrorText key={`ll-${lang}`} text={t.languageLabel} flicker={false} staggerMs={16} />
              </span>
              <span className="text-[11px] text-[#e6c670]/80">
                {currentLang.englishName} · {currentLang.code.toUpperCase()}
                {currentLang.rtl ? ' · RTL' : ''}
              </span>
            </div>
            <LanguageSelector compact />
          </div>

          {/* Volume */}
          <div>
            <div className="flex justify-between mb-1.5">
              <span className="uppercase tracking-wider text-[#c5bfb2]">{t.volumeLabel}</span>
              <span className="tabular-nums text-[#e6c670]">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="w-full accent-[#d9362e] cursor-pointer"
            />
          </div>

          {/* Look Sensitivity */}
          <div>
            <div className="flex justify-between mb-1.5">
              <span className="uppercase tracking-wider text-[#c5bfb2]">{t.sensitivityLabel}</span>
              <span className="tabular-nums text-[#e6c670]">{sensitivity.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.35}
              max={2.2}
              step={0.05}
              value={sensitivity}
              onChange={(e) => onSensitivityChange(Number(e.target.value))}
              className="w-full accent-[#d9362e] cursor-pointer"
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <div className="uppercase tracking-wider text-[#c5bfb2] mb-2">{t.qualityLabel}</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['low', t.qualityLow],
                  ['balanced', t.qualityBalanced],
                  ['high', t.qualityHigh],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onQualityChange(preset)}
                  className={`py-2 px-2 border text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                    quality === preset
                      ? 'bg-[#b82820] border-[#ff6b62]/60 text-white'
                      : 'bg-[#17141d] border-white/15 text-[#c5bfb2] hover:bg-[#231f2b]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  night: number;
  timeStr: string;
  power: number;
  modalOpen?: boolean;
  onResume: () => void;
  onOpenCityMap: () => void;
  onOpenMap: () => void;
  onOpenSettings: () => void;
  onLeaveMenu: () => void;
}

export function PauseModal({
  night,
  timeStr,
  power,
  modalOpen = false,
  onResume,
  onOpenCityMap,
  onOpenMap,
  onOpenSettings,
  onLeaveMenu,
}: PauseModalProps) {
  const { t } = useI18n();
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredId, setHoveredId] = useState<string>('resume');
  const [showHelp, setShowHelp] = useState(false);

  // Subtle CRT static snow overlay on the ESC pause menu matching the main menu
  useEffect(() => {
    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastDraw = 0;

    const drawStatic = (now: number) => {
      raf = requestAnimationFrame(drawStatic);
      if (now - lastDraw < 52) return;
      lastDraw = now;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 280; i++) {
        const y = Math.random() * h;
        const x = Math.random() * w;
        const sw = 10 + Math.random() * 75;
        const shade = Math.random() > 0.45 ? 235 : 25;
        const alpha = 0.05 + Math.random() * 0.17;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha})`;
        ctx.fillRect(x, y, sw, 1.4);
      }
      if (Math.random() < 0.18) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(0, Math.random() * h, w, 1.5);
      }
    };

    raf = requestAnimationFrame(drawStatic);
    return () => cancelAnimationFrame(raf);
  }, []);

  const menuItems = useMemo(
    () => [
      { id: 'resume', label: t.resumeBtn, action: onResume },
      { id: 'citymap', label: t.cityMapBtn, action: onOpenCityMap },
      { id: 'map', label: t.floorMap, action: onOpenMap },
      { id: 'settings', label: t.settings, action: onOpenSettings },
      { id: 'help', label: t.howToPlay, action: () => setShowHelp((v) => !v) },
      { id: 'leave', label: t.leaveMenuBtn, action: onLeaveMenu },
    ],
    [t.resumeBtn, t.cityMapBtn, t.floorMap, t.settings, t.howToPlay, t.leaveMenuBtn, onResume, onOpenCityMap, onOpenMap, onOpenSettings, onLeaveMenu],
  );

  useEffect(() => {
    if (modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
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
        const active = menuItems.find((m) => m.id === hoveredId);
        if (active) {
          sound.tone(560, 0.05, 'triangle', 0.07);
          active.action();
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
    <div className="fixed inset-0 z-40 flex flex-col justify-between p-7 sm:p-12 md:p-16 bg-black/75 backdrop-blur-[2px] select-none">
      {/* CRT Static & rolling scan bar matching main title menu */}
      <canvas
        ref={staticCanvasRef}
        width={480}
        height={270}
        className="fixed inset-0 w-full h-full pointer-events-none opacity-55"
      />
      <div className="fnaf-scan-bar" />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(4,4,6,0.92) 0%, rgba(4,4,6,0.65) 42%, rgba(4,4,6,0.28) 100%)',
        }}
      />

      {/* Top right shift info (unboxed metadata) */}
      <div className="relative z-10 flex items-center justify-between font-mono text-xs text-white/70 tabular-nums">
        <span>{t.timeCardEmployer}</span>
        <span>
          {t.nightLabel} {night} · {timeStr} · {t.powerLabel} {power}%
        </span>
      </div>

      {/* Left-aligned FNaF Menu & Horror Letter Title */}
      <div className="relative z-10 max-w-md my-auto">
        <div className="font-mono text-xs tracking-[0.22em] uppercase text-[#e6c670]/85 mb-2">
          {t.gameTitleLine1} {t.gameTitleLine2}
        </div>
        <h2 className="font-display text-4xl sm:text-5xl tracking-[0.08em] text-[#f5f3ec]">
          <HorrorText text={t.pausedTitle} staggerMs={35} flicker />
        </h2>

        <nav className="mt-7 sm:mt-9 flex flex-col items-start gap-2.5">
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
                style={{ animationDelay: `${80 + idx * 45}ms` }}
                className={`menu-enter flex items-center text-left font-mono text-xl sm:text-2xl tracking-[0.04em] transition-all duration-150 cursor-pointer py-0.5 focus-visible:outline-none ${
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

      {/* Bottom Esc prompt */}
      <div className="relative z-10 flex items-center justify-between font-mono text-xs text-white/55 tracking-wider">
        <span>[Esc] {t.resumeBtn}</span>
        <span>[↑/↓] · [Enter]</span>
      </div>
    </div>
  );
}

interface EndScreenProps {
  kind: 'caught' | 'win';
  caughtBy: string;
  caughtAt: string;
  onRetry: () => void;
  onMenu: () => void;
}

export function EndScreen({ kind, caughtBy, caughtAt, onRetry, onMenu }: EndScreenProps) {
  const { t } = useI18n();

  if (kind === 'caught') {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/82 p-6 text-center font-mono">
        <h2 className="font-display text-5xl sm:text-6xl text-[#e03228] tracking-widest mb-4">
          <HorrorText text={t.caughtTitle} staggerMs={45} flicker />
        </h2>
        <p className="max-w-md text-sm text-[#e7e2d5] leading-relaxed mb-8">
          {formatText(t.caughtBody, { name: caughtBy, hour: caughtAt })}
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <button
            type="button"
            onClick={onRetry}
            className="px-6 py-3 bg-[#b82820] hover:bg-[#d9362e] text-white text-xs uppercase tracking-[0.2em] cursor-pointer"
          >
            {t.tryAgainBtn}
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="px-6 py-3 bg-[#17151c] hover:bg-[#25222d] text-[#d6d0c4] border border-white/15 text-xs uppercase tracking-[0.2em] cursor-pointer"
          >
            {t.backToMenuBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#06080d]/92 p-6 text-center font-mono">
      <h2 className="font-display text-5xl sm:text-6xl text-[#e6c670] tracking-widest mb-4">
        <HorrorText text={t.survivedTitle} staggerMs={40} flicker />
      </h2>
      <p className="max-w-lg text-sm text-[#e7e2d5] leading-relaxed mb-8">{t.survivedBody}</p>
      <button
        type="button"
        onClick={onMenu}
        className="px-7 py-3 bg-[#15803d] hover:bg-[#16a34a] text-white text-xs uppercase tracking-[0.2em] cursor-pointer"
      >
        {t.backToMenuBtn}
      </button>
    </div>
  );
}
