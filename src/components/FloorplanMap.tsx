import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, MapPin, Navigation, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { FloorplanState, GamePhase } from '../game/engine';
import { useI18n } from '../i18n/I18nContext';
import { formatText, type TranslationBundle } from '../i18n/translations';

interface InteractiveMapViewportProps {
  children: React.ReactNode;
  resetTrigger?: string;
}

function InteractiveMapViewport({ children, resetTrigger }: InteractiveMapViewportProps) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    moved: 0,
  });

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    resetView();
  }, [resetTrigger, resetView]);

  const clampPan = useCallback((nx: number, ny: number, z: number) => {
    const el = containerRef.current;
    const maxX = el ? el.clientWidth * 0.65 * z : 420;
    const maxY = el ? el.clientHeight * 0.65 * z : 260;
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
      moved: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    d.moved = Math.hypot(dx, dy);
    if (d.moved > 3 && !isDragging) {
      setIsDragging(true);
    }
    setPan(clampPan(d.origPanX + dx, d.origPanY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  // Swallow accidental click on SVG pins/cameras right after a cursor drag
  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current.moved > 5) {
      e.stopPropagation();
      e.preventDefault();
      dragRef.current.moved = 0;
    }
  };

  const adjustZoom = useCallback(
    (delta: number, clientX?: number, clientY?: number) => {
      setZoom((prevZoom) => {
        const nextZoom = Math.max(0.85, Math.min(3.0, Number((prevZoom + delta).toFixed(2))));
        if (nextZoom === prevZoom) return prevZoom;
        const el = containerRef.current;
        if (el && typeof clientX === 'number' && typeof clientY === 'number') {
          const rect = el.getBoundingClientRect();
          const cx = clientX - rect.left - rect.width / 2;
          const cy = clientY - rect.top - rect.height / 2;
          const scaleRatio = nextZoom / prevZoom;
          setPan((prevPan) =>
            clampPan(
              cx - (cx - prevPan.x) * scaleRatio,
              cy - (cy - prevPan.y) * scaleRatio,
              nextZoom,
            ),
          );
        } else {
          setPan((prevPan) => clampPan(prevPan.x, prevPan.y, nextZoom));
        }
        return nextZoom;
      });
    },
    [clampPan],
  );

  const adjustZoomRef = useRef(adjustZoom);
  adjustZoomRef.current = adjustZoom;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.2 : -0.2;
      adjustZoomRef.current(step, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, []);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClickCapture={handleClickCapture}
      className={`relative overflow-hidden bg-[#060b08] border border-[#7fe3a0]/25 touch-none select-none ${
        isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <div
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className={isDragging ? '' : 'transition-transform duration-100 ease-out'}
      >
        {children}
      </div>

      {/* Map Cursor Pan & Zoom Controls */}
      <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1 bg-[#070d0a]/90 border border-[#7fe3a0]/30 p-0.5">
        <button
          type="button"
          onClick={() => adjustZoom(0.25)}
          aria-label="Zoom in"
          className="p-1.5 text-[#bbf7d0] hover:bg-[#163322] cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(-0.25)}
          aria-label="Zoom out"
          className="p-1.5 text-[#bbf7d0] hover:bg-[#163322] cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 text-[11px] tabular-nums text-[#7fe3a0]/85">
          {Math.round(zoom * 100)}%
        </span>
        {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
          <button
            type="button"
            onClick={resetView}
            aria-label="Reset map view"
            className="p-1.5 text-[#e6c670] hover:bg-[#163322] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="pointer-events-none absolute bottom-2 right-2.5 px-2 py-0.5 bg-[#070d0a]/80 border border-white/10 text-[10px] text-[#b7cfc0]/75 tracking-wide">
        {t.mapDragHint}
      </div>
    </div>
  );
}

interface FloorplanSvgProps {
  state: FloorplanState;
  onSelectCam?: (idx: number) => void;
  showEntities?: boolean;
  variant?: 'fnaf-cctv' | 'legend';
}

// World coords X: [-46..46], Z: [-29..4] -> SVG viewBox 0..460 x 0..200
const toSvgX = (wx: number) => ((wx + 46) / 92) * 440 + 10;
const toSvgY = (wz: number) => ((wz + 29) / 34) * 180 + 10;

const CAM_CODES = ['1A', '1B', '2A', '4A', '3', '5'];

export function FloorplanSvg({
  state,
  onSelectCam,
  showEntities = false,
  variant = 'legend',
}: FloorplanSvgProps) {
  const { t } = useI18n();
  const isFnaf = variant === 'fnaf-cctv';

  const rooms = [
    { x: -45, z: -28, w: 14, h: 16, label: t.camNapRoom },
    { x: -31, z: -28, w: 16, h: 16, label: t.camPartsService },
    { x: -15, z: -28, w: 30, h: 16, label: t.camDining },
    { x: 15, z: -28, w: 16, h: 16, label: t.roomPlayArea },
    { x: 31, z: -28, w: 14, h: 16, label: t.camKitchen },
    { x: -9, z: -12, w: 2, h: 13, label: isFnaf ? '' : t.camWestHall },
    { x: 7, z: -12, w: 2, h: 13, label: isFnaf ? '' : t.camEastHall },
    { x: -3, z: -3, w: 6, h: 6, label: isFnaf ? '' : t.camOffice },
  ];

  // Camera schematic button positions tailored nicely onto rooms
  const camBtnPos: [number, number][] = [
    [toSvgX(0), toSvgY(-25.8)],
    [toSvgX(4), toSvgY(-17.5)],
    [toSvgX(-8), toSvgY(-4.5)],
    [toSvgX(8), toSvgY(-4.5)],
    [toSvgX(-38), toSvgY(-18.5)],
    [toSvgX(-23), toSvgY(-18.5)],
  ];

  const px = toSvgX(Math.max(-45, Math.min(45, state.playerX)));
  const py = toSvgY(Math.max(-28, Math.min(3.5, state.playerZ)));

  const strokeCol = isFnaf ? '#ffffff' : 'rgba(125, 225, 160, 0.55)';
  const fillCol = isFnaf ? 'rgba(0, 0, 0, 0.45)' : 'rgba(16, 28, 22, 0.72)';

  return (
    <svg viewBox="0 0 460 200" className="w-full h-auto select-none">
      {/* Room outlines */}
      {rooms.map((r, i) => {
        const rx = toSvgX(r.x);
        const ry = toSvgY(r.z);
        const rw = toSvgX(r.x + r.w) - rx;
        const rh = toSvgY(r.z + r.h) - ry;
        return (
          <g key={i}>
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              fill={fillCol}
              stroke={strokeCol}
              strokeWidth={isFnaf ? 1.8 : 1.2}
            />
            {!isFnaf && r.label && (
              <text
                x={rx + rw / 2}
                y={ry + rh / 2 + 3}
                textAnchor="middle"
                fill="rgba(195, 240, 210, 0.68)"
                fontSize={6.4}
                fontFamily="monospace"
              >
                {r.label}
              </text>
            )}
          </g>
        );
      })}

      {/* Show Stage inset */}
      <rect
        x={toSvgX(-5.2)}
        y={toSvgY(-27.8)}
        width={toSvgX(5.2) - toSvgX(-5.2)}
        height={toSvgY(-24.2) - toSvgY(-27.8)}
        fill={isFnaf ? 'rgba(255,255,255,0.08)' : 'rgba(180, 42, 42, 0.25)'}
        stroke={isFnaf ? '#ffffff' : 'rgba(255, 120, 100, 0.5)'}
        strokeWidth={isFnaf ? 1.4 : 1}
      />

      {/* Side hall connectors */}
      <rect
        x={toSvgX(-7)}
        y={toSvgY(-1)}
        width={toSvgX(-3) - toSvgX(-7)}
        height={toSvgY(1) - toSvgY(-1)}
        fill={fillCol}
        stroke={strokeCol}
        strokeWidth={isFnaf ? 1.6 : 1.2}
      />
      <rect
        x={toSvgX(3)}
        y={toSvgY(-1)}
        width={toSvgX(7) - toSvgX(3)}
        height={toSvgY(1) - toSvgY(-1)}
        fill={fillCol}
        stroke={strokeCol}
        strokeWidth={isFnaf ? 1.6 : 1.2}
      />

      {/* Door indicators */}
      <line
        x1={toSvgX(-3)}
        y1={toSvgY(-1)}
        x2={toSvgX(-3)}
        y2={toSvgY(1)}
        stroke={state.doorL ? '#22ee55' : '#ff3d33'}
        strokeWidth={3.5}
      />
      <line
        x1={toSvgX(3)}
        y1={toSvgY(-1)}
        x2={toSvgX(3)}
        y2={toSvgY(1)}
        stroke={state.doorR ? '#22ee55' : '#ff3d33'}
        strokeWidth={3.5}
      />

      {/* Entities on full legend modal */}
      {showEntities &&
        state.entities.map((e) => {
          const ex = toSvgX(Math.max(-45, Math.min(45, e.x)));
          const ey = toSvgY(Math.max(-28, Math.min(3.5, e.z)));
          return (
            <g key={e.id}>
              <circle
                cx={ex}
                cy={ey}
                r={3.5}
                fill={e.offline ? '#555' : e.alerted ? '#ff3d33' : '#f5b840'}
              />
              <text
                x={ex}
                y={ey - 5}
                textAnchor="middle"
                fill="#fde68a"
                fontSize={5.5}
                fontFamily="monospace"
              >
                {e.kind.toUpperCase()}
              </text>
            </g>
          );
        })}

      {/* YOU marker in Security Office (classic FNaF white square + YOU) */}
      {isFnaf ? (
        <g>
          <text
            x={toSvgX(0)}
            y={toSvgY(0.1)}
            textAnchor="middle"
            fill="#ffffff"
            fontSize={8.5}
            fontWeight="bold"
            fontFamily="monospace"
          >
            {t.youMarker}
          </text>
          <rect
            x={toSvgX(0) - 4}
            y={toSvgY(1.3)}
            width={8}
            height={7}
            fill="#ffffff"
          />
        </g>
      ) : (
        state.playerZ < 30 && (
          <g>
            <circle cx={px} cy={py} r={3.6} fill="#60a5fa" />
            <text
              x={px}
              y={py + 10}
              textAnchor="middle"
              fill="#93c5fd"
              fontSize={5.5}
              fontFamily="monospace"
            >
              {t.youMarker}
            </text>
          </g>
        )
      )}

      {/* Classic Double-Bordered CAM Boxes */}
      {state.cams.map((c) => {
        const [bx, by] = camBtnPos[c.idx] || [toSvgX(c.x), toSvgY(c.z)];
        const active = state.camOpen && state.camIdx === c.idx;
        const code = CAM_CODES[c.idx] || String(c.idx + 1);
        const bw = isFnaf ? 34 : 26;
        const bh = isFnaf ? 22 : 16;

        return (
          <g
            key={c.idx}
            onClick={(ev) => {
              ev.stopPropagation();
              onSelectCam?.(c.idx);
            }}
            className={onSelectCam ? 'cursor-pointer' : undefined}
          >
            <rect
              x={bx - bw / 2}
              y={by - bh / 2}
              width={bw}
              height={bh}
              fill={active ? '#65a31c' : isFnaf ? '#2d3138' : '#0f1f17'}
              stroke="#ffffff"
              strokeWidth={active ? 2.2 : 1.5}
            />
            {isFnaf ? (
              <>
                <text
                  x={bx}
                  y={by - 1}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={7.8}
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  CAM
                </text>
                <text
                  x={bx}
                  y={by + 7.5}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize={8.2}
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {code}
                </text>
              </>
            ) : (
              <text
                x={bx}
                y={by + 3}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={7.5}
                fontWeight="bold"
                fontFamily="monospace"
              >
                {code}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export type CityLandmarkId =
  | 'kindergarten'
  | 'shop'
  | 'home'
  | 'hospital'
  | 'warehouse'
  | 'laundromat'
  | 'highway';

interface CityLandmark {
  id: CityLandmarkId;
  code: string;
  name: string;
  district: string;
  coords: string;
  x: number;
  y: number;
  kind: 'playable' | 'story';
  color: string;
  status: string;
  detail: string;
}

function getCityLandmarks(
  t: TranslationBundle,
  phase: GamePhase,
  night?: number,
  power?: number,
  money?: number,
): CityLandmark[] {
  return [
    {
      id: 'kindergarten',
      code: '01',
      name: t.signKindergarten,
      district: t.lmKindergartenDistrict,
      coords: '42°18′N · 71°04′W',
      x: 295,
      y: 162,
      kind: 'playable',
      color: '#ef4444',
      status:
        phase === 'night'
          ? formatText(t.lmKindergartenStatusNight, { n: night ?? 1, pw: power ?? 100 })
          : phase === 'day'
            ? t.lmKindergartenStatusDay
            : t.lmKindergartenStatusIdle,
      detail: t.lmKindergartenDetail,
    },
    {
      id: 'shop',
      code: '02',
      name: t.signCornerShop,
      district: t.lmShopDistrict,
      coords: '42°18′N · 71°03′W',
      x: 410,
      y: 176,
      kind: 'playable',
      color: '#e6c670',
      status:
        phase === 'outside'
          ? formatText(t.lmShopStatusOpen, { m: money ?? 0 })
          : t.lmShopStatusIdle,
      detail: t.lmShopDetail,
    },
    {
      id: 'home',
      code: '03',
      name: t.lmHomeName,
      district: t.lmHomeDistrict,
      coords: '42°19′N · 71°01′W',
      x: 532,
      y: 108,
      kind: 'playable',
      color: '#60a5fa',
      status: phase === 'home' ? t.lmHomeStatusHome : t.lmHomeStatusIdle,
      detail: t.lmHomeDetail,
    },
    {
      id: 'hospital',
      code: '04',
      name: t.lmHospitalName,
      district: t.lmHospitalDistrict,
      coords: '42°20′N · 71°04′W',
      x: 332,
      y: 54,
      kind: 'story',
      color: '#7fe3a0',
      status: t.lmHospitalStatus,
      detail: t.lmHospitalDetail,
    },
    {
      id: 'laundromat',
      code: '05',
      name: t.lmLaundromatName,
      district: t.lmLaundromatDistrict,
      coords: '42°19′N · 71°06′W',
      x: 168,
      y: 126,
      kind: 'story',
      color: '#c084fc',
      status: t.lmLaundromatStatus,
      detail: t.lmLaundromatDetail,
    },
    {
      id: 'warehouse',
      code: '06',
      name: t.lmWarehouseName,
      district: t.lmWarehouseDistrict,
      coords: '42°16′N · 71°06′W',
      x: 186,
      y: 288,
      kind: 'story',
      color: '#94a3b8',
      status: t.lmWarehouseStatus,
      detail: t.lmWarehouseDetail,
    },
    {
      id: 'highway',
      code: '07',
      name: t.lmHighwayName,
      district: t.lmHighwayDistrict,
      coords: '42°17′N · 71°09′W',
      x: 64,
      y: 230,
      kind: 'story',
      color: '#fb923c',
      status: t.lmHighwayStatus,
      detail: t.lmHighwayDetail,
    },
  ];
}

interface CityMapSvgProps {
  phase: GamePhase;
  playerZ: number;
  night?: number;
  power?: number;
  money?: number;
  selectedId: CityLandmarkId;
  onSelectLandmark: (id: CityLandmarkId) => void;
}

export function CityMapSvg({
  phase,
  playerZ,
  night,
  power,
  money,
  selectedId,
  onSelectLandmark,
}: CityMapSvgProps) {
  const { t } = useI18n();
  const landmarks = getCityLandmarks(t, phase, night, power, money);

  // Determine where Lucas currently stands in Oakridge
  let activeLocationId: CityLandmarkId = 'kindergarten';
  if (phase === 'outside' || playerZ > 95) {
    activeLocationId = 'shop';
  } else if (phase === 'home' || (playerZ > 40 && playerZ <= 95)) {
    activeLocationId = 'home';
  } else if (phase === 'night' || phase === 'day') {
    activeLocationId = 'kindergarten';
  }
  const activeLoc = landmarks.find((l) => l.id === activeLocationId);

  return (
    <svg viewBox="0 0 640 360" className="w-full h-auto select-none bg-[#070d0a]">
      <defs>
        <pattern id="cityGrid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path
            d="M 32 0 L 0 0 0 32"
            fill="none"
            stroke="rgba(127, 227, 160, 0.07)"
            strokeWidth="0.7"
          />
        </pattern>
      </defs>

      {/* Base municipal topo grid */}
      <rect x="0" y="0" width="640" height="360" fill="url(#cityGrid)" />

      {/* Urban parks & greenbelts */}
      <path
        d="M 218 68 L 285 68 L 285 118 L 218 118 Z"
        fill="#0d1f15"
        stroke="rgba(127, 227, 160, 0.16)"
        strokeWidth="1"
      />
      <path
        d="M 442 66 L 502 66 L 502 124 L 442 124 Z"
        fill="#0d1f15"
        stroke="rgba(127, 227, 160, 0.16)"
        strokeWidth="1"
      />
      <text x="251" y="96" textAnchor="middle" fill="rgba(127, 227, 160, 0.34)" fontSize="7" fontFamily="monospace">
        {t.cityParkLabel}
      </text>

      {/* Mill Canal / River curving through south city */}
      <path
        d="M 0 278 C 110 264, 195 232, 315 246 C 435 260, 520 226, 640 210 L 640 232 C 520 248, 435 282, 315 268 C 195 254, 110 286, 0 300 Z"
        fill="#0a202b"
        stroke="#1b4d63"
        strokeWidth="1.2"
      />
      <text x="485" y="246" fill="rgba(125, 211, 252, 0.45)" fontSize="7" fontFamily="monospace" transform="rotate(-10 485 246)">
        {t.cityCanalLabel}
      </text>

      {/* City Block Footprints (non-interactive architectural context) */}
      {[
        [105, 48, 46, 32],
        [165, 48, 38, 32],
        [365, 44, 54, 34],
        [520, 46, 68, 32],
        [102, 165, 44, 42],
        [208, 152, 52, 46],
        [365, 134, 48, 30],
        [458, 142, 62, 48],
        [534, 142, 66, 48],
        [262, 290, 74, 42],
        [368, 286, 86, 44],
      ].map(([bx, by, bw, bh], i) => (
        <rect
          key={i}
          x={bx}
          y={by}
          width={bw}
          height={bh}
          fill="rgba(18, 32, 25, 0.72)"
          stroke="rgba(127, 227, 160, 0.14)"
          strokeWidth="0.9"
        />
      ))}

      {/* Road Network */}
      <path d="M 52 0 L 72 360" stroke="#1d2d25" strokeWidth="14" fill="none" />
      <path d="M 52 0 L 72 360" stroke="rgba(230, 198, 112, 0.35)" strokeWidth="1" strokeDasharray="6 6" fill="none" />
      <path d="M 0 60 L 640 60" stroke="#192820" strokeWidth="10" fill="none" />
      <path d="M 72 126 L 640 126" stroke="#192820" strokeWidth="10" fill="none" />
      <path d="M 0 182 L 640 182" stroke="#22362c" strokeWidth="14" fill="none" />
      <path d="M 0 182 L 640 182" stroke="rgba(255, 255, 255, 0.2)" strokeWidth="1" strokeDasharray="8 6" fill="none" />
      <path d="M 72 318 L 640 318" stroke="#192820" strokeWidth="10" fill="none" />
      <path d="M 192 0 L 192 360" stroke="#192820" strokeWidth="10" fill="none" />
      <path d="M 332 0 L 332 360" stroke="#1e3127" strokeWidth="12" fill="none" />
      <path d="M 440 60 L 440 318" stroke="#192820" strokeWidth="9" fill="none" />
      <path d="M 526 60 L 526 225" stroke="#192820" strokeWidth="9" fill="none" />

      {/* Bridges across Mill Canal */}
      <rect x="184" y="237" width="16" height="22" fill="#273c32" stroke="rgba(230, 198, 112, 0.4)" strokeWidth="1" />
      <rect x="324" y="244" width="16" height="26" fill="#273c32" stroke="rgba(230, 198, 112, 0.4)" strokeWidth="1" />
      <rect x="433" y="241" width="14" height="24" fill="#273c32" stroke="rgba(230, 198, 112, 0.4)" strokeWidth="1" />

      {/* Road Name Labels */}
      <text x="128" y="177" fill="rgba(230, 198, 112, 0.6)" fontSize="7.5" fontFamily="monospace">
        {t.cityMainStLabel}
      </text>
      <text x="275" y="122" fill="rgba(195, 240, 210, 0.45)" fontSize="7" fontFamily="monospace">
        {t.cityMapleStLabel}
      </text>
      <text x="466" y="122" fill="rgba(195, 240, 210, 0.45)" fontSize="7" fontFamily="monospace">
        {t.cityElmStLabel}
      </text>
      <text x="470" y="55" fill="rgba(195, 240, 210, 0.45)" fontSize="7" fontFamily="monospace">
        {t.cityNorthAveLabel}
      </text>
      <text x="260" y="313" fill="rgba(195, 240, 210, 0.45)" fontSize="7" fontFamily="monospace">
        {t.cityIndustrialRdLabel}
      </text>
      <text x="44" y="112" fill="rgba(251, 146, 60, 0.7)" fontSize="7.5" fontFamily="monospace" transform="rotate(-87 44 112)">
        {t.cityHwy9Label}
      </text>

      {/* Connected Gameplay Route Path */}
      <path
        d="M 295 162 L 295 182 L 410 182 L 410 176 M 410 182 L 526 182 L 526 126 L 532 108"
        fill="none"
        stroke="rgba(230, 198, 112, 0.5)"
        strokeWidth="1.8"
        strokeDasharray="4 3"
      />

      {/* Kindergarten Facility Mini Footprint */}
      <rect
        x="265"
        y="147"
        width="60"
        height="28"
        fill="rgba(239, 68, 68, 0.16)"
        stroke="#ef4444"
        strokeWidth="1.4"
      />

      {/* Live Lucas Location Ping */}
      {activeLoc && (
        <g pointerEvents="none">
          <circle
            cx={activeLoc.x}
            cy={activeLoc.y}
            r="16"
            fill="none"
            stroke="#60a5fa"
            strokeWidth="1.4"
            strokeDasharray="3 2"
          />
          <circle
            cx={activeLoc.x}
            cy={activeLoc.y}
            r="22"
            fill="rgba(96, 165, 250, 0.1)"
            stroke="rgba(96, 165, 250, 0.35)"
            strokeWidth="0.9"
          />
        </g>
      )}

      {/* Interactive Landmarks */}
      {landmarks.map((lm) => {
        const isSelected = selectedId === lm.id;
        const isPlayerHere = activeLocationId === lm.id && phase !== 'menu';
        const labelRight = lm.x < 460;
        return (
          <g
            key={lm.id}
            onClick={() => onSelectLandmark(lm.id)}
            className="cursor-pointer"
          >
            {isSelected && (
              <rect
                x={lm.x - 13}
                y={lm.y - 13}
                width="26"
                height="26"
                fill="rgba(255,255,255,0.06)"
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            )}

            <circle
              cx={lm.x}
              cy={lm.y}
              r={lm.kind === 'playable' ? 7.5 : 6}
              fill="#0a120d"
              stroke={lm.color}
              strokeWidth={isSelected ? 2.6 : 1.8}
            />
            <text
              x={lm.x}
              y={lm.y + 2.8}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="7"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {lm.code}
            </text>

            <text
              x={labelRight ? lm.x + 12 : lm.x - 12}
              y={lm.y + 3}
              textAnchor={labelRight ? 'start' : 'end'}
              fill={isSelected ? '#ffffff' : 'rgba(242, 238, 228, 0.86)'}
              fontSize={lm.kind === 'playable' ? '9' : '8'}
              fontWeight={isSelected || lm.kind === 'playable' ? 'bold' : 'normal'}
              fontFamily="monospace"
            >
              {lm.name}
            </text>

            {isPlayerHere && (
              <text
                x={lm.x}
                y={lm.y - 17}
                textAnchor="middle"
                fill="#93c5fd"
                fontSize="7.5"
                fontWeight="bold"
                fontFamily="monospace"
              >
                ▼ {t.cityPlayerHere}
              </text>
            )}
          </g>
        );
      })}

      {/* Compass Rose (Top-Right) */}
      <g transform="translate(602, 34)">
        <circle cx="0" cy="0" r="15" fill="rgba(10, 15, 12, 0.8)" stroke="rgba(127, 227, 160, 0.35)" strokeWidth="1" />
        <path d="M 0 -11 L 3 0 L 0 11 L -3 0 Z" fill="#e6c670" />
        <text x="0" y="-17" textAnchor="middle" fill="#e6c670" fontSize="8" fontWeight="bold" fontFamily="monospace">
          N
        </text>
      </g>
    </svg>
  );
}

interface FloorplanModalProps {
  state: FloorplanState;
  phase: GamePhase;
  night?: number;
  power?: number;
  money?: number;
  initialTab?: 'city' | 'floorplan';
  canSwitchCam: boolean;
  onSelectCam: (idx: number) => void;
  onClose: () => void;
}

export function FloorplanModal({
  state,
  phase,
  night,
  power,
  money,
  initialTab,
  canSwitchCam,
  onSelectCam,
  onClose,
}: FloorplanModalProps) {
  const { t } = useI18n();
  const resolvedDefaultTab = initialTab ?? (phase === 'night' ? 'floorplan' : 'city');
  const [tab, setTab] = useState<'city' | 'floorplan'>(resolvedDefaultTab);

  const defaultLandmark: CityLandmarkId =
    phase === 'outside' ? 'shop' : phase === 'home' ? 'home' : 'kindergarten';
  const [selectedId, setSelectedId] = useState<CityLandmarkId>(defaultLandmark);

  useEffect(() => {
    setTab(resolvedDefaultTab);
  }, [resolvedDefaultTab]);

  const landmarks = getCityLandmarks(t, phase, night, power, money);
  const selectedLandmark = landmarks.find((l) => l.id === selectedId) || landmarks[0];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/88 p-3 sm:p-5 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#0a0f0c] border border-[#7fe3a0]/40 p-4 sm:p-6 shadow-2xl cursor-default font-mono text-[#f2eee4]"
      >
        {/* Header with Segmented City Map / Floorplan Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#7fe3a0]/25 pb-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="text-xs sm:text-sm tracking-[0.16em] uppercase text-[#7fe3a0] font-bold">
              {tab === 'city' ? t.cityMapTitle : t.mapLegendTitle}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#060a08] border border-[#7fe3a0]/30 p-0.5">
              <button
                type="button"
                onClick={() => setTab('city')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'city'
                    ? 'bg-[#193b28] text-[#bbf7d0] font-bold'
                    : 'text-[#7fe3a0]/70 hover:text-[#bbf7d0]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{t.cityMapTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('floorplan')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === 'floorplan'
                    ? 'bg-[#193b28] text-[#bbf7d0] font-bold'
                    : 'text-[#7fe3a0]/70 hover:text-[#bbf7d0]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>{t.floorplanTab}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 bg-[#14231a] hover:bg-[#1f3628] text-[#bbf7d0] text-xs border border-[#7fe3a0]/30 whitespace-nowrap shrink-0 cursor-pointer"
            >
              ESC
            </button>
          </div>
        </div>

        {tab === 'city' ? (
          <div className="space-y-4">
            <InteractiveMapViewport resetTrigger={tab}>
              <CityMapSvg
                phase={phase}
                playerZ={state.playerZ}
                night={night}
                power={power}
                money={money}
                selectedId={selectedId}
                onSelectLandmark={setSelectedId}
              />
            </InteractiveMapViewport>

            {/* Quick Landmark Selector Row */}
            <div className="flex flex-wrap items-center gap-1.5">
              {landmarks.map((lm) => {
                const active = lm.id === selectedId;
                return (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => setSelectedId(lm.id)}
                    className={`px-2.5 py-1 text-[11px] border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#14291d] border-[#e6c670] text-white'
                        : 'bg-[#0c1410] border-[#7fe3a0]/20 text-[#b7cfc0] hover:bg-[#122019]'
                    }`}
                  >
                    <span className="tabular-nums text-[#e6c670] mr-1.5">{lm.code}</span>
                    <span>{lm.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Selected Landmark Info Panel */}
            <div className="border-t border-[#7fe3a0]/20 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-sm text-white">{selectedLandmark.name}</span>
                  <span className="text-[#7fe3a0]/50">·</span>
                  <span className="text-[#7fe3a0]/85">{selectedLandmark.district}</span>
                  <span className="text-[#7fe3a0]/50">·</span>
                  <span className="tabular-nums text-white/55">{selectedLandmark.coords}</span>
                </div>
                <div className="text-xs text-[#e6c670]">
                  {t.cityStatusLabel}: {selectedLandmark.status}
                </div>
                <p className="text-xs text-[#d0dbd3]/80 leading-relaxed max-w-2xl">
                  {selectedLandmark.detail}
                </p>
              </div>

              {selectedLandmark.id === 'kindergarten' && (
                <button
                  type="button"
                  onClick={() => setTab('floorplan')}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-[#163322] hover:bg-[#1e462f] border border-[#7fe3a0]/45 text-xs text-[#bbf7d0] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>{t.floorplanTab}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7fe3a0]/65 border-t border-white/10 pt-2.5">
              <span>{t.citySelectHint}</span>
              <span className="uppercase tracking-wider text-white/50">{t.mapLegendClose}</span>
            </div>
          </div>
        ) : (
          <div>
            <InteractiveMapViewport resetTrigger={tab}>
              <FloorplanSvg
                state={state}
                onSelectCam={canSwitchCam ? (idx) => { onSelectCam(idx); onClose(); } : undefined}
                showEntities={!canSwitchCam}
                variant="legend"
              />
            </InteractiveMapViewport>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7fe3a0]/75">
              <span>
                {t.animPip} (P) · {t.animTutor} (T) · {t.animGideon} (G) · {t.animBeatrice} (B) · {t.animRuinedPip} (R) · {t.animClancy} (C) · {t.animOona} (O)
              </span>
              <span className="uppercase tracking-wider text-white/50">{t.mapLegendClose}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
