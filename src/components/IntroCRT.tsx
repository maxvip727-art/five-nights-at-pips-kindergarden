import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';

interface IntroCRTProps {
  onComplete: () => void;
}

export function IntroCRT({ onComplete }: IntroCRTProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'cam' | 'awake'>('cam');

  useEffect(() => {
    const camTimer = setTimeout(() => setPhase('awake'), 2100);
    const doneTimer = setTimeout(onComplete, 4800);

    const onKey = () => onComplete();
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(camTimer);
      clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const elapsed = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#040407';
      ctx.fillRect(0, 0, w, h);

      // Subtle CRT snow static
      for (let i = 0; i < 650; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const v = Math.floor(Math.random() * 55);
        ctx.fillStyle = `rgb(${v},${v},${v + 8})`;
        ctx.fillRect(x, y, 3, 2);
      }

      // Silhouette of Pip the Platypus emerging from shadow
      const reveal = Math.min(1, Math.max(0.08, elapsed / 2.6));
      ctx.save();
      ctx.translate(w / 2, h * 0.56);
      const jitterX = elapsed > 2.1 ? (Math.random() - 0.5) * 4 : 0;
      ctx.translate(jitterX, 0);

      // Conductors cap & torso silhouette
      ctx.fillStyle = `rgba(18, 13, 10, ${0.85 * reveal})`;
      ctx.beginPath();
      ctx.ellipse(0, 120, 125, 160, 0, Math.PI, 0);
      ctx.fill();

      // Head silhouette
      ctx.beginPath();
      ctx.ellipse(0, -45, 76, 84, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cap
      ctx.fillStyle = `rgba(12, 18, 30, ${0.9 * reveal})`;
      ctx.fillRect(-58, -142, 116, 36);
      ctx.fillRect(-68, -108, 136, 12);

      // Duck bill silhouette
      ctx.fillStyle = `rgba(48, 28, 12, ${0.75 * reveal})`;
      ctx.beginPath();
      ctx.ellipse(0, -14, 52, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing amber eyes
      if (elapsed > 0.7) {
        const glow = elapsed > 2.1 ? 1 : Math.min(0.8, (elapsed - 0.7) * 0.6);
        for (const ex of [-28, 28]) {
          const g = ctx.createRadialGradient(ex, -64, 1, ex, -64, 24);
          g.addColorStop(0, `rgba(255, 225, 120, ${glow})`);
          g.addColorStop(0.4, `rgba(235, 120, 20, ${glow * 0.7})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(ex, -64, 24, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 240, 180, ${glow})`;
          ctx.beginPath();
          ctx.arc(ex, -64, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      onClick={onComplete}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#030306] cursor-pointer select-none"
    >
      <canvas ref={canvasRef} width={640} height={420} className="max-w-full max-h-[68vh] object-contain" />
      <div className="mt-5 font-mono text-center tracking-[0.18em] uppercase px-4">
        {phase === 'cam' ? (
          <p className="text-xs sm:text-sm text-[#e7e2d5]/80">{t.introCamText}</p>
        ) : (
          <p className="text-base sm:text-xl font-bold text-[#ff3d33] animate-pulse">{t.introAwakeText}</p>
        )}
      </div>
      <div className="mt-6 text-[11px] font-mono tracking-[0.22em] uppercase text-[#e7e2d5]/45">
        {t.clickOrKeySkip}
      </div>
    </div>
  );
}
