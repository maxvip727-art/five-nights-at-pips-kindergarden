import type { CineData } from '../game/engine';
import { useI18n } from '../i18n/I18nContext';

interface CinematicOverlayProps {
  cine: CineData;
  onSkip: () => void;
}

export function CinematicOverlay({ cine, onSkip }: CinematicOverlayProps) {
  const { t } = useI18n();
  const shots = Array.from({ length: Math.max(1, cine.totalShots) }, (_, i) => i);

  return (
    <div
      onClick={onSkip}
      className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-auto cursor-pointer select-none"
    >
      {/* Subtle cinema film grain + vignette (no backdrop-filter) */}
      <div className="fixed inset-0 cinema-film-grain" />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 48%, rgba(0,0,0,0.72) 100%)',
        }}
      />

      {/* Top letterbox */}
      <div className="relative z-10 bg-black border-b border-[#e6c670]/15 shadow-[0_8px_24px_rgba(0,0,0,0.85)]">
        <div className="h-14 sm:h-16 flex items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444] animate-pulse" />
            <div className="font-mono text-xs sm:text-sm tracking-[0.22em] uppercase text-[#e6c670]">
              {cine.tag}
            </div>
            <span className="font-mono text-[11px] text-white/45 tabular-nums">
              {String(cine.shotIdx + 1).padStart(2, '0')}/
              {String(Math.max(1, cine.totalShots)).padStart(2, '0')}
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="px-3 py-1 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-mono text-[11px] tracking-[0.18em] uppercase cursor-pointer"
          >
            {t.skipBtn}
          </button>
        </div>
        <div className="flex gap-1 px-6 sm:px-10 pb-2">
          {shots.map((idx) => (
            <div
              key={idx}
              className={`h-0.5 flex-1 transition-colors duration-300 ${
                idx < cine.shotIdx
                  ? 'bg-[#e6c670]/55'
                  : idx === cine.shotIdx
                    ? 'bg-[#e6c670]'
                    : 'bg-white/15'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Black fade veil */}
      <div
        className="fixed inset-0 bg-black pointer-events-none"
        style={{ opacity: cine.fade }}
      />

      {/* Bottom letterbox with subtitle */}
      <div className="relative z-10 min-h-24 sm:min-h-28 bg-black border-t border-[#e6c670]/15 shadow-[0_-10px_28px_rgba(0,0,0,0.9)] flex flex-col items-center justify-center px-6 py-4 text-center">
        <p
          key={`${cine.shotIdx}-${cine.tag}`}
          className="cinema-subtitle-in max-w-2xl font-mono text-sm sm:text-base md:text-lg text-[#f4efe3] leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
        >
          {cine.text}
        </p>
        <div className="mt-2 font-mono text-[10px] tracking-[0.22em] uppercase text-white/40">
          {t.clickOrEscSkip}
        </div>
      </div>
    </div>
  );
}
