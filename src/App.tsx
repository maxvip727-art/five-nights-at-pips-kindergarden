import { useCallback, useEffect, useRef, useState } from 'react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import {
  PipsGameEngine,
  type FloorplanState,
  type HudSnapshot,
  type QualityPreset,
  type WeaponId,
} from './game/engine';
import { IntroCRT } from './components/IntroCRT';
import { TitleMenu } from './components/TitleMenu';
import { StorySequence } from './components/StorySequence';
import { CinematicOverlay } from './components/CinematicOverlay';
import { TimeCard } from './components/TimeCard';
import { FloorplanModal } from './components/FloorplanMap';
import { EndScreen, PauseModal, SettingsModal } from './components/Overlays';
import { GameHUD } from './components/GameHUD';

function GameShell() {
  const { t } = useI18n();
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PipsGameEngine | null>(null);

  const [showIntro, setShowIntro] = useState(true);
  const [showStory, setShowStory] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [mapTab, setMapTab] = useState<'city' | 'floorplan'>('city');

  const [timeCardState, setTimeCardState] = useState<{
    night: number;
    onReady: () => void;
  } | null>(null);

  const [volume, setVolume] = useState(1);
  const [sensitivity, setSensitivity] = useState(1);
  const [quality, setQuality] = useState<QualityPreset>('balanced');
  const [savedNight, setSavedNight] = useState(() => {
    const n = Number(localStorage.getItem('pips_night') || 1);
    return Number.isFinite(n) && n >= 1 && n <= 7 ? n : 1;
  });

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [floorplan, setFloorplan] = useState<FloorplanState | null>(null);

  const initialBundleRef = useRef(t);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    let engine: PipsGameEngine | null = null;
    engine = new PipsGameEngine(host, initialBundleRef.current, {
      onHudUpdate: (snap) => {
        setHud(snap);
        if (engine) {
          setFloorplan(engine.getFloorplanState());
          setSavedNight(engine.getSavedNight());
        }
      },
      onShowTimeCard: (night, onReady) => {
        setTimeCardState({ night, onReady });
      },
    });
    engineRef.current = engine;
    setFloorplan(engine.getFloorplanState());
    setSavedNight(engine.getSavedNight());

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Propagate live language switches directly to 3D signs & game engine
  useEffect(() => {
    engineRef.current?.setLanguageBundle(t);
  }, [t]);

  // Global [M] and [Escape] shortcut handling across menus, modals, and gameplay
  const phase = hud?.phase || 'menu';
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (showIntro || showStory || timeCardState) return;
      if (e.code === 'KeyM') {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        setShowMap((prev) => {
          const next = !prev;
          if (next) setMapTab(phase === 'night' ? 'floorplan' : 'city');
          return next;
        });
      } else if (e.code === 'Escape') {
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (showMap) {
          setShowMap(false);
          return;
        }
        if (phase === 'menu' && showHelp) {
          setShowHelp(false);
          return;
        }
        if (phase === 'cine') {
          engineRef.current?.skipCine();
          return;
        }
        if (phase === 'night' || phase === 'day' || phase === 'outside' || phase === 'home') {
          engineRef.current?.togglePause();
          return;
        }
        if (phase === 'caught' || phase === 'win') {
          engineRef.current?.returnToMenu();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showIntro, showStory, timeCardState, showMap, showSettings, showHelp, phase]);

  const handleCompleteIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleNewGame = useCallback(() => {
    setShowHelp(false);
    setShowMap(false);
    setShowSettings(false);
    setShowStory(true);
  }, []);

  const handleStoryDone = useCallback(() => {
    setShowStory(false);
    engineRef.current?.startNewGame();
  }, []);

  const handleContinue = useCallback(() => {
    setShowHelp(false);
    setShowMap(false);
    setShowSettings(false);
    engineRef.current?.continueGame();
  }, []);

  const handleTimeCardDone = useCallback(() => {
    setTimeCardState((curr) => {
      if (curr) curr.onReady();
      return null;
    });
  }, []);

  const handleVolumeChange = useCallback((v: number) => {
    setVolume(v);
    engineRef.current?.setVolume(v);
  }, []);

  const handleSensitivityChange = useCallback((s: number) => {
    setSensitivity(s);
    engineRef.current?.setSensitivity(s);
  }, []);

  const handleQualityChange = useCallback((q: QualityPreset) => {
    setQuality(q);
    engineRef.current?.setQuality(q);
  }, []);

  const inActiveGameplay =
    !showIntro &&
    !showStory &&
    !timeCardState &&
    (phase === 'night' || phase === 'day' || phase === 'outside' || phase === 'home');

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#030306]">
      {/* Persistent Three.js Canvas Mount */}
      <div ref={canvasHostRef} className="fixed inset-0" />

      {/* Subtle scanline texture over scene */}
      <div className="scanline-overlay" />

      {/* CRT Intro */}
      {showIntro && <IntroCRT onComplete={handleCompleteIntro} />}

      {/* 10-Scene Pre-NAPK Story Sequence */}
      {!showIntro && showStory && <StorySequence onComplete={handleStoryDone} />}

      {/* Title Menu */}
      {!showIntro && !showStory && !timeCardState && phase === 'menu' && (
        <TitleMenu
          savedNight={savedNight}
          showHelp={showHelp}
          modalOpen={showMap || showSettings}
          onToggleHelp={() => setShowHelp((v) => !v)}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onOpenCityMap={() => {
            setMapTab('city');
            setShowMap(true);
          }}
          onOpenMap={() => {
            setMapTab('floorplan');
            setShowMap(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {/* Facility Cinematic */}
      {!showIntro && !showStory && !timeCardState && phase === 'cine' && hud?.cine && (
        <CinematicOverlay cine={hud.cine} onSkip={() => engineRef.current?.skipCine()} />
      )}

      {/* Night Shift Time Card */}
      {timeCardState && (
        <TimeCard night={timeCardState.night} onReady={handleTimeCardDone} />
      )}

      {/* Active Gameplay HUD */}
      {inActiveGameplay && hud && floorplan && (
        <GameHUD
          hud={hud}
          floorplan={floorplan}
          onToggleDoor={(s) => engineRef.current?.toggleDoor(s)}
          onToggleLight={(s) => engineRef.current?.toggleHallLight(s)}
          onToggleCams={() => engineRef.current?.toggleCameras()}
          onSelectCam={(idx) => engineRef.current?.selectCamera(idx)}
          onSelectWeapon={(w: WeaponId) => engineRef.current?.selectWeapon(w)}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onReload={() => engineRef.current?.reload()}
          onFireOrInteract={() => engineRef.current?.fireWeaponOrInteract()}
          onInteract={() => engineRef.current?.interact()}
          onStartNextNight={() => engineRef.current?.startNextNightNow()}
          onToggleOutside={() => engineRef.current?.toggleOutside()}
          onBuy={(slot) => engineRef.current?.buyItem(slot)}
          onOpenCityMap={() => {
            setMapTab('city');
            setShowMap(true);
          }}
          onOpenMap={() => {
            setMapTab(phase === 'night' ? 'floorplan' : 'city');
            setShowMap(true);
          }}
          onPause={() => engineRef.current?.togglePause()}
          onMoveStick={(x, y, sp) => engineRef.current?.setMoveJoystick(x, y, sp)}
        />
      )}

      {/* City & Floorplan Map Modal */}
      {showMap && floorplan && (
        <FloorplanModal
          state={floorplan}
          phase={phase}
          night={hud?.night}
          power={hud?.power}
          money={hud?.money}
          initialTab={mapTab}
          canSwitchCam={phase === 'night'}
          onSelectCam={(idx) => engineRef.current?.selectCamera(idx)}
          onClose={() => setShowMap(false)}
        />
      )}

      {/* ESC Game Pause Menu */}
      {inActiveGameplay && hud?.paused && !showSettings && !showMap && (
        <PauseModal
          night={hud.night}
          timeStr={hud.timeStr}
          power={hud.power}
          modalOpen={showSettings || showMap}
          onResume={() => engineRef.current?.togglePause()}
          onOpenCityMap={() => {
            setMapTab('city');
            setShowMap(true);
          }}
          onOpenMap={() => {
            setMapTab('floorplan');
            setShowMap(true);
          }}
          onOpenSettings={() => setShowSettings(true)}
          onLeaveMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          volume={volume}
          sensitivity={sensitivity}
          quality={quality}
          onVolumeChange={handleVolumeChange}
          onSensitivityChange={handleSensitivityChange}
          onQualityChange={handleQualityChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Death / Victory Screens */}
      {!showIntro && (phase === 'caught' || phase === 'win') && hud && (
        <EndScreen
          kind={phase}
          caughtBy={hud.caughtBy}
          caughtAt={hud.caughtAt}
          onRetry={() => engineRef.current?.retryNight()}
          onMenu={() => engineRef.current?.returnToMenu()}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <GameShell />
    </I18nProvider>
  );
}
