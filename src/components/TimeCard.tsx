import { useEffect, useState } from 'react';
import { formatText } from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';
import { sound } from '../game/audio';

interface TimeCardProps {
  night: number;
  onReady: () => void;
}

export function TimeCard({ night, onReady }: TimeCardProps) {
  const { t } = useI18n();
  const [step, setStep] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => {
      setStep(1);
      sound.tone(360, 0.06, 'square', 0.08);
    }, 650);
    const t2 = setTimeout(() => {
      setStep(2);
      sound.tone(420, 0.06, 'square', 0.08);
    }, 1350);
    const t3 = setTimeout(() => {
      setStep(3);
      sound.tone(520, 0.08, 'square', 0.1);
    }, 2100);
    const t4 = setTimeout(() => {
      setStep(4);
      sound.tone(240, 0.14, 'square', 0.16, -90);
    }, 2750);
    const done = setTimeout(onReady, 4300);

    const onKey = () => onReady();
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(done);
      window.removeEventListener('keydown', onKey);
    };
  }, [onReady]);

  const statuses = [t.timeCardStatus1, t.timeCardStatus2, t.timeCardStatus3, t.timeCardStatus4];
  const tip = t.tips[(night - 1) % t.tips.length] || t.tips[0];

  return (
    <div
      onClick={onReady}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#060609] p-4 cursor-pointer select-none"
    >
      <div className="w-full max-w-md bg-[#ebe2cd] text-[#1c1915] border-2 border-[#7b6c52] shadow-[0_24px_70px_rgba(0,0,0,0.9)] p-6 sm:p-8 font-mono relative">
        <div className="border-b-2 border-[#1c1915]/25 pb-3">
          <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#7a231c]">
            {t.timeCardEmployer}
          </div>
          <div className="text-xs text-[#463f35] mt-0.5">{t.timeCardRole}</div>
        </div>

        <div className="mt-5 flex items-baseline justify-between">
          <div className="text-2xl sm:text-3xl font-bold tracking-tight">
            {formatText(t.timeCardNightOf, { n: night })}
          </div>
          {step >= 4 && (
            <div className="px-2.5 py-0.5 border-2 border-[#b91c1c] text-[#b91c1c] font-bold text-xs tracking-widest -rotate-6">
              {t.timeCardClockedIn}
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-xs border-y border-[#1c1915]/20 py-3">
          <div>
            <div className="text-[#5d5446] uppercase">{t.timeCardHours}</div>
            <div className="font-bold text-sm mt-0.5 tabular-nums">
              {`12:00 ${t.clockAm} – 6:00 ${t.clockAm}`}
            </div>
          </div>
          <div>
            <div className="text-[#5d5446] uppercase">{t.timeCardWage}</div>
            <div className="font-bold text-sm mt-0.5 text-[#146834]">{t.timeCardPayRate}</div>
          </div>
        </div>

        {/* 4 Tick Progress */}
        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-2 transition-colors duration-200 ${
                step > i ? 'bg-[#1c1915]' : 'bg-[#1c1915]/15'
              }`}
            />
          ))}
        </div>
        <div className="mt-2.5 text-xs text-[#463f35] min-h-4">
          {statuses[Math.max(0, Math.min(3, step - 1))]}
        </div>

        <div className="mt-5 pt-3 border-t border-[#1c1915]/20 text-xs text-[#3b3328] leading-relaxed">
          <span className="font-bold text-[#7a231c] uppercase mr-1">{t.tipPrefix}</span>
          {tip}
        </div>
      </div>
    </div>
  );
}
