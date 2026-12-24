import { useEffect, useRef, useState } from 'react';
import { Pause, Map as MapIcon, MapPin, Camera, Flashlight, Shield, Crosshair } from 'lucide-react';
import type { FloorplanState, HudSnapshot, WeaponId } from '../game/engine';
import { useI18n } from '../i18n/I18nContext';
import { formatText } from '../i18n/translations';
import { FloorplanSvg } from './FloorplanMap';

interface GameHUDProps {
  hud: HudSnapshot;
  floorplan: FloorplanState;
  onToggleDoor: (side: 'L' | 'R') => void;
  onToggleLight: (side: 'L' | 'R') => void;
  onToggleCams: () => void;
  onSelectCam: (idx: number) => void;
  onSelectWeapon: (weapon: WeaponId) => void;
  onToggleFlashlight: () => void;
  onReload: () => void;
  onFireOrInteract: () => void;
  onInteract: () => void;
  onStartNextNight: () => void;
  onToggleOutside: () => void;
  onBuy: (slot: 1 | 2 | 3) => void;
  onOpenCityMap: () => void;
  onOpenMap: () => void;
  onPause: () => void;
  onMoveStick: (x: number, y: number, sprint: boolean) => void;
}

export function GameHUD({
  hud,
  floorplan,
  onToggleDoor,
  onToggleLight,
  onToggleCams,
  onSelectCam,
  onSelectWeapon,
  onToggleFlashlight,
  onReload,
  onFireOrInteract,
  onInteract,
  onStartNextNight,
  onToggleOutside,
  onBuy,
  onOpenCityMap,
  onOpenMap,
  onPause,
  onMoveStick,
}: GameHUDProps) {
  const { t } = useI18n();
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const stickOrigin = useRef<{ x: number; y: number } | null>(null);
  const cctvStaticRef = useRef<HTMLCanvasElement | null>(null);
  const staticBurstRef = useRef(0);
  staticBurstRef.current = hud.camStaticBurst;

  const isNight = hud.phase === 'night';
  const isDay = hud.phase === 'day';
  const isOutside = hud.phase === 'outside';
  const isHome = hud.phase === 'home';

  const usageBars = Array.from({ length: 5 }, (_, i) => i < hud.usage);

  // Gritty horizontal static & camera-switch snow burst when CCTV monitor is open
  useEffect(() => {
    if (!isNight || !hud.camOpen) return;
    const canvas = cctvStaticRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - lastDraw < 42) return;
      lastDraw = now;

      const w = canvas.width;
      const h = canvas.height;
      const burst = staticBurstRef.current;

      ctx.clearRect(0, 0, w, h);
      if (burst > 0.05) {
        ctx.fillStyle = `rgba(18, 20, 22, ${Math.min(0.82, burst * 0.78)})`;
        ctx.fillRect(0, 0, w, h);
      }

      const count = burst > 0.1 ? Math.floor(240 + burst * 900) : 220;
      for (let i = 0; i < count; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const sw = 10 + Math.random() * (burst > 0.1 ? 120 : 75);
        const shade = Math.random() > 0.45 ? 240 : 20;
        const alpha = (0.05 + Math.random() * 0.16) * (1 + burst * 2.2);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},${Math.min(0.85, alpha)})`;
        ctx.fillRect(x, y, sw, burst > 0.15 ? 2 : 1.4);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isNight, hud.camOpen]);

  const handleStickStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    stickOrigin.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleStickMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch || !stickOrigin.current) return;
    const dx = touch.clientX - stickOrigin.current.x;
    const dy = touch.clientY - stickOrigin.current.y;
    const maxR = 36;
    const dist = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(maxR, dist);
    const nx = (dx / dist) * clamped;
    const ny = (dy / dist) * clamped;
    setStickOffset({ x: nx, y: ny });
    onMoveStick(nx / maxR, -ny / maxR, dist > maxR * 0.85);
  };

  const handleStickEnd = () => {
    stickOrigin.current = null;
    setStickOffset({ x: 0, y: 0 });
    onMoveStick(0, 0, false);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none font-mono text-[#f2eee4]">
      {/* Center Crosshair when not inside cameras */}
      {!hud.camOpen && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div
            className={`w-1.5 h-1.5 rounded-full transition-colors ${
              hud.hitMarker ? 'bg-[#ff3d33] scale-150' : 'bg-white/75'
            }`}
          />
          {hud.hitMarker && (
            <div className="absolute -inset-2 border border-[#ff3d33]/80 rotate-45" />
          )}
        </div>
      )}

      {/* AUTHENTIC FNaF CCTV MONITOR OVERLAY */}
      {isNight && hud.camOpen && (
        <div className="fixed inset-0 z-10 animate-monitor-flip pointer-events-none">
          {/* TV static snow & switch-flash burst */}
          <canvas
            ref={cctvStaticRef}
            width={480}
            height={270}
            className="fixed inset-0 w-full h-full pointer-events-none"
          />

          {/* Crisp 2px white outer CCTV border */}
          <div className="fixed inset-3 sm:inset-5 border-2 border-white/85 pointer-events-none" />

          {/* Top-Left Pulsing Red REC Circle + Pause/Map utility */}
          <div className="fixed top-7 left-7 sm:top-9 sm:left-9 flex items-center gap-3 pointer-events-auto">
            <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#ff1e1e] shadow-[0_0_16px_rgba(255,30,30,0.9)] animate-pulse" />
            <button
              type="button"
              onClick={onPause}
              className="px-2 py-1 bg-black/55 hover:bg-black/80 border border-white/30 text-[11px] uppercase cursor-pointer"
            >
              {t.pauseBtn}
            </button>
          </div>

          {/* Top-Right Classic Clock & Night Stack */}
          <div className="fixed top-6 right-7 sm:top-8 sm:right-9 text-right drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            <div className="text-2xl sm:text-4xl font-bold tracking-wide text-white tabular-nums">
              {hud.timeStr}
            </div>
            <div className="text-sm sm:text-base font-bold text-white/95">
              {t.nightLabel} {hud.night}
            </div>
            <div className="text-[11px] text-[#e6c670] mt-0.5 tabular-nums">
              {hud.activeWeapon === 'shotgun'
                ? `${t.shellAmmoLabel}: ${hud.shotgunAmmo}/${hud.shotgunReserve}`
                : `${t.ammoLabel}: ${hud.ammo}/${hud.reserve} · ${t.shellAmmoLabel}: ${hud.shotgunAmmo}/${hud.shotgunReserve}`}
            </div>
          </div>

          {/* Bottom-Left Classic Power Left + Usage Bars */}
          <div className="fixed bottom-16 left-7 sm:bottom-16 sm:left-9 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
            <div className="text-sm sm:text-lg font-bold tracking-wide text-white tabular-nums">
              {t.cctvPowerLeft}: {hud.power}%
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm sm:text-lg font-bold text-white">
              <span>{t.cctvUsage}:</span>
              <div className="flex items-center gap-1">
                {usageBars.map((on, i) => (
                  <span
                    key={i}
                    className={`w-3.5 h-5 border border-black/40 ${
                      on
                        ? i >= 3
                          ? 'bg-[#ef4444]'
                          : i === 2
                            ? 'bg-[#facc15]'
                            : 'bg-[#22ee22]'
                        : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Bottom-Right Transparent White-Wireframe FNaF Camera Map */}
          <div className="fixed bottom-14 right-6 sm:bottom-14 sm:right-8 w-64 sm:w-[340px] pointer-events-auto">
            <div className="text-base sm:text-xl font-bold tracking-wide text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] mb-1 pl-1">
              {hud.camName}
            </div>
            <FloorplanSvg
              state={floorplan}
              onSelectCam={onSelectCam}
              variant="fnaf-cctv"
            />
          </div>
        </div>
      )}

      {/* REGULAR OFFICE / DAY / OUTSIDE / HOME TOP-LEFT STATUS */}
      {(!isNight || !hud.camOpen) && (
        <div className="fixed top-4 left-4 sm:top-5 sm:left-6 flex flex-col gap-2 pointer-events-auto">
          {isDay && (
            <div className="bg-[#0b0a0e]/88 border border-[#e6c670]/30 px-3.5 py-2.5 text-xs space-y-1">
              <div className="text-[#e6c670] font-bold uppercase tracking-widest">
                {hud.postNight5Day > 0
                  ? formatText(t.postNight5DayLabel, { d: hud.postNight5Day })
                  : `${t.dayShiftTitle} · ${t.nightLabel} ${hud.night}`}
              </div>
              <div className="text-[#d6d0c4] tabular-nums">
                {t.choreTrash}: {hud.trashDone}/{hud.trashTotal} · {t.choreTables}: {hud.tableDone}/
                {hud.tableTotal}
              </div>
              <div className="text-[#d6d0c4] tabular-nums">
                {t.choreAnimatronics}: {hud.svcDone}/{hud.svcTotal} · {t.choreScrap}: {hud.scrap} ·{' '}
                {t.moneyLabel}: ${hud.money}
              </div>
              <div className="text-[11px] text-[#a39d90] pt-0.5">{t.choreHint}</div>
              <div className="flex flex-wrap gap-2 pt-1.5">
                <button
                  type="button"
                  onClick={onStartNextNight}
                  className="px-2.5 py-1 bg-[#b82820] hover:bg-[#d9362e] text-white text-[11px] uppercase cursor-pointer"
                >
                  {hud.postNight5Day > 0
                    ? formatText(t.finishDayBtn, { d: hud.postNight5Day })
                    : `[N] ${t.nightLabel} ${hud.night + 1}`}
                </button>
                <button
                  type="button"
                  onClick={onToggleOutside}
                  className="px-2.5 py-1 bg-[#181620] hover:bg-[#242130] border border-white/20 text-[11px] uppercase cursor-pointer"
                >
                  {t.goOutsideBtn}
                </button>
              </div>
            </div>
          )}

          {isOutside && (
            <div className="bg-[#0b0a0e]/88 border border-[#e6c670]/35 px-3.5 py-2.5 text-xs space-y-1.5">
              <div className="text-[#e6c670] font-bold uppercase tracking-widest">
                {t.signCornerShop} · {t.moneyLabel}: ${hud.money}
              </div>
              {hud.nearShop && (
                <div className="flex flex-col gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => onBuy(1)}
                    className="text-left px-2.5 py-1 bg-[#171b24] hover:bg-[#232936] border border-white/15 cursor-pointer"
                  >
                    [1] {t.shopSnack} — $5
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuy(2)}
                    className="text-left px-2.5 py-1 bg-[#171b24] hover:bg-[#232936] border border-white/15 cursor-pointer"
                  >
                    [2] {t.shopAmmo} — $8
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuy(3)}
                    className="text-left px-2.5 py-1 bg-[#171b24] hover:bg-[#232936] border border-white/15 cursor-pointer"
                  >
                    [3] {t.shopScrap} — $10
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={onToggleOutside}
                className="mt-1 px-2.5 py-1 bg-[#181620] hover:bg-[#242130] border border-white/20 text-[11px] uppercase cursor-pointer"
              >
                {t.goBackInBtn}
              </button>
            </div>
          )}

          {isHome && (
            <div className="bg-[#0b0a0e]/88 border border-[#e6c670]/30 px-3.5 py-2 text-xs">
              <div className="text-[#e6c670] font-bold uppercase tracking-widest">{t.homeTitle}</div>
              <div className="text-[#d6d0c4] mt-0.5">
                {formatText(t.homeNightProgress, { n: hud.homeIdx + 1 })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {isNight ? (
              <>
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0b0a0e]/85 hover:bg-[#191721] border border-white/15 text-xs uppercase cursor-pointer"
                >
                  <MapIcon className="w-3.5 h-3.5 text-[#7fe3a0]" />
                  <span>{t.mapBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCityMap}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0b0a0e]/85 hover:bg-[#191721] border border-[#7fe3a0]/35 text-xs uppercase cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#e6c670]" />
                  <span>{t.cityMapBtn}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenCityMap}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0b0a0e]/85 hover:bg-[#191721] border border-[#7fe3a0]/40 text-xs uppercase cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#e6c670]" />
                <span>{t.cityMapBtn} [M]</span>
              </button>
            )}
            <button
              type="button"
              onClick={onPause}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0b0a0e]/85 hover:bg-[#191721] border border-white/15 text-xs uppercase cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 text-[#e6c670]" />
              <span>{t.pauseBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* REGULAR OFFICE / DAY / OUTSIDE / HOME TOP-RIGHT CLOCK & BOTTOM-LEFT POWER */}
      {(!isNight || !hud.camOpen) && (
        <>
          <div className="fixed top-4 right-4 sm:top-5 sm:right-6 text-right drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] tabular-nums">
            <div className="text-2xl sm:text-3xl font-bold tracking-wider text-white">
              {hud.timeStr}
            </div>
            <div className="text-xs sm:text-sm font-bold text-white/90">
              {t.nightLabel} {hud.night}
            </div>
            <div className="mt-1 text-xs text-[#e6c670]">
              {hud.activeWeapon === 'shotgun' ? (
                <span>
                  {t.shellAmmoLabel}: {hud.shotgunAmmo}/{hud.shotgunReserve}
                </span>
              ) : (
                <span>
                  {t.ammoLabel}: {hud.ammo}/{hud.reserve}
                </span>
              )}
              {hud.activeWeapon === 'none' && (
                <span className="ml-2 text-[#f59e0b]">
                  · {t.shellAmmoLabel}: {hud.shotgunAmmo}/{hud.shotgunReserve}
                </span>
              )}
              {hud.reloading && <span className="ml-1.5 text-[#ff6b62]">({t.reloadingTag})</span>}
            </div>
          </div>

          {isNight && (
            <div className="fixed bottom-20 left-4 sm:bottom-16 sm:left-6 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] tabular-nums">
              <div className="text-sm sm:text-base font-bold text-white">
                {t.cctvPowerLeft}: {hud.power}%
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white">
                <span>{t.cctvUsage}:</span>
                <div className="flex items-center gap-1">
                  {usageBars.map((on, i) => (
                    <span
                      key={i}
                      className={`w-3 h-4 border border-black/40 ${
                        on
                          ? i >= 3
                            ? 'bg-[#ef4444]'
                            : i === 2
                              ? 'bg-[#facc15]'
                              : 'bg-[#22ee22]'
                          : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Center-bottom Contextual Prompt / Toast */}
      {(hud.nearPrompt || hud.toast) && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 max-w-md px-4 text-center pointer-events-none">
          {hud.nearPrompt && (
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto px-4 py-1.5 bg-[#0b0a0e]/90 border border-[#e6c670]/50 text-xs text-[#e6c670] cursor-pointer"
            >
              {hud.nearPrompt}
            </button>
          )}
          {hud.toast && (
            <div className="px-4 py-2 bg-[#0b0a0e]/92 border border-white/20 text-xs text-[#f2eee4]">
              {hud.toast}
            </div>
          )}
        </div>
      )}

      {/* CLASSIC FNaF BOTTOM MONITOR FLIP BAR + COMPACT OFFICE CONTROLS */}
      <div className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-auto w-full max-w-xl px-3">
        {isNight && !hud.powerOut && (
          <button
            type="button"
            onClick={onToggleCams}
            className={`w-64 sm:w-88 py-1.5 border-2 font-mono text-xs tracking-[0.2em] uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              hud.camOpen
                ? 'bg-white/25 hover:bg-white/35 border-white/80 text-white'
                : 'bg-white/12 hover:bg-white/25 border-white/50 text-white/90'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{hud.camOpen ? `▼ ${t.closeCamerasBtn} ▼` : `▲ ${t.camerasBtn} ▲`}</span>
          </button>
        )}

        {(!isNight || !hud.camOpen) && (
          <div dir="ltr" className="flex flex-wrap items-center justify-center gap-1.5">
            {isNight && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleDoor('L')}
                  className={`px-2.5 py-1 text-[11px] border flex items-center gap-1 cursor-pointer ${
                    hud.doorL
                      ? 'bg-[#14532d]/90 border-[#4ade80] text-white'
                      : 'bg-[#0d0c11]/88 border-white/20 text-[#d6d0c4] hover:bg-[#1b1924]'
                  }`}
                >
                  <Shield className="w-3 h-3" />
                  <span>
                    {t.leftDoorBtn}
                    {hud.doorLvlL > 0 ? ` L${hud.doorLvlL}` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLight('L')}
                  className={`px-2.5 py-1 text-[11px] border cursor-pointer ${
                    hud.lightL
                      ? 'bg-[#713f12]/90 border-[#facc15] text-white'
                      : 'bg-[#0d0c11]/88 border-white/20 text-[#d6d0c4] hover:bg-[#1b1924]'
                  }`}
                >
                  {t.leftLightBtn}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLight('R')}
                  className={`px-2.5 py-1 text-[11px] border cursor-pointer ${
                    hud.lightR
                      ? 'bg-[#713f12]/90 border-[#facc15] text-white'
                      : 'bg-[#0d0c11]/88 border-white/20 text-[#d6d0c4] hover:bg-[#1b1924]'
                  }`}
                >
                  {t.rightLightBtn}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleDoor('R')}
                  className={`px-2.5 py-1 text-[11px] border flex items-center gap-1 cursor-pointer ${
                    hud.doorR
                      ? 'bg-[#14532d]/90 border-[#4ade80] text-white'
                      : 'bg-[#0d0c11]/88 border-white/20 text-[#d6d0c4] hover:bg-[#1b1924]'
                  }`}
                >
                  <Shield className="w-3 h-3" />
                  <span>
                    {t.rightDoorBtn}
                    {hud.doorLvlR > 0 ? ` L${hud.doorLvlR}` : ''}
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onToggleFlashlight}
              className={`px-2.5 py-1 text-[11px] border flex items-center gap-1 cursor-pointer ${
                hud.flashlightOn
                  ? 'bg-[#713f12]/90 border-[#facc15] text-white'
                  : 'bg-[#0d0c11]/88 border-white/20 text-[#d6d0c4] hover:bg-[#1b1924]'
              }`}
            >
              <Flashlight className="w-3 h-3" />
              <span>{t.flashlightBtn}</span>
            </button>
          </div>
        )}
      </div>

      {/* DEDICATED WEAPON EQUIPMENT DOCK (Bottom-Right when not inside CCTV) */}
      {(!isNight || !hud.camOpen) && (
        <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-6 z-30 pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="bg-[#0b0a0e]/90 border border-white/15 p-1.5 flex flex-wrap items-center gap-1 shadow-xl">
            <button
              type="button"
              onClick={() => onSelectWeapon('none')}
              className={`px-2.5 py-1 text-[11px] border cursor-pointer transition-colors ${
                hud.activeWeapon === 'none'
                  ? 'bg-white/20 border-white/70 text-white'
                  : 'bg-[#121118] border-white/15 text-[#a39d90] hover:bg-[#1c1a24]'
              }`}
            >
              {t.weaponNone}
            </button>
            <button
              type="button"
              onClick={() => onSelectWeapon('pistol')}
              className={`px-2.5 py-1 text-[11px] border flex items-center gap-1.5 cursor-pointer transition-colors ${
                hud.activeWeapon === 'pistol'
                  ? 'bg-[#7f1d1d]/90 border-[#f87171] text-white'
                  : 'bg-[#121118] border-white/15 text-[#d6d0c4] hover:bg-[#1c1a24]'
              }`}
            >
              <Crosshair className="w-3 h-3" />
              <span>{t.weaponPistol}</span>
              <span className="text-[#e6c670] tabular-nums">{hud.ammo}/{hud.reserve}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectWeapon('shotgun')}
              className={`px-2.5 py-1 text-[11px] border flex items-center gap-1.5 cursor-pointer transition-colors ${
                hud.activeWeapon === 'shotgun'
                  ? 'bg-[#7c2d12]/90 border-[#fb923c] text-white'
                  : 'bg-[#121118] border-white/15 text-[#d6d0c4] hover:bg-[#1c1a24]'
              }`}
            >
              <Crosshair className="w-3 h-3" />
              <span>{t.weaponShotgun}</span>
              <span className="text-[#fdba74] tabular-nums">
                {hud.shotgunAmmo}/{hud.shotgunReserve}
              </span>
            </button>
            {hud.activeWeapon !== 'none' && (
              <button
                type="button"
                onClick={onReload}
                className="px-2.5 py-1 text-[11px] border bg-[#171b24] border-white/25 text-[#f2eee4] hover:bg-[#232936] cursor-pointer"
              >
                {t.reloadBtn}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Touch-only Virtual Joystick & Action Button for Mobile/Tablet */}
      <div className="fixed bottom-24 left-5 sm:hidden pointer-events-auto">
        <div
          onTouchStart={handleStickStart}
          onTouchMove={handleStickMove}
          onTouchEnd={handleStickEnd}
          className="w-24 h-24 rounded-full bg-white/10 border border-white/25 flex items-center justify-center touch-none"
        >
          <div
            className="w-9 h-9 rounded-full bg-white/40"
            style={{ transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)` }}
          />
        </div>
      </div>

      <div className="fixed bottom-24 right-5 sm:hidden pointer-events-auto flex flex-col gap-2">
        <button
          type="button"
          onClick={onFireOrInteract}
          className="w-16 h-16 rounded-full bg-[#b82820]/85 border border-[#ff6b62] text-white text-xs font-bold uppercase cursor-pointer"
        >
          {hud.gunEquipped ? t.fireBtn : t.actBtn}
        </button>
      </div>
    </div>
  );
}
