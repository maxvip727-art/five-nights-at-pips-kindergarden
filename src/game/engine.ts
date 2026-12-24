import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { sound } from './audio';
import {
  animateAnimatronic,
  createAnimatronic,
  updateTutorChalkboard,
  type Animatronic,
  type AnimatronicKind,
} from './animatronics';
import { buildKindergartenWorld, HOME_Z, OUTSIDE_Z, type WorldRefs } from './map';
import { formatText, type TranslationBundle } from '../i18n/translations';

export type GamePhase =
  | 'menu'
  | 'cine'
  | 'night'
  | 'day'
  | 'outside'
  | 'home'
  | 'caught'
  | 'win';

export type QualityPreset = 'low' | 'balanced' | 'high';
export type WeaponId = 'none' | 'pistol' | 'shotgun';

export interface CineData {
  tag: string;
  text: string;
  fade: number; // 0..1 blackness
  shotIdx: number;
  totalShots: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  paused: boolean;
  night: number;
  timeStr: string;
  power: number;
  usage: number;
  ammo: number;
  reserve: number;
  shotgunAmmo: number;
  shotgunReserve: number;
  activeWeapon: WeaponId;
  reloading: boolean;
  gunEquipped: boolean;
  flashlightOn: boolean;
  doorL: boolean;
  doorR: boolean;
  doorLvlL: number;
  doorLvlR: number;
  lightL: boolean;
  lightR: boolean;
  camOpen: boolean;
  camIdx: number;
  camName: string;
  camStaticBurst: number;
  powerOut: boolean;
  scrap: number;
  money: number;
  trashDone: number;
  trashTotal: number;
  tableDone: number;
  tableTotal: number;
  svcDone: number;
  svcTotal: number;
  nearPrompt: string | null;
  nearShop: boolean;
  postNight5Day: number;
  homeIdx: number;
  caughtBy: string;
  caughtAt: string;
  cine: CineData | null;
  hitMarker: boolean;
  toast: string | null;
  pointerLocked: boolean;
}

export interface FloorplanEntity {
  id: number;
  kind: AnimatronicKind;
  name: string;
  x: number;
  z: number;
  offline: boolean;
  alerted: boolean;
}

export interface FloorplanState {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  doorL: boolean;
  doorR: boolean;
  camOpen: boolean;
  camIdx: number;
  entities: FloorplanEntity[];
  cams: { idx: number; x: number; z: number; name: string }[];
}

const HorrorPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uVignette: { value: 0.42 },
    uScanline: { value: 0.08 },
    uRedAlert: { value: 0 },
    uCctv: { value: 0 },
    uMenuMode: { value: 0 },
    uStaticBurst: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGlitch;
    uniform float uVignette;
    uniform float uScanline;
    uniform float uRedAlert;
    uniform float uCctv;
    uniform float uMenuMode;
    uniform float uStaticBurst;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      float tear = max(uGlitch, uStaticBurst * 0.85);
      if (tear > 0.01) {
        float row = floor(uv.y * 46.0);
        float shift = (rand(vec2(row, floor(uTime * 28.0))) - 0.5) * 0.045 * tear;
        uv.x = clamp(uv.x + shift, 0.0, 1.0);
      }

      float chroma = 0.0014 + tear * 0.0075;
      float r = texture2D(tDiffuse, vec2(uv.x + chroma, uv.y)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, vec2(uv.x - chroma, uv.y)).b;
      vec3 col = vec3(r, g, b);

      // Desaturate and sharpen contrast for authentic FNaF security CCTV / title CRT look
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      if (uCctv > 0.5) {
        vec3 camCol = mix(col, vec3(luma * 0.94, luma * 1.04, luma * 0.96), 0.72);
        col = (camCol - 0.5) * 1.24 + 0.52;
      } else if (uMenuMode > 0.5) {
        vec3 menuCol = mix(col, vec3(luma * 1.04, luma * 0.98, luma * 0.88), 0.65);
        col = (menuCol - 0.5) * 1.28 + 0.46;
      }

      // Scanlines
      float scan = sin(uv.y * 540.0) * 0.5 + 0.5;
      col *= 1.0 - scan * uScanline;

      // Horizontal VHS static & snow
      float hLine = rand(vec2(floor(uv.y * 190.0), floor(uTime * 22.0)));
      float snow = rand(vec2(uv.x * 320.0, uv.y * 240.0) + fract(uTime * 19.0));
      if (uCctv > 0.5 || uMenuMode > 0.5 || uStaticBurst > 0.01) {
        float staticAmt = uMenuMode > 0.5 ? 0.2 : uCctv > 0.5 ? 0.15 : 0.0;
        staticAmt += uStaticBurst * 0.65;
        float streak = mix(snow, hLine, 0.45);
        col = mix(col, vec3(streak), clamp(staticAmt, 0.0, 0.88));
      } else {
        col += (snow - 0.5) * (0.035 + uGlitch * 0.07);
      }

      // Vignette
      vec2 dist = uv - 0.5;
      float vig = smoothstep(0.88, 0.16, length(dist));
      col *= mix(1.0 - uVignette, 1.0, vig);

      // Red panic tint
      col.r += uRedAlert * 0.25 * (1.0 - vig);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

const WAYPOINTS: [number, number][] = [
  [5, -17],
  [8, -11],
  [8, -4],
  [8, -0.2],
  [4.3, 0],
];

// Full-facility patrol waypoints for pre-1 AM roaming across all wings
const ROAM_WAYPOINTS: [number, number][] = [
  [0, -21.5],
  [-8.5, -22.5],
  [8.5, -22.5],
  [-10.5, -14.5],
  [10.5, -14.5],
  [0, -14.0],
  [21, -20.0],
  [26, -15.5],
  [36.5, -20.0],
  [39.0, -15.5],
  [-21, -20.0],
  [-26, -15.5],
  [-36.5, -20.0],
  [-39.0, -15.5],
  [-8, -8.5],
  [8, -8.5],
  [-8, -3.0],
  [8, -3.0],
];

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  life: number;
}

interface CineShot {
  time: number;
  from: [number, number, number];
  to: [number, number, number];
  lookFrom: [number, number, number];
  lookTo: [number, number, number];
  fovFrom?: number;
  fovTo?: number;
  tagKey: keyof TranslationBundle;
  textKey: keyof TranslationBundle;
}

const CINE_INTRO: CineShot[] = [
  {
    time: 4.0,
    from: [10, 1.82, -32.1],
    to: [10, 1.78, -25.1],
    lookFrom: [10, 1.62, -24.0],
    lookTo: [5.5, 1.45, -24.5],
    fovFrom: 56,
    fovTo: 48,
    tagKey: 'cineMainHall',
    textKey: 'cineIntro1',
  },
  {
    time: 3.6,
    from: [-7.6, 2.18, -14.3],
    to: [-3.6, 1.92, -14.6],
    lookFrom: [0, 1.5, -18.5],
    lookTo: [0, 1.48, -18.5],
    fovFrom: 54,
    fovTo: 44,
    tagKey: 'cineCarousel',
    textKey: 'cineIntro2',
  },
  {
    time: 3.8,
    from: [-3.9, 2.02, -21.6],
    to: [3.9, 2.02, -21.6],
    lookFrom: [-1.2, 1.85, -25.8],
    lookTo: [1.2, 1.85, -25.8],
    fovFrom: 50,
    fovTo: 42,
    tagKey: 'cineStage',
    textKey: 'cineIntro3',
  },
  {
    time: 3.6,
    from: [9.8, 1.65, -22.3],
    to: [11.8, 1.75, -23.5],
    lookFrom: [13, 1.45, -25.5],
    lookTo: [13, 1.62, -26.0],
    fovFrom: 52,
    fovTo: 45,
    tagKey: 'roomPlayArea',
    textKey: 'cineIntro4',
  },
  {
    time: 3.8,
    from: [-8.0, 1.72, -9.8],
    to: [-7.8, 1.66, -1.2],
    lookFrom: [-8.0, 1.42, -1.0],
    lookTo: [-3.2, 1.38, 0],
    fovFrom: 58,
    fovTo: 48,
    tagKey: 'camWestHall',
    textKey: 'cineIntro5',
  },
  {
    time: 3.4,
    from: [0, 1.64, 2.25],
    to: [0, 1.54, 0.3],
    lookFrom: [0, 1.35, -1.6],
    lookTo: [0, 1.35, -2.5],
    fovFrom: 54,
    fovTo: 46,
    tagKey: 'cineOffice',
    textKey: 'cineIntro6',
  },
];

const CINE_DAY: CineShot[] = [
  {
    time: 2.8,
    from: [0, 1.6, 0.4],
    to: [0, 1.9, -8.5],
    lookFrom: [0, 1.3, -18],
    lookTo: [0, 1.4, -23],
    fovFrom: 58,
    fovTo: 50,
    tagKey: 'dayShiftTitle',
    textKey: 'cineDay1',
  },
  {
    time: 3.0,
    from: [8.8, 1.8, -22.5],
    to: [10, 1.75, -26.8],
    lookFrom: [10, 1.5, -28.0],
    lookTo: [10, 1.5, -31.5],
    fovFrom: 56,
    fovTo: 48,
    tagKey: 'signEntrance',
    textKey: 'cineDay1',
  },
];

const CINE_WIN: CineShot[] = [
  {
    time: 3.4,
    from: [-6.5, 2.2, -14.8],
    to: [-2.8, 1.85, -14.5],
    lookFrom: [0, 1.4, -18.5],
    lookTo: [0, 1.4, -18.5],
    fovFrom: 54,
    fovTo: 46,
    tagKey: 'cineCarousel',
    textKey: 'cineWin1',
  },
  {
    time: 3.6,
    from: [-2.5, 1.8, -19.5],
    to: [2.5, 1.8, -19.5],
    lookFrom: [-0.5, 1.6, -24.2],
    lookTo: [0.5, 1.6, -24.2],
    fovFrom: 50,
    fovTo: 42,
    tagKey: 'cineStage',
    textKey: 'cineWin2',
  },
  {
    time: 3.6,
    from: [0, 1.65, 1.6],
    to: [0, 1.75, -1.2],
    lookFrom: [0, 1.6, -15],
    lookTo: [0, 1.6, -24],
    fovFrom: 58,
    fovTo: 48,
    tagKey: 'cineOffice',
    textKey: 'cineWin3',
  },
];

export class PipsGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private gunScene: THREE.Scene;
  private gunCamera: THREE.PerspectiveCamera;
  private gunGroup: THREE.Group;
  private gunSlide: THREE.Mesh;
  private gunFlashLight: THREE.PointLight;
  private shotgunGroup: THREE.Group;
  private shotgunPump: THREE.Mesh;
  private shotgunFlashLight: THREE.PointLight;
  private flashLight: THREE.SpotLight;
  private playerEyeLight: THREE.PointLight;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private postPass: ShaderPass | null = null;

  private world: WorldRefs;
  private anims: Animatronic[] = [];
  private etUniform = { value: 0 };
  private sparks: SparkParticle[] = [];
  private smokes: SmokeParticle[] = [];
  private sharedSparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
  private sharedSmokeGeo = new THREE.SphereGeometry(0.14, 7, 6);

  private bundle: TranslationBundle;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onShowTimeCard: (night: number, onReady: () => void) => void;

  private isSoftwareGl = false;
  private quality: QualityPreset = 'balanced';
  private contextLost = false;
  private disposed = false;
  private raf = 0;
  private lastPerf = performance.now();
  private hudEmitAcc = 0;

  // Game State
  private phase: GamePhase = 'menu';
  private paused = false;
  private night = 1;
  private gameTime = 0;
  private dayTime = 0;
  private power = 100;
  private usage = 1;
  private powerOut = false;
  private outTimer = 0;
  private ammo = 10;
  private reserve = 16;
  private shotgunAmmo = 4;
  private shotgunReserve = 12;
  private activeWeapon: WeaponId = 'none';
  private reloadTimer = 0;
  private recoil = 0;
  private gunFlash = 0;
  private gunEquipped = false;
  private flashOn = false;
  private camOpen = false;
  private camIdx = 0;
  private camStaticBurst = 0;
  private camManualPan = 0;
  private camManualTilt = 0;
  private scrap = 0;
  private money = 30;
  private postNight5Day = 0; // 0 = normal shift, 1 = Day 1 of 2 after Night 5, 2 = Day 2 of 2
  private dayVisitorTimer = 0;
  private homeIdx = 0;
  private caughtBy = '';
  private caughtAt = '12 AM';
  private caughtAnim: Animatronic | null = null;
  private jumpTimer = 0;
  private hitMarkerTimer = 0;
  private toastText: string | null = null;
  private toastTimer = 0;

  // Player controls
  private px = 0;
  private pz = 1.1;
  private py = 1.62;
  private yaw = 0;
  private pitch = 0;
  private bobPhase = 0;
  private footAcc = 0;
  private moveVec = { x: 0, y: 0 }; // mobile virtual stick
  private sprintMobile = false;
  private keys: Record<string, boolean> = {};
  private sensitivity = 1;
  private pointerLocked = false;
  private draggingLook = false;
  private draggingButton = -1;
  private pointerDownTime = 0;
  private pointerMovedDist = 0;
  private lastTouchX = 0;
  private lastTouchY = 0;

  // Cinematics
  private activeCine: CineShot[] = [];
  private cineIdx = 0;
  private cineT = 0;
  private cineDoneCb: (() => void) | null = null;
  private cineSpotLight: THREE.SpotLight;
  private cineDustPoints: THREE.Points;
  private cineDustGeo: THREE.BufferGeometry;
  private cineDustTex: THREE.CanvasTexture;

  // AI step & ambient SFX timers
  private aiTimer = 0;
  private heartbeatTimer = 0;
  private ambientCueTimer = 5.5;
  private animStepAcc = [0, 0, 0, 0, 0, 0, 0];
  private lightL = false;
  private lightR = false;
  private sparkFlashTimer = 0;
  private sparkFlashPos = new THREE.Vector3();

  private raycaster = new THREE.Raycaster();

  constructor(
    container: HTMLElement,
    initialBundle: TranslationBundle,
    callbacks: {
      onHudUpdate: (snap: HudSnapshot) => void;
      onShowTimeCard: (night: number, onReady: () => void) => void;
    },
  ) {
    this.container = container;
    this.bundle = initialBundle;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onShowTimeCard = callbacks.onShowTimeCard;

    const savedNight = Number(localStorage.getItem('pips_night') || 1);
    this.night = Number.isFinite(savedNight) && savedNight >= 1 && savedNight <= 7 ? savedNight : 1;

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const ren = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        this.isSoftwareGl = /swiftshader|llvmpipe|software|angle.*swiftshader/i.test(ren);
      }
    } catch {
      // ignore
    }

    if (this.isSoftwareGl) {
      this.quality = 'low';
      this.renderer.shadowMap.enabled = false;
    }

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : this.quality === 'high' ? 2 : 1.5),
    );
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block';
    container.appendChild(this.renderer.domElement);

    // 2. Scene & RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030306);
    this.scene.fog = new THREE.FogExp2(0x030306, 0.036);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.45;
    roomEnv.dispose();

    // 3. Camera + Player lights
    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.08, 95);
    this.camera.rotation.order = 'YXZ';

    this.flashLight = new THREE.SpotLight(0xfff1cf, 0, 26, 0.44, 0.65, 1.4);
    this.flashLight.position.set(0.18, -0.1, 0);
    this.flashLight.target.position.set(0, -0.05, -10);
    this.camera.add(this.flashLight, this.flashLight.target);

    this.playerEyeLight = new THREE.PointLight(0x70829c, 0.9, 6);
    this.camera.add(this.playerEyeLight);
    this.scene.add(this.camera);

    // Dramatic rim/key spotlight + floating dust motes active only during 3D cutscenes
    this.cineSpotLight = new THREE.SpotLight(0xffcf88, 0, 26, 0.52, 0.72, 1.3);
    this.cineSpotLight.position.set(0, 4.2, -20);
    this.cineSpotLight.target.position.set(0, 1.4, -25);
    this.scene.add(this.cineSpotLight, this.cineSpotLight.target);

    const dustCanvas = document.createElement('canvas');
    dustCanvas.width = 64;
    dustCanvas.height = 64;
    const dctx = dustCanvas.getContext('2d')!;
    const dg = dctx.createRadialGradient(32, 32, 2, 32, 32, 28);
    dg.addColorStop(0, 'rgba(255,250,235,1)');
    dg.addColorStop(0.4, 'rgba(255,235,190,0.45)');
    dg.addColorStop(1, 'rgba(255,235,190,0)');
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 64, 64);
    this.cineDustTex = new THREE.CanvasTexture(dustCanvas);
    this.cineDustTex.colorSpace = THREE.SRGBColorSpace;

    const dustCnt = 160;
    const dustArr = new Float32Array(dustCnt * 3);
    for (let i = 0; i < dustCnt; i++) {
      dustArr[i * 3] = (Math.random() - 0.5) * 9;
      dustArr[i * 3 + 1] = 0.25 + Math.random() * 3.1;
      dustArr[i * 3 + 2] = (Math.random() - 0.5) * 9;
    }
    this.cineDustGeo = new THREE.BufferGeometry();
    this.cineDustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));
    this.cineDustPoints = new THREE.Points(
      this.cineDustGeo,
      new THREE.PointsMaterial({
        color: 0xffe4b0,
        size: 0.055,
        map: this.cineDustTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.cineDustPoints.visible = false;
    this.scene.add(this.cineDustPoints);

    // 4. Pistol Viewmodel Overlay Scene
    this.gunScene = new THREE.Scene();
    this.gunScene.add(new THREE.HemisphereLight(0xfff2d8, 0x1e222e, 1.35));
    const gunKey = new THREE.DirectionalLight(0xffeedd, 1.2);
    gunKey.position.set(1, 2, 2);
    this.gunScene.add(gunKey);
    this.gunCamera = new THREE.PerspectiveCamera(58, w / h, 0.01, 10);

    this.gunGroup = new THREE.Group();
    const gunSteel = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.34, metalness: 0.85 });
    const gunGripMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.88, metalness: 0.1 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.062, 0.25), gunSteel);
    this.gunSlide = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.048, 0.26), gunSteel);
    this.gunSlide.position.set(0, 0.036, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.06, 12), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.14);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.15, 0.072), gunGripMat);
    grip.position.set(0, -0.085, 0.07);
    grip.rotation.x = 0.24;
    const sightRear = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.014, 0.015),
      new THREE.MeshBasicMaterial({ color: 0x44ff77 }),
    );
    sightRear.position.set(0, 0.064, 0.11);
    const sightFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.016, 0.014),
      new THREE.MeshBasicMaterial({ color: 0xff6644 }),
    );
    sightFront.position.set(0, 0.065, -0.115);
    this.gunFlashLight = new THREE.PointLight(0xffb84d, 0, 4);
    this.gunFlashLight.position.set(0, 0.04, -0.2);

    this.gunGroup.add(frame, this.gunSlide, barrel, grip, sightRear, sightFront, this.gunFlashLight);
    this.gunGroup.position.set(0.24, -0.22, -0.42);
    this.gunGroup.visible = false;
    this.gunScene.add(this.gunGroup);

    // 4b. 12G Pump Shotgun Viewmodel
    this.shotgunGroup = new THREE.Group();
    const sgSteel = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.36, metalness: 0.88 });
    const sgWood = new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.72, metalness: 0.08 });
    const sgShellMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 });
    const sgBrass = new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.3, metalness: 0.85 });

    const sgReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.084, 0.25), sgSteel);
    sgReceiver.position.set(0, 0.005, 0.04);
    const sgStock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.22), sgWood);
    sgStock.position.set(0, -0.052, 0.21);
    sgStock.rotation.x = 0.22;
    const sgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.48, 12), sgSteel);
    sgBarrel.rotation.x = Math.PI / 2;
    sgBarrel.position.set(0, 0.032, -0.28);
    const sgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 10), sgSteel);
    sgTube.rotation.x = Math.PI / 2;
    sgTube.position.set(0, -0.002, -0.25);
    const sgShroud = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.36), sgSteel);
    sgShroud.position.set(0, 0.045, -0.24);
    this.shotgunPump = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.18), sgWood);
    this.shotgunPump.position.set(0, -0.006, -0.21);
    const sgBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    sgBead.position.set(0, 0.058, -0.5);
    // Side-saddle brass & crimson 12G shells on left side of receiver
    for (let s = 0; s < 4; s++) {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.044, 8), sgShellMat);
      hull.position.set(-0.038, 0.008, 0.0 + s * 0.028);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0088, 0.0088, 0.014, 8), sgBrass);
      cap.position.set(-0.038, -0.016, 0.0 + s * 0.028);
      this.shotgunGroup.add(hull, cap);
    }
    this.shotgunFlashLight = new THREE.PointLight(0xff9c38, 0, 5);
    this.shotgunFlashLight.position.set(0, 0.04, -0.55);

    this.shotgunGroup.add(
      sgReceiver,
      sgStock,
      sgBarrel,
      sgTube,
      sgShroud,
      this.shotgunPump,
      sgBead,
      this.shotgunFlashLight,
    );
    this.shotgunGroup.position.set(0.24, -0.22, -0.42);
    this.shotgunGroup.visible = false;
    this.gunScene.add(this.shotgunGroup);

    // 5. Build Upgraded World & Animatronics
    this.world = buildKindergartenWorld(this.scene, this.etUniform, initialBundle);

    const animSpecs: [AnimatronicKind, number, number, number, number, number][] = [
      ['P', 0x5c3a22, 0xffaa33, -4.05, 3, -26.0],
      ['T', 0x3b78a8, 0x7fe3a0, -1.35, 2, -26.0],
      ['G', 0x8b6a4e, 0xffd060, 1.35, 2, -26.0],
      ['B', 0x7a4224, 0xff8844, -12, 1, -26.0],
      ['r', 0x8f6b28, 0xff3b28, 13, 1, -26.0],
      ['C', 0x2f7d4e, 0xa3ff38, 22, 2, -24.0],
      ['O', 0x4c3d7a, 0x60f0ff, -22, 2, -24.0],
    ];
    this.anims = animSpecs.map(([kind, color, eyeColor, hx, lvl, hz], idx) => {
      const a = createAnimatronic(idx, kind, color, eyeColor, hx, lvl, this.world.mats, this.etUniform, hz, this.bundle);
      this.scene.add(a.root);
      return a;
    });

    // 6. Setup Post-Processing Composer
    this.rebuildComposer();

    // 7. Attach Input Listeners
    this.attachEvents();

    // 8. Start Loop & Emit initial HUD
    this.emitHud();
    this.lastPerf = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private rebuildComposer() {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.renderPass = null;
      this.postPass = null;
    }
    if (this.isSoftwareGl || this.quality === 'low') {
      return;
    }
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const comp = new EffectComposer(this.renderer);
    comp.setSize(w, h);
    const rp = new RenderPass(this.scene, this.camera);
    const sp = new ShaderPass(HorrorPostShader);
    const op = new OutputPass();
    comp.addPass(rp);
    comp.addPass(sp);
    comp.addPass(op);
    this.composer = comp;
    this.renderPass = rp;
    this.postPass = sp;
  }

  public setQuality(q: QualityPreset) {
    this.quality = this.isSoftwareGl ? 'low' : q;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.quality !== 'low';
    this.renderer.setPixelRatio(
      Math.min(
        window.devicePixelRatio || 1,
        this.isSoftwareGl || this.quality === 'low' ? 1 : this.quality === 'high' ? 2 : 1.5,
      ),
    );
    this.rebuildComposer();
  }

  public setSensitivity(s: number) {
    this.sensitivity = Math.max(0.25, Math.min(2.5, s));
  }

  public setVolume(v: number) {
    sound.setVolume(v);
  }

  public setLanguageBundle(b: TranslationBundle) {
    this.bundle = b;
    this.world.signUpdaters.forEach((fn) => fn(b));
    this.anims.forEach((a) => updateTutorChalkboard(a, b));
    if (this.caughtAnim) {
      this.caughtBy = this.getAnimName(this.caughtAnim.kind);
      this.caughtAt = this.formatClock();
    }
    this.emitHud();
  }

  public getSavedNight(): number {
    return this.night;
  }

  public setMoveJoystick(x: number, y: number, sprint = false) {
    this.moveVec.x = x;
    this.moveVec.y = y;
    this.sprintMobile = sprint;
  }

  public getFloorplanState(): FloorplanState {
    return {
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.yaw,
      doorL: this.world.doors.L.closed,
      doorR: this.world.doors.R.closed,
      camOpen: this.camOpen,
      camIdx: this.camIdx,
      entities: this.anims.map((a) => ({
        id: a.id,
        kind: a.kind,
        name: this.getAnimName(a.kind),
        x: a.root.position.x,
        z: a.root.position.z,
        offline: a.off > 0,
        alerted: a.chase > 0 || a.i >= 3 || a.scare > 0.35,
      })),
      cams: this.world.cams.map((c, idx) => ({
        idx,
        x: c.position.x,
        z: c.position.z,
        name: String(this.bundle[c.camNameKey] || `CAM ${idx + 1}`),
      })),
    };
  }

  private getAnimName(kind: AnimatronicKind): string {
    switch (kind) {
      case 'P':
        return this.bundle.animPip;
      case 'T':
        return this.bundle.animTutor;
      case 'G':
        return this.bundle.animGideon;
      case 'B':
        return this.bundle.animBeatrice;
      case 'r':
        return this.bundle.animRuinedPip;
      case 'C':
        return this.bundle.animClancy;
      case 'O':
        return this.bundle.animOona;
    }
  }

  private showToast(text: string, dur = 3.6) {
    this.toastText = text;
    this.toastTimer = dur;
    this.emitHud();
  }

  // --- Navigation / Flow ---

  public startNewGame() {
    this.night = 1;
    this.postNight5Day = 0;
    localStorage.setItem('pips_night', '1');
    this.power = 100;
    this.ammo = 10;
    this.reserve = 16;
    this.shotgunAmmo = 4;
    this.shotgunReserve = 12;
    this.scrap = 0;
    this.money = 30;
    (['L', 'R'] as const).forEach((s) => {
      this.world.doorLevels[s] = 0;
      this.world.applyDoorLevel(s);
    });
    sound.startAmbient();
    this.playCinematic(CINE_INTRO, () => this.launchNightWithCard(1));
  }

  public continueGame() {
    const saved = Number(localStorage.getItem('pips_night') || 1);
    const n = Number.isFinite(saved) && saved >= 1 && saved <= 7 ? saved : 1;
    this.night = n;
    this.postNight5Day = 0;
    sound.startAmbient();
    if (n > 5) {
      this.beginHomeNight(n - 6);
    } else {
      this.launchNightWithCard(n);
    }
  }

  public retryNight() {
    sound.startAmbient();
    if (this.night > 5) {
      this.beginHomeNight(this.night - 6);
    } else {
      this.beginNight();
    }
  }

  public returnToMenu() {
    this.paused = false;
    this.phase = 'menu';
    this.postNight5Day = 0;
    this.camOpen = false;
    this.activeWeapon = 'none';
    this.gunEquipped = false;
    this.gunGroup.visible = false;
    this.shotgunGroup.visible = false;
    this.flashOn = false;
    this.camera.rotation.z = 0;
    this.world.lucas.visible = false;
    this.world.kids.forEach((k) => {
      k.visible = false;
    });
    this.world.dayVisitors.forEach((v) => {
      v.visible = false;
    });
    this.releasePointerLock();
    sound.setAmbientLevel(0.01);
    this.resetWorldLightingNight(false);
    this.emitHud();
  }

  public togglePause() {
    if (!['night', 'day', 'outside', 'home'].includes(this.phase)) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.releasePointerLock();
      sound.suspend();
    } else {
      sound.resume();
    }
    this.emitHud();
  }

  public skipCine() {
    if (this.phase !== 'cine') return;
    const cb = this.cineDoneCb;
    this.activeCine = [];
    this.cineDoneCb = null;
    this.camera.rotation.z = 0;
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    this.cineSpotLight.intensity = 0;
    this.cineDustPoints.visible = false;
    this.world.hallLights.L.intensity = 0;
    if (cb) cb();
  }

  private playCinematic(shots: CineShot[], onDone: () => void) {
    this.phase = 'cine';
    this.activeCine = shots;
    this.cineIdx = 0;
    this.cineT = 0;
    this.cineDoneCb = onDone;
    this.camOpen = false;
    this.activeWeapon = 'none';
    this.gunEquipped = false;
    this.gunGroup.visible = false;
    this.shotgunGroup.visible = false;
    this.camera.rotation.z = 0;
    this.camera.fov = shots[0]?.fovFrom ?? 56;
    this.camera.updateProjectionMatrix();
    this.cineDustPoints.visible = true;
    this.world.lucas.visible = false;
    // Reset animatronics from menu twitch pose (visible eyes, stage home positions)
    this.anims.forEach((a) => {
      a.root.position.set(a.home[0], a.home[1], a.home[2]);
      a.root.rotation.set(0, 0, 0);
      a.head.rotation.set(0, 0, 0);
      a.jaw.rotation.x = 0;
      a.eyes.forEach((e) => {
        e.visible = true;
      });
      a.i = 0;
      a.off = 0;
      a.lie = 0;
      a.stun = 0;
      a.scare = 0;
      a.chase = 0;
    });
    this.resetWorldLightingNight(false);
    this.emitHud();
  }

  private launchNightWithCard(n: number) {
    this.night = n;
    localStorage.setItem('pips_night', String(n));
    this.paused = false;
    this.onShowTimeCard(n, () => this.beginNight());
  }

  private beginNight(bonusAmmo = 0) {
    this.phase = 'night';
    this.paused = false;
    this.gameTime = 0;
    this.powerOut = false;
    this.outTimer = 0;
    this.px = 0;
    this.pz = 1.1;
    this.py = 1.62;
    this.yaw = 0;
    this.pitch = 0;
    this.camOpen = false;
    this.lightL = false;
    this.lightR = false;
    this.world.doors.L.closed = false;
    this.world.doors.R.closed = false;
    this.flashOn = false;
    this.activeWeapon = 'none';
    this.gunEquipped = false;
    this.gunGroup.visible = false;
    this.shotgunGroup.visible = false;
    this.camera.rotation.z = 0;

    this.world.pickups.forEach((p) => {
      p.mesh.visible = true;
    });
    this.world.chores.forEach((c) => {
      c.marker.visible = false;
    });
    this.world.kids.forEach((k) => {
      k.visible = false;
    });
    this.world.dayVisitors.forEach((v) => {
      v.visible = false;
    });

    // Reset animatronics
    const baseLvls = [3, 2, 2, 1, 1, 2, 2];
    this.anims.forEach((a, idx) => {
      a.root.position.set(a.home[0], a.home[1], a.home[2]);
      a.root.rotation.set(0, 0, 0);
      a.head.rotation.set(0, 0, 0);
      a.jaw.rotation.x = 0;
      a.eyes.forEach((e) => {
        e.visible = true;
      });
      a.i = 0;
      a.dt = 0;
      a.hp = 3;
      a.stun = 0;
      a.off = 0;
      a.lie = 0;
      a.fall = null;
      a.rise = 0;
      a.scare = 0;
      a.fled = false;
      a.flank = false;
      a.chase = 0;
      a.hitT = 0;
      a.lvl = (baseLvls[idx] ?? 2) + Math.max(0, this.night - 1);
      a.tp = [...a.home];
      a.side = idx % 2 === 0 ? 'L' : 'R';
    });

    this.resetWorldLightingNight(false);
    this.ambientCueTimer = 4.5 + Math.random() * 4;
    this.animStepAcc = new Array(this.anims.length).fill(0);
    sound.setAmbientLevel(0.055);

    if (bonusAmmo > 0) {
      this.showToast(
        formatText(this.bundle.toastNightBonus, { n: this.night, b: bonusAmmo }),
      );
    } else {
      this.showToast(formatText(this.bundle.toastNightStart, { n: this.night }));
    }
    this.emitHud();
  }

  private beginDayShift() {
    this.phase = 'day';
    this.dayTime = 0;
    this.dayVisitorTimer = 0;
    this.camOpen = false;
    this.activeWeapon = 'none';
    this.gunEquipped = false;
    this.gunGroup.visible = false;
    this.shotgunGroup.visible = false;
    this.camera.rotation.z = 0;
    this.flashOn = false;
    this.lightL = false;
    this.lightR = false;
    this.world.doors.L.closed = false;
    this.world.doors.R.closed = false;
    this.px = 0;
    this.pz = 1.1;
    this.yaw = 0;
    this.pitch = 0;
    this.money += 35;

    // Reset day chores
    this.world.chores.forEach((c) => {
      if (!c.rep) {
        c.done = false;
        if (c.obj) c.obj.visible = true;
      }
      c.marker.visible = true;
    });
    this.world.kids.forEach((k) => {
      k.visible = true;
    });
    this.world.dayVisitors.forEach((v, i) => {
      v.visible = true;
      v.position.set(10 + (i % 2 === 0 ? -0.45 : 0.45), 0, -31.5 - i * 1.4);
      v.rotation.set(0, 0, 0);
    });

    this.anims.forEach((a) => {
      a.root.position.set(a.home[0], a.home[1], a.home[2]);
      a.root.rotation.set(0, 0, 0);
      a.head.rotation.set(0, 0, 0);
      a.jaw.rotation.x = 0;
      a.eyes.forEach((e) => {
        e.visible = true;
      });
      a.i = 0;
      a.off = 0;
      a.lie = 0;
      a.stun = 0;
      a.scare = 0;
      a.chase = 0;
    });

    this.resetWorldLightingDay();
    sound.setAmbientLevel(0.012);
    this.showToast(this.bundle.toastDayStart, 5);
    this.emitHud();
  }

  private beginHomeNight(idx: number) {
    this.homeIdx = idx;
    this.night = 6 + idx;
    localStorage.setItem('pips_night', String(this.night));
    this.phase = 'home';
    this.paused = false;
    this.px = 1.8;
    this.pz = HOME_Z + 1.5;
    this.py = 1.62;
    this.yaw = 0.6;
    this.pitch = 0;
    this.camOpen = false;
    this.activeWeapon = 'none';
    this.gunEquipped = false;
    this.gunGroup.visible = false;
    this.shotgunGroup.visible = false;
    this.camera.rotation.z = 0;
    this.flashOn = false;
    this.scene.background = new THREE.Color(0x060810);
    this.scene.fog = new THREE.FogExp2(0x060810, 0.03);
    this.scene.environmentIntensity = 0.45;
    sound.setAmbientLevel(0.02);
    this.showToast(formatText(this.bundle.toastHomeNight, { n: idx + 1 }), 5);
    this.emitHud();
  }

  public startNextNightNow() {
    if (this.phase !== 'day') return;
    const allTrash = this.world.chores.filter((c) => c.type === 'trash').every((c) => c.done);
    const allTables = this.world.chores.filter((c) => c.type === 'table').every((c) => c.done);
    const allSvc = this.world.chores.filter((c) => c.type === 'svc').every((c) => c.done);
    let bonus = 0;
    if (allTrash && allTables && allSvc) {
      bonus = 6;
      this.reserve += bonus;
    }
    if (this.night === 5 && this.postNight5Day === 1) {
      this.postNight5Day = 2;
      this.beginDayShift();
      this.showToast(this.bundle.toastDay1of2Done, 5);
      return;
    }
    if (this.night === 5 && this.postNight5Day === 2) {
      this.postNight5Day = 0;
      this.playCinematic(CINE_WIN, () => this.beginHomeNight(0));
      return;
    }
    const next = this.night + 1;
    if (next > 5) {
      this.playCinematic(CINE_WIN, () => this.beginHomeNight(0));
    } else {
      this.night = next;
      localStorage.setItem('pips_night', String(next));
      this.onShowTimeCard(next, () => this.beginNight(bonus));
    }
  }

  public toggleOutside() {
    if (this.phase === 'day') {
      sound.playDoorCreak(true, 0.78);
      this.phase = 'outside';
      this.px = -7.5;
      this.pz = OUTSIDE_Z - 1.5;
      this.yaw = Math.PI;
      this.pitch = 0;
      this.scene.background = new THREE.Color(0x7caad6);
      this.scene.fog = new THREE.FogExp2(0x88b4dc, 0.015);
      this.scene.environmentIntensity = 0.9;
      this.showToast(this.bundle.toastOutside, 4);
      this.emitHud();
    } else if (this.phase === 'outside') {
      sound.playDoorCreak(false, 0.75);
      this.phase = 'day';
      this.px = 10;
      this.pz = -25.8;
      this.yaw = 0;
      this.pitch = 0;
      this.resetWorldLightingDay();
      this.emitHud();
    }
  }

  private resetWorldLightingNight(outage: boolean) {
    this.scene.background = new THREE.Color(0x030306);
    this.scene.fog = new THREE.FogExp2(0x030306, outage ? 0.07 : 0.036);
    this.scene.environmentIntensity = outage ? 0.14 : 0.44;
    this.world.officeLamp.intensity = outage ? 0.05 : 2.1;
    this.world.diningLight.intensity = outage ? 0.05 : 1.55;
    this.world.stageLight.intensity = outage ? 0.08 : 2.5;
    this.world.playLight.intensity = outage ? 0.04 : 1.1;
    this.world.sunLight.intensity = 0.15;
  }

  private resetWorldLightingDay() {
    this.scene.background = new THREE.Color(0x131620);
    this.scene.fog = new THREE.FogExp2(0x131620, 0.012);
    this.scene.environmentIntensity = 0.85;
    this.world.officeLamp.intensity = 3.2;
    this.world.diningLight.intensity = 4.2;
    this.world.stageLight.intensity = 3.8;
    this.world.playLight.intensity = 3.4;
    this.world.sunLight.intensity = 1.65;
  }

  // --- Player Actions ---

  public toggleDoor(side: 'L' | 'R') {
    if (this.phase !== 'night' || this.powerOut) return;
    this.world.doors[side].closed = !this.world.doors[side].closed;
    sound.playDoorSlam(this.world.doors[side].closed, side === 'L' ? -0.78 : 0.78);
    this.emitHud();
  }

  public toggleHallLight(side: 'L' | 'R') {
    if (this.phase !== 'night' || this.powerOut) return;
    if (side === 'L') this.lightL = !this.lightL;
    else this.lightR = !this.lightR;
    sound.tone(360, 0.05, 'triangle', 0.08);
    this.emitHud();
  }

  public toggleCameras(forceCamIdx?: number) {
    if (this.phase !== 'night' || this.powerOut) return;
    if (typeof forceCamIdx === 'number') {
      if (!this.camOpen) {
        this.camOpen = true;
        this.camStaticBurst = 1.0;
        sound.playCameraToggle(true);
      } else if (this.camIdx !== forceCamIdx) {
        this.camStaticBurst = 0.85;
        sound.playCameraSwitch();
      }
      this.camIdx = Math.max(0, Math.min(this.world.cams.length - 1, forceCamIdx));
      this.camManualPan = 0;
      this.camManualTilt = 0;
    } else {
      this.camOpen = !this.camOpen;
      sound.playCameraToggle(this.camOpen);
      if (this.camOpen) {
        this.camStaticBurst = 1.0;
        this.camManualPan = 0;
        this.camManualTilt = 0;
        this.releasePointerLock();
      }
    }
    this.emitHud();
  }

  public selectCamera(idx: number) {
    if (this.phase !== 'night' || this.powerOut) return;
    this.camOpen = true;
    this.camIdx = Math.max(0, Math.min(this.world.cams.length - 1, idx));
    this.camStaticBurst = 0.85;
    this.camManualPan = 0;
    this.camManualTilt = 0;
    sound.playCameraSwitch();
    this.emitHud();
  }

  public selectWeapon(weapon: WeaponId) {
    if (!['night', 'day', 'home', 'outside'].includes(this.phase)) return;
    if (this.activeWeapon === weapon) return;
    this.activeWeapon = weapon;
    this.gunEquipped = weapon !== 'none';
    this.gunGroup.visible = weapon === 'pistol';
    this.shotgunGroup.visible = weapon === 'shotgun';
    this.reloadTimer = 0;
    this.recoil = weapon === 'none' ? 0 : 0.3;
    if (weapon === 'shotgun') {
      sound.playShotgunReload();
    } else {
      sound.tone(weapon === 'pistol' ? 280 : 190, 0.08, 'square', 0.08);
    }
    this.emitHud();
  }

  public toggleGun() {
    if (!['night', 'day', 'home', 'outside'].includes(this.phase)) return;
    if (this.activeWeapon === 'none') {
      this.selectWeapon('pistol');
    } else {
      this.selectWeapon('none');
    }
  }

  public equipGun() {
    this.selectWeapon('pistol');
  }

  public unequipGun() {
    this.selectWeapon('none');
  }

  public toggleFlashlight() {
    if (!['night', 'day', 'home'].includes(this.phase)) return;
    if (this.phase === 'night' && this.powerOut) return;
    this.flashOn = !this.flashOn;
    sound.tone(620, 0.04, 'square', 0.06);
    this.emitHud();
  }

  public reload() {
    if (this.reloadTimer > 0 || this.activeWeapon === 'none') return;
    if (this.activeWeapon === 'shotgun') {
      if (this.shotgunAmmo >= 4 || this.shotgunReserve <= 0) return;
      this.reloadTimer = 1.35;
      sound.playShotgunReload();
    } else {
      if (this.ammo >= 10 || this.reserve <= 0) return;
      this.reloadTimer = 1.0;
      sound.playReload();
    }
    this.emitHud();
  }

  public fireWeaponOrInteract() {
    if (this.paused) return;
    if (this.camOpen) return;
    if (!['night', 'day', 'home', 'outside'].includes(this.phase)) return;

    // Check clickable 3D door buttons in office first
    if (this.phase === 'night') {
      const center = new THREE.Vector2(0, 0);
      this.raycaster.setFromCamera(center, this.camera);
      for (const side of ['L', 'R'] as const) {
        const hits = this.raycaster.intersectObjects(this.world.doors[side].btnHits, false);
        if (hits.length > 0 && hits[0].distance < 2.6) {
          this.toggleDoor(side);
          return;
        }
      }
    }

    // During daytime/outside when unarmed, interact if directly in front of a chore/door/shop
    if ((this.phase === 'day' || this.phase === 'outside') && this.activeWeapon === 'none') {
      if (this.computeNearPrompt()) {
        this.interact();
      }
      return;
    }

    // Gun equipping has its own dedicated keys [V / H / G] and HUD equipment dock;
    // clicking while unarmed will never accidentally pull out a weapon.
    if (this.activeWeapon === 'none') {
      return;
    }

    if (this.reloadTimer > 0) return;

    const orig = this.camera.position.clone();
    const baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    if (this.activeWeapon === 'shotgun') {
      if (this.shotgunAmmo <= 0) {
        sound.tone(160, 0.05, 'square', 0.08);
        if (this.shotgunReserve > 0) this.reload();
        return;
      }

      this.shotgunAmmo--;
      this.recoil = 1.45;
      this.gunFlash = 0.12;
      sound.playShotgunBlast();

      // 5-pellet spread hitscan vs animatronics
      const pelletHits = new Map<Animatronic, number>();
      let bestImpactDist = 24;
      let hitAnyAnim: Animatronic | null = null;

      for (let p = 0; p < 5; p++) {
        const spreadX = (Math.random() - 0.5) * 0.14;
        const spreadY = (Math.random() - 0.5) * 0.1;
        const dir = baseDir
          .clone()
          .add(new THREE.Vector3(spreadX, spreadY, (Math.random() - 0.5) * 0.08))
          .normalize();

        let bestAnim: Animatronic | null = null;
        let bestDist = 24;
        this.anims.forEach((a) => {
          if (a.off > 0) return;
          const center = a.root.position.clone().add(new THREE.Vector3(0, 1.18, 0));
          const to = center.sub(orig);
          const proj = to.dot(dir);
          if (proj < 0.3 || proj > bestDist) return;
          const perp = to.sub(dir.clone().multiplyScalar(proj)).length();
          if (perp < 0.85) {
            bestDist = proj;
            bestAnim = a;
          }
        });

        if (bestAnim) {
          pelletHits.set(bestAnim, (pelletHits.get(bestAnim) || 0) + 1);
          if (bestDist < bestImpactDist) {
            bestImpactDist = bestDist;
            hitAnyAnim = bestAnim;
          }
        }
      }

      if (hitAnyAnim && pelletHits.size > 0) {
        this.hitMarkerTimer = 0.22;
        const impactPos = orig.clone().add(baseDir.clone().multiplyScalar(bestImpactDist));
        this.spawnSparks(impactPos, 24);
        sound.playSpark();

        pelletHits.forEach((pellets, a) => {
          const dmg = pellets >= 3 ? 3 : pellets >= 2 ? 2 : 1;
          a.hp -= dmg;
          a.hitT = 0.65;
          a.stun = Math.max(a.stun, 2.2);
          a.chase = 0;
          if (a.hp <= 0) {
            a.off = 22;
            a.lie = 22;
            a.hp = 3;
            a.i = 0;
            a.tp = [...a.home];
            this.showToast(
              formatText(this.bundle.toastAnimShutdown, { name: this.getAnimName(a.kind) }),
            );
          } else {
            a.lie = 3.4;
            a.i = Math.max(0, a.i - 2);
          }
        });
      }
      this.emitHud();
      return;
    }

    // 9mm Pistol
    if (this.ammo <= 0) {
      sound.tone(180, 0.05, 'square', 0.08);
      if (this.reserve > 0) this.reload();
      return;
    }

    this.ammo--;
    this.recoil = 1;
    this.gunFlash = 0.08;
    sound.playGunshot();

    // Hitscan check vs animatronics
    let bestAnim: Animatronic | null = null;
    let bestDist = 34;

    this.anims.forEach((a) => {
      if (a.off > 0) return;
      const center = a.root.position.clone().add(new THREE.Vector3(0, 1.18, 0));
      const to = center.sub(orig);
      const proj = to.dot(baseDir);
      if (proj < 0.3 || proj > bestDist) return;
      const perp = to.sub(baseDir.clone().multiplyScalar(proj)).length();
      if (perp < 0.72) {
        bestDist = proj;
        bestAnim = a;
      }
    });

    if (bestAnim) {
      const a = bestAnim as Animatronic;
      a.hp--;
      a.hitT = 0.45;
      a.stun = Math.max(a.stun, 1.6);
      a.chase = 0;
      this.hitMarkerTimer = 0.16;
      const impactPos = orig.clone().add(baseDir.clone().multiplyScalar(bestDist));
      this.spawnSparks(impactPos, 16);
      sound.playSpark();

      if (a.hp <= 0) {
        a.off = 18;
        a.lie = 18;
        a.hp = 3;
        a.i = 0;
        a.tp = [...a.home];
        this.showToast(formatText(this.bundle.toastAnimShutdown, { name: this.getAnimName(a.kind) }));
      } else {
        a.lie = 2.4;
        a.i = Math.max(0, a.i - 1);
      }
    }
    this.emitHud();
  }

  public interact() {
    if (this.phase === 'day') {
      let best: (typeof this.world.chores)[number] | null = null;
      let bestDist = 2.5;
      this.world.chores.forEach((c) => {
        if (c.done && !c.rep) return;
        const d = Math.hypot(this.px - c.x, this.pz - c.z);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      });
      if (!best) {
        if (this.isNearInsideEntry()) {
          this.toggleOutside();
        }
        return;
      }
      const c = best as (typeof this.world.chores)[number];
      if (c.type === 'gen') {
        this.power = Math.min(100, this.power + 25);
        sound.tone(540, 0.14, 'triangle', 0.15, 160);
        this.showToast(formatText(this.bundle.toastRefueled, { pw: Math.round(this.power) }));
      } else if (c.type === 'doorL' || c.type === 'doorR') {
        const side: 'L' | 'R' = c.type === 'doorL' ? 'L' : 'R';
        const sideName = side === 'L' ? this.bundle.toastLeftSide : this.bundle.toastRightSide;
        if (this.world.doorLevels[side] >= 5) {
          this.showToast(formatText(this.bundle.toastDoorMaxed, { side: sideName }));
          return;
        }
        if (this.scrap < 2) {
          this.showToast(this.bundle.toastNeedScrap);
          return;
        }
        this.scrap -= 2;
        this.world.doorLevels[side]++;
        this.world.applyDoorLevel(side);
        sound.tone(360, 0.18, 'square', 0.14, 120);
        this.showToast(
          formatText(this.bundle.toastDoorReinforced, {
            side: sideName,
            lvl: this.world.doorLevels[side],
          }),
        );
      } else {
        c.done = true;
        c.marker.visible = false;
        if (c.obj && c.type === 'trash') c.obj.visible = false;
        if (c.type === 'trash' || c.type === 'svc') {
          this.scrap++;
        }
        sound.tone(620, 0.12, 'sine', 0.14, 180);
        const allTrash = this.world.chores.filter((x) => x.type === 'trash').every((x) => x.done);
        const allTables = this.world.chores.filter((x) => x.type === 'table').every((x) => x.done);
        const allSvc = this.world.chores.filter((x) => x.type === 'svc').every((x) => x.done);
        if (allTrash && allTables && allSvc) {
          this.showToast(this.bundle.toastAllChores, 5);
        }
      }
      this.emitHud();
    } else if (this.phase === 'outside') {
      if (this.isNearOutsideEntry()) {
        this.toggleOutside();
      } else if (this.isNearShop()) {
        this.buyItem(1);
      }
    }
  }

  public buyItem(slot: 1 | 2 | 3) {
    if (this.phase !== 'outside') return;
    if (!this.isNearShop()) return;
    if (slot === 1) {
      if (this.money < 5) {
        this.showToast(this.bundle.toastNotEnoughMoney);
        return;
      }
      this.money -= 5;
      this.power = Math.min(100, this.power + 15);
      sound.tone(720, 0.12, 'triangle', 0.15);
      this.showToast(formatText(this.bundle.toastBought, { item: this.bundle.shopSnack }));
    } else if (slot === 2) {
      if (this.money < 8) {
        this.showToast(this.bundle.toastNotEnoughMoney);
        return;
      }
      this.money -= 8;
      this.reserve += 8;
      this.shotgunReserve += 4;
      sound.tone(620, 0.12, 'triangle', 0.15);
      this.showToast(formatText(this.bundle.toastBought, { item: this.bundle.shopAmmo }));
    } else {
      if (this.money < 10) {
        this.showToast(this.bundle.toastNotEnoughMoney);
        return;
      }
      this.money -= 10;
      this.scrap += 1;
      sound.tone(520, 0.12, 'triangle', 0.15);
      this.showToast(formatText(this.bundle.toastBought, { item: this.bundle.shopScrap }));
    }
    this.emitHud();
  }

  private isNearShop(): boolean {
    return this.phase === 'outside' && Math.hypot(this.px - 5.5, this.pz - (OUTSIDE_Z - 3.0)) < 4.5;
  }

  private isNearInsideEntry(): boolean {
    return this.phase === 'day' && Math.hypot(this.px - 10, this.pz - (-27.0)) < 2.8;
  }

  private isNearOutsideEntry(): boolean {
    return this.phase === 'outside' && Math.hypot(this.px - (-7.5), this.pz - (OUTSIDE_Z - 3.0)) < 3.6;
  }

  private spawnSparks(pos: THREE.Vector3, count: number) {
    this.sparkFlashPos.copy(pos);
    this.sparkFlashTimer = 0.08;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffd266 : 0xff7722,
      });
      const mesh = new THREE.Mesh(this.sharedSparkGeo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 6,
        vy: Math.random() * 4.5 + 1,
        vz: (Math.random() - 0.5) * 6,
        life: 0.35 + Math.random() * 0.35,
      });
    }
  }

  private spawnSmoke(pos: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x3b3d42,
      transparent: true,
      opacity: 0.5,
    });
    const mesh = new THREE.Mesh(this.sharedSmokeGeo, mat);
    mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.4,
      pos.y + 0.5 + Math.random() * 0.4,
      pos.z + (Math.random() - 0.5) * 0.4,
    );
    this.scene.add(mesh);
    this.smokes.push({ mesh, life: 0.8 + Math.random() * 0.4 });
  }

  // --- Loop & Simulation ---

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastPerf) / 1000));
    this.lastPerf = now;
    const elapsed = now * 0.001;
    this.etUniform.value = elapsed;

    if (this.contextLost) return;

    if (!this.paused) {
      this.updateParticles(dt);
      this.updateWorldAnimations(elapsed, dt);

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.toastText = null;
      }
      if (this.hitMarkerTimer > 0) this.hitMarkerTimer -= dt;
      if (this.camStaticBurst > 0) this.camStaticBurst = Math.max(0, this.camStaticBurst - dt * 2.6);

      if (this.phase === 'menu') {
        // Dramatic FNaF 1 close-up framing of Pip looming large on the right half of the screen
        this.camera.position.set(-4.66, 2.18, -24.55);
        this.camera.lookAt(-4.64, 2.12, -26.0);
        this.playerEyeLight.intensity = 3.6;
        this.anims.forEach((a) =>
          animateAnimatronic(
            a,
            dt,
            elapsed,
            (p) => this.spawnSparks(p, 6),
            (p) => this.spawnSmoke(p),
          ),
        );
        // Classic FNaF menu head-twitch snaps on Pip (anims[0])
        const pip = this.anims[0];
        if (pip) {
          const twitchPhase = elapsed % 3.8;
          const twitching = twitchPhase > 3.55 || (twitchPhase > 1.7 && twitchPhase < 1.84);
          if (twitching) {
            pip.head.rotation.z = (Math.random() - 0.5) * 0.65;
            pip.head.rotation.y = (Math.random() - 0.5) * 0.55;
            pip.jaw.rotation.x = Math.random() * 0.45;
            pip.eyes.forEach((e) => {
              e.visible = Math.random() > 0.35;
            });
          } else {
            pip.head.rotation.y = -0.18 + Math.sin(elapsed * 0.8) * 0.04;
          }
        }
      } else if (this.phase === 'cine') {
        this.playerEyeLight.intensity = 1.05;
        this.updateCinematic(dt, elapsed);
      } else if (this.phase === 'night') {
        this.playerEyeLight.intensity = 0.9;
        this.updateNight(dt, elapsed);
      } else if (this.phase === 'day') {
        this.playerEyeLight.intensity = 0.9;
        this.updateDay(dt, elapsed);
      } else if (this.phase === 'outside') {
        this.playerEyeLight.intensity = 0.9;
        this.updateOutside(dt);
      } else if (this.phase === 'home') {
        this.playerEyeLight.intensity = 0.9;
        this.updateHome(dt);
      } else if (this.phase === 'caught') {
        this.playerEyeLight.intensity = 1.6;
        this.updateCaught(dt, elapsed);
      } else if (this.phase === 'win') {
        this.playerEyeLight.intensity = 0.9;
        this.camera.position.set(Math.sin(elapsed * 0.35) * 2.5, 1.85, -19.5);
        this.camera.lookAt(0, 1.5, -24.2);
      }
    }

    // Post-processing uniforms
    if (this.postPass) {
      this.postPass.uniforms.uTime.value = elapsed;
      const danger = this.anims.reduce((mx, a) => {
        if (a.off > 0) return mx;
        const d = Math.hypot(a.root.position.x - this.px, a.root.position.z - this.pz);
        return Math.max(mx, d < 6 ? 1 - d / 6 : 0);
      }, 0);
      const glitchAmt =
        this.phase === 'caught'
          ? 0.95
          : this.phase === 'menu'
            ? (elapsed % 3.8 > 3.55 ? 0.52 : 0.1)
            : this.camOpen
              ? 0.16 + this.camStaticBurst * 0.45
              : this.powerOut
                ? 0.28
                : danger * 0.28;
      this.postPass.uniforms.uGlitch.value = glitchAmt;
      this.postPass.uniforms.uScanline.value = this.camOpen ? 0.22 : this.phase === 'menu' ? 0.16 : 0.055;
      this.postPass.uniforms.uVignette.value =
        this.phase === 'day' || this.phase === 'outside' ? 0.22 : this.camOpen ? 0.62 : 0.5;
      this.postPass.uniforms.uRedAlert.value = this.phase === 'caught' ? 1 : danger * 0.65;
      this.postPass.uniforms.uCctv.value = this.phase === 'night' && this.camOpen ? 1 : 0;
      this.postPass.uniforms.uMenuMode.value = this.phase === 'menu' ? 1 : 0;
      this.postPass.uniforms.uStaticBurst.value = this.camOpen ? this.camStaticBurst : 0;
    }

    const activeCamera =
      this.phase === 'night' && this.camOpen && this.world.cams[this.camIdx]
        ? this.world.cams[this.camIdx]
        : this.camera;

    if (this.composer && !this.isSoftwareGl && this.quality !== 'low') {
      if (this.renderPass) this.renderPass.camera = activeCamera;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, activeCamera);
    }

    // Gun Viewmodel Pass
    if (
      this.activeWeapon !== 'none' &&
      !this.camOpen &&
      ['night', 'day', 'home', 'outside'].includes(this.phase)
    ) {
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      if (this.activeWeapon === 'pistol') {
        this.gunGroup.position.set(
          0.24 + Math.sin(this.bobPhase * 0.5) * 0.008,
          -0.22 + Math.abs(Math.cos(this.bobPhase * 0.5)) * 0.008 - this.reloadTimer * 0.09,
          -0.42 + this.recoil * 0.08,
        );
        this.gunGroup.rotation.set(this.recoil * 0.35 - this.reloadTimer * 0.4, 0, 0);
        this.gunSlide.position.z = this.recoil * 0.055;
        this.gunFlashLight.intensity = this.gunFlash > 0 ? 6 : 0;
      } else {
        const pumpSlide =
          this.reloadTimer > 0
            ? Math.sin(this.reloadTimer * 9.5) * 0.055
            : this.recoil * 0.04;
        this.shotgunGroup.position.set(
          0.24 + Math.sin(this.bobPhase * 0.5) * 0.009,
          -0.23 + Math.abs(Math.cos(this.bobPhase * 0.5)) * 0.009 - this.reloadTimer * 0.07,
          -0.4 + this.recoil * 0.1,
        );
        this.shotgunGroup.rotation.set(this.recoil * 0.28 - this.reloadTimer * 0.25, 0, 0);
        this.shotgunPump.position.z = -0.21 + pumpSlide;
        this.shotgunFlashLight.intensity = this.gunFlash > 0 ? 9 : 0;
      }
      this.renderer.render(this.gunScene, this.gunCamera);
      this.renderer.autoClear = true;
    }

    this.hudEmitAcc += dt;
    if (this.hudEmitAcc >= 0.085) {
      this.hudEmitAcc = 0;
      this.emitHud();
    }
  };

  private updateCinematic(dt: number, elapsed: number) {
    const shot = this.activeCine[this.cineIdx];
    if (!shot) {
      const cb = this.cineDoneCb;
      this.activeCine = [];
      this.cineDoneCb = null;
      this.camera.rotation.z = 0;
      this.camera.fov = 72;
      this.camera.updateProjectionMatrix();
      this.cineSpotLight.intensity = 0;
      this.cineDustPoints.visible = false;
      this.world.hallLights.L.intensity = 0;
      if (cb) cb();
      return;
    }
    this.cineT += dt;
    const p = Math.min(1, this.cineT / shot.time);
    const ez = p * p * (3 - 2 * p);
    const lx = THREE.MathUtils.lerp(shot.lookFrom[0], shot.lookTo[0], ez);
    const ly = THREE.MathUtils.lerp(shot.lookFrom[1], shot.lookTo[1], ez);
    const lz = THREE.MathUtils.lerp(shot.lookFrom[2], shot.lookTo[2], ez);

    this.camera.position.set(
      THREE.MathUtils.lerp(shot.from[0], shot.to[0], ez) + Math.sin(elapsed * 0.85) * 0.022,
      THREE.MathUtils.lerp(shot.from[1], shot.to[1], ez) + Math.cos(elapsed * 1.15) * 0.015,
      THREE.MathUtils.lerp(shot.from[2], shot.to[2], ez),
    );
    this.camera.lookAt(lx, ly, lz);
    this.camera.rotation.z = Math.sin(elapsed * 0.65) * 0.007;

    // Smooth focal-length push/pull across shot duration
    const targetFov = THREE.MathUtils.lerp(shot.fovFrom ?? 54, shot.fovTo ?? 46, ez);
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    // Center floating dust motes around the active look target for backlit atmosphere
    this.cineDustPoints.position.set(
      (this.camera.position.x + lx) * 0.5,
      0,
      (this.camera.position.z + lz) * 0.5,
    );
    const dustAttr = this.cineDustGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dustAttr.count; i++) {
      let y = dustAttr.getY(i) + dt * (0.06 + (i % 5) * 0.012);
      if (y > 3.35) y = 0.25;
      dustAttr.setY(i, y);
    }
    dustAttr.needsUpdate = true;

    // Follow subject with cinematic spotlight & tailor lighting mood by sequence
    this.cineSpotLight.position.set(this.camera.position.x * 0.6 + lx * 0.4, 3.9, this.camera.position.z * 0.5 + lz * 0.5);
    this.cineSpotLight.target.position.set(lx, ly, lz);

    if (this.activeCine === CINE_INTRO) {
      this.world.stageLight.intensity = 2.4 + Math.sin(elapsed * 5.2) * 0.55;
      this.cineSpotLight.color.setHex(this.cineIdx === 2 ? 0xd8a8ff : this.cineIdx === 4 ? 0x9ec5ff : 0xffcf88);
      this.cineSpotLight.intensity = this.cineIdx === 4 ? 3.8 : 4.6;
      this.world.hallLights.L.intensity =
        this.cineIdx === 4 ? (Math.sin(elapsed * 18) > 0.72 ? 1.2 : 4.8) : 0;

      this.anims.forEach((a) =>
        animateAnimatronic(
          a,
          dt,
          elapsed,
          (pos) => this.spawnSparks(pos, 3),
          (pos) => this.spawnSmoke(pos),
        ),
      );
      if (this.cineIdx === 2 && this.anims[0]) {
        this.anims[0].head.rotation.y = Math.sin(elapsed * 1.4) * 0.16;
        if (Math.sin(elapsed * 7.5) > 0.92) {
          this.anims[0].head.rotation.z = (Math.random() - 0.5) * 0.22;
          this.anims[0].jaw.rotation.x = 0.22;
        }
      }
    } else if (this.activeCine === CINE_DAY) {
      // Gradual 6 AM dawn light warming across the facility
      const dawn = Math.min(1, (this.cineIdx + p) / Math.max(1, this.activeCine.length));
      this.world.sunLight.intensity = THREE.MathUtils.lerp(0.25, 1.55, dawn);
      this.world.diningLight.intensity = THREE.MathUtils.lerp(1.5, 4.0, dawn);
      this.world.officeLamp.intensity = THREE.MathUtils.lerp(2.1, 3.1, dawn);
      this.scene.environmentIntensity = THREE.MathUtils.lerp(0.45, 0.85, dawn);
      this.cineSpotLight.color.setHex(0xffd9a0);
      this.cineSpotLight.intensity = 3.2;
    } else {
      // Victory golden morning sweep
      this.world.sunLight.intensity = 1.65;
      this.world.diningLight.intensity = 3.8;
      this.world.stageLight.intensity = 3.2;
      this.scene.environmentIntensity = 0.82;
      this.cineSpotLight.color.setHex(0xffe09c);
      this.cineSpotLight.intensity = 3.8;
    }

    if (this.cineT >= shot.time) {
      this.cineIdx++;
      this.cineT = 0;
      if (this.cineIdx < this.activeCine.length) {
        sound.playCutsceneCue('transition');
        if (this.activeCine === CINE_DAY && this.cineIdx === 1) {
          sound.playDoorCreak(true, 0.72);
        }
      }
      this.emitHud();
    }
  }

  private updateNight(dt: number, elapsed: number) {
    this.gameTime += dt;
    if (this.gameTime >= 420) {
      // 6 AM reached! On Night 5 start 2-day outdoor shift sequence (Day 1 of 2 -> Day 2 of 2)
      if (this.night === 5 && this.postNight5Day === 0) {
        this.postNight5Day = 1;
      }
      sound.tone(660, 0.25, 'sine', 0.2);
      setTimeout(() => sound.tone(880, 0.35, 'sine', 0.2), 260);
      this.playCinematic(CINE_DAY, () => this.beginDayShift());
      return;
    }

    // Power usage
    const u =
      1 +
      (this.world.doors.L.closed ? 1 : 0) +
      (this.world.doors.R.closed ? 1 : 0) +
      (this.lightL ? 1 : 0) +
      (this.lightR ? 1 : 0) +
      (this.camOpen ? 1 : 0) +
      (this.flashOn ? 1 : 0);
    this.usage = u;
    if (!this.powerOut) {
      this.power = Math.max(0, this.power - u * 0.07 * dt);
      if (this.power <= 0) {
        this.powerOut = true;
        this.outTimer = 9;
        this.camOpen = false;
        this.flashOn = false;
        this.lightL = false;
        this.lightR = false;
        this.world.doors.L.closed = false;
        this.world.doors.R.closed = false;
        sound.playPowerOut();
        this.resetWorldLightingNight(true);
      }
    } else {
      this.outTimer -= dt;
      if (this.outTimer <= 0) {
        this.triggerCaught(this.anims[1]); // Tutor-Bot jumpscare in blackout
        return;
      }
    }

    // Movement & Look
    if (this.camOpen) {
      const cam = this.world.cams[this.camIdx];
      if (cam) {
        const keyPan =
          (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
          (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0);
        const keyTilt =
          (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
          (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
        let holdPan = 0;
        let holdTilt = 0;
        if (this.draggingLook && performance.now() - this.pointerDownTime > 120) {
          const w = this.container.clientWidth || window.innerWidth;
          const h = Math.max(1, this.container.clientHeight || window.innerHeight);
          const nx = (this.lastTouchX / w) * 2 - 1;
          const ny = (this.lastTouchY / h) * 2 - 1;
          if (Math.abs(nx) > 0.12) holdPan = -nx;
          if (Math.abs(ny) > 0.18) holdTilt = -ny;
        }
        this.camManualPan = THREE.MathUtils.clamp(
          this.camManualPan + (keyPan + holdPan) * dt * 1.25 * this.sensitivity,
          -0.65,
          0.65,
        );
        this.camManualTilt = THREE.MathUtils.clamp(
          this.camManualTilt + (keyTilt + holdTilt) * dt * 0.9 * this.sensitivity,
          -0.45,
          0.45,
        );
        const autoSweep = Math.sin(elapsed * 0.42 + this.camIdx * 1.35) * 0.25;
        cam.rotation.y = cam.baseYaw + autoSweep + this.camManualPan;
        cam.rotation.x = cam.basePitch + this.camManualTilt;
      }
    } else {
      this.updatePlayerMovement(dt, (x, z) => this.world.walk(x, z));
    }

    // Update Gun & Flashlight
    this.updatePlayerEquipment(dt);

    // Pickups check
    this.world.pickups.forEach((p) => {
      if (!p.mesh.visible) return;
      if (Math.hypot(this.px - p.mesh.position.x, this.pz - p.mesh.position.z) < 1.1) {
        p.mesh.visible = false;
        this.reserve += 6;
        this.shotgunReserve += 3;
        sound.tone(720, 0.1, 'triangle', 0.14);
      }
    });

    // Hall light intensities
    this.world.hallLights.L.intensity = this.lightL && !this.powerOut ? 5.5 : 0;
    this.world.hallLights.R.intensity = this.lightR && !this.powerOut ? 5.5 : 0;

    // AI Updates
    this.aiTimer += dt;
    if (this.aiTimer >= 1.8) {
      this.aiTimer = 0;
      this.aiTick();
    }

    let minAnimDist = 99;
    for (const a of this.anims) {
      if (a.off > 0) a.off = Math.max(0, a.off - dt);
      if (a.stun > 0) a.stun = Math.max(0, a.stun - dt);

      const d = Math.hypot(a.root.position.x - this.px, a.root.position.z - this.pz);
      if (a.off <= 0) minAnimDist = Math.min(minAnimDist, d);

      // Gideon freezes when watched on active CCTV camera
      const gideonFrozen =
        a.kind === 'G' && this.camOpen && this.isAnimVisibleInCam(a, this.camIdx);

      // Flashlight / hall light scare mechanic
      this.updateAnimScare(a, dt);

      if (!gideonFrozen && a.off <= 0 && a.lie <= 0 && a.stun <= 0) {
        // Vision check: if animatronic sees the player (clear line-of-sight), lock into active chase!
        const ax = a.root.position.x;
        const az = a.root.position.z;
        const maxSight = this.flashOn || this.lightL || this.lightR ? 20 : 16;
        if (d > 0.1 && d <= maxSight) {
          const fwdX = Math.sin(a.root.rotation.y);
          const fwdZ = Math.cos(a.root.rotation.y);
          const dot = ((this.px - ax) * fwdX + (this.pz - az) * fwdZ) / d;
          const inSightCone = dot > 0.05 || d < 4.5;
          if (inSightCone && this.hasLineOfSight(ax, az, this.px, this.pz)) {
            if (a.chase <= 0) {
              sound.tone(195, 0.24, 'sawtooth', 0.14, 75);
            }
            a.chase = 4.5;
          }
        }

        if (a.chase > 0) {
          a.chase = Math.max(0, a.chase - dt);
          const [rx, rz] = this.routeToward(ax, az, this.px, this.pz);
          a.tp = [rx, 0, rz];
        } else if (this.gameTime < 70 && Math.hypot(a.tp[0] - ax, a.tp[2] - az) < 0.85) {
          // Pause briefly when arriving at a room before moving on
          a.dt += dt;
        }

        const zoneMult = this.getZoneSpeedMult(ax, az, a.chase > 0);
        const moved = this.moveAnimTowardTarget(a, dt, a.chase > 0, zoneMult);
        if (moved) {
          this.animStepAcc[a.id] =
            (this.animStepAcc[a.id] || 0) +
            dt * (a.chase > 0 ? 2.4 : 1.25 + a.lvl * 0.08) * zoneMult;
          if (this.animStepAcc[a.id] >= 1) {
            this.animStepAcc[a.id] -= 1;
            if (d < 34) {
              const dx = a.root.position.x - this.px;
              const dz = a.root.position.z - this.pz;
              const rightX = Math.cos(this.yaw);
              const rightZ = -Math.sin(this.yaw);
              const pan = THREE.MathUtils.clamp(
                (dx * rightX + dz * rightZ) / Math.max(1.5, d),
                -0.92,
                0.92,
              );
              sound.playMechanicalFootstep(d, pan);
            }
          }
        }

        // Check lethal catch (requires unobstructed reach so closed doors / walls block kills)
        const reachDist = Math.hypot(a.root.position.x - this.px, a.root.position.z - this.pz);
        if (reachDist < 1.2 && this.hasLineOfSight(a.root.position.x, a.root.position.z, this.px, this.pz)) {
          this.triggerCaught(a);
          return;
        }
      } else {
        a.chase = 0;
      }

      animateAnimatronic(
        a,
        dt,
        elapsed,
        (p) => this.spawnSparks(p, 5),
        (p) => this.spawnSmoke(p),
      );
    }

    // Procedural eerie ambient noises & distant creaking doors
    this.ambientCueTimer -= dt;
    if (this.ambientCueTimer <= 0) {
      const rateScale = Math.max(0.55, 1 - (this.night - 1) * 0.08);
      this.ambientCueTimer = (this.powerOut ? 3.4 : 6.2 + Math.random() * 6.5) * rateScale;
      sound.playEerieAmbientCue((Math.random() - 0.5) * 1.5);
    }

    // Proximity heartbeat
    if (minAnimDist < 5.5 && !this.powerOut) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = Math.max(0.35, minAnimDist * 0.16);
        sound.playHeartbeat();
      }
    }
  }

  private getZone(x: number, z: number): string {
    if (Math.abs(x) <= 3.1 && Math.abs(z) <= 3.1) return 'office';
    if (x < -3.1 && z > -12.3 && z <= 3.1) return 'hallL';
    if (x > 3.1 && z > -12.3 && z <= 3.1) return 'hallR';
    if (x < -31) return 'nap';
    if (x < -15) return 'parts';
    if (x > 31) return 'kitchen';
    if (x > 15) return 'play';
    return 'main';
  }

  private getZoneSpeedMult(x: number, z: number, chasing: boolean): number {
    const zone = this.getZone(x, z);
    switch (zone) {
      case 'nap':
      case 'parts':
        return chasing ? 0.78 : 0.52;
      case 'play':
      case 'kitchen':
        return chasing ? 0.82 : 0.6;
      case 'hallL':
      case 'hallR':
        // Creeping more slowly down the tight side hallways toward the office
        return z > -8 ? (chasing ? 0.88 : 0.65) : chasing ? 0.92 : 0.78;
      case 'main':
        return chasing ? 1.0 : 0.92;
      default:
        return 1.0;
    }
  }

  private routeToward(fromX: number, fromZ: number, toX: number, toZ: number): [number, number] {
    const fz = this.getZone(fromX, fromZ);
    const tz = this.getZone(toX, toZ);
    if (fz === tz) return [toX, toZ];

    switch (fz) {
      case 'nap':
        return [-30.0, -20.0];
      case 'parts':
        return tz === 'nap' ? [-32.0, -20.0] : [-14.0, -24.5];
      case 'kitchen':
        return [30.0, -20.0];
      case 'play':
        return tz === 'kitchen' ? [32.0, -20.0] : [14.0, -20.0];
      case 'main':
        if (tz === 'nap' || tz === 'parts') return [-16.0, -24.5];
        if (tz === 'play' || tz === 'kitchen') return [16.0, -20.0];
        if (tz === 'hallL') return [-8.0, -11.0];
        if (tz === 'hallR') return [8.0, -11.0];
        return toX < 0 ? [-8.0, -11.0] : [8.0, -11.0];
      case 'hallL':
        if (tz === 'office') {
          if (Math.abs(fromZ) > 1.2) return [-4.1, 0];
          return this.world.doors.L.closed ? [-4.1, 0] : [toX, toZ];
        }
        return [-8.0, -13.2];
      case 'hallR':
        if (tz === 'office') {
          if (Math.abs(fromZ) > 1.2) return [4.1, 0];
          return this.world.doors.R.closed ? [4.1, 0] : [toX, toZ];
        }
        return [8.0, -13.2];
      case 'office':
        if (toX < 0 && !this.world.doors.L.closed) return [-4.1, 0];
        if (toX >= 0 && !this.world.doors.R.closed) return [4.1, 0];
        return !this.world.doors.L.closed ? [-4.1, 0] : !this.world.doors.R.closed ? [4.1, 0] : [toX, toZ];
      default:
        return [toX, toZ];
    }
  }

  private hasLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
    const crossX = (wallX: number, zMin: number, zMax: number): boolean => {
      if ((ax - wallX) * (bx - wallX) >= 0) return false;
      const t = (wallX - ax) / (bx - ax);
      const iz = az + t * (bz - az);
      return iz >= zMin && iz <= zMax;
    };
    const crossZ = (wallZ: number, xMin: number, xMax: number): boolean => {
      if ((az - wallZ) * (bz - wallZ) >= 0) return false;
      const t = (wallZ - az) / (bz - az);
      const ix = ax + t * (bx - ax);
      return ix >= xMin && ix <= xMax;
    };

    // Security office north & south walls
    if (crossZ(-3, -3.1, 3.1) || crossZ(3, -3.1, 3.1)) return false;
    // Security office side walls + blast doors
    if (crossX(-3, -3.1, -1.0) || crossX(-3, 1.0, 3.1)) return false;
    if (this.world.doors.L.closed && crossX(-3, -1.05, 1.05)) return false;
    if (crossX(3, -3.1, -1.0) || crossX(3, 1.0, 3.1)) return false;
    if (this.world.doors.R.closed && crossX(3, -1.05, 1.05)) return false;

    // Hallway walls (z = -12 open only at West/East corridors)
    if (crossZ(-12, -45, -8.8) || crossZ(-12, -7.2, 7.2) || crossZ(-12, 8.8, 45)) return false;
    if (crossX(-7, -12, -1) || crossX(7, -12, -1) || crossX(-9, -12, 1) || crossX(9, -12, 1)) return false;

    // Wing dividing walls
    if (crossX(-31, -28, -22.6) || crossX(-31, -17.4, -12)) return false;
    if (crossX(-15, -28, -26.6) || crossX(-15, -22.4, -12)) return false;
    if (crossX(15, -28, -22.6) || crossX(15, -17.4, -12)) return false;
    if (crossX(31, -28, -22.6) || crossX(31, -17.4, -12)) return false;

    return true;
  }

  private canAnimStep(nx: number, nz: number): boolean {
    // Prevent clipping through closed office blast doors
    if (Math.abs(nx) >= 2.65 && Math.abs(nx) <= 3.35 && Math.abs(nz) <= 1.05) {
      return !this.world.doors[nx < 0 ? 'L' : 'R'].closed;
    }
    // Prevent clipping through solid office front/back/corner walls
    if (Math.abs(nx) <= 3.3 && (Math.abs(nz - -3) < 0.35 || Math.abs(nz - 3) < 0.35)) {
      return false;
    }
    if (Math.abs(Math.abs(nx) - 3) < 0.35 && Math.abs(nz) > 1.05 && Math.abs(nz) <= 3.3) {
      return false;
    }
    return true;
  }

  private aiTick() {
    const before1AM = this.gameTime < 70;

    for (const a of this.anims) {
      if (a.off > 0 || a.lie > 0 || a.stun > 0 || a.chase > 0) continue;
      if (a.kind === 'G' && this.camOpen && this.isAnimVisibleInCam(a, this.camIdx)) continue;

      const ax = a.root.position.x;
      const az = a.root.position.z;

      if (before1AM) {
        // Until 1 AM: roam around all rooms and halls, dwelling briefly at each spot
        const distToTarget = Math.hypot(a.tp[0] - ax, a.tp[2] - az);
        if ((distToTarget < 1.2 && a.dt >= 1.6) || Math.random() < 0.22) {
          a.dt = 0;
          const [wx, wz] = ROAM_WAYPOINTS[Math.floor(Math.random() * ROAM_WAYPOINTS.length)];
          const [rx, rz] = this.routeToward(ax, az, wx, wz);
          a.tp = [rx, 0, rz];
          a.i = 1;
        }
        continue;
      }

      // From 1 AM onward: come toward the player!
      if (Math.random() * 20 < Math.max(a.lvl, 6)) {
        const playerInOffice = Math.abs(this.px) < 3.1 && Math.abs(this.pz) < 3.1;
        if (!playerInOffice) {
          const [rx, rz] = this.routeToward(ax, az, this.px, this.pz);
          a.tp = [rx, 0, rz];
          a.i = 2;
        } else {
          // Approach left or right office doorway depending on assigned side
          const s = a.side === 'L' ? -1 : 1;
          const doorwayX = 4.1 * s;
          const atDoorway = Math.hypot(ax - doorwayX, az) < 1.3;
          if (!atDoorway) {
            const [rx, rz] = this.routeToward(ax, az, doorwayX, 0);
            a.tp = [rx, 0, rz];
            a.i = 3;
          } else {
            const doorClosed = this.world.doors[a.side].closed;
            if (!doorClosed) {
              // Rush into the office toward player
              a.tp = [this.px, 0, this.pz];
              a.i = 4;
            } else {
              sound.playDoorRattle(a.side === 'L' ? -0.82 : 0.82);
              const lvl = this.world.doorLevels[a.side];
              if (Math.random() < Math.max(0.2, 0.7 - lvl * 0.1)) {
                a.side = a.side === 'L' ? 'R' : 'L';
                const ns = a.side === 'L' ? -1 : 1;
                a.tp = [WAYPOINTS[1][0] * ns, 0, WAYPOINTS[1][1]];
              }
            }
          }
        }
      }
    }
  }

  private moveAnimTowardTarget(
    a: Animatronic,
    dt: number,
    chasing = false,
    speedMult = 1,
  ): boolean {
    const dx = a.tp[0] - a.root.position.x;
    const dz = a.tp[2] - a.root.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.08) return false;
    const baseSpd = (chasing ? 3.15 + a.lvl * 0.14 : 1.5 + a.lvl * 0.11) * speedMult;
    const step = Math.min(dist, baseSpd * dt);
    const nx = a.root.position.x + (dx / dist) * step;
    const nz = a.root.position.z + (dz / dist) * step;
    if (this.canAnimStep(nx, a.root.position.z)) a.root.position.x = nx;
    if (this.canAnimStep(a.root.position.x, nz)) a.root.position.z = nz;
    const targetYaw = Math.atan2(dx, dz);
    const diff = Math.atan2(
      Math.sin(targetYaw - a.root.rotation.y),
      Math.cos(targetYaw - a.root.rotation.y),
    );
    a.root.rotation.y += diff * Math.min(1, dt * (chasing ? 12 : 7));
    return true;
  }

  private updateAnimScare(a: Animatronic, dt: number) {
    let exposed = false;
    const d = Math.hypot(a.root.position.x - this.px, a.root.position.z - this.pz);
    if (this.flashOn && d < 12) {
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const to = a.root.position.clone().sub(this.camera.position).normalize();
      if (dir.dot(to) > 0.86) exposed = true;
    }
    if ((this.lightL || this.lightR) && Math.abs(a.root.position.z) < 2.2) {
      if ((this.lightL && a.root.position.x < -2.6) || (this.lightR && a.root.position.x > 2.6)) {
        exposed = true;
      }
    }
    if (exposed) {
      a.scare = Math.min(1.2, a.scare + dt * 0.85);
      if (a.scare >= 1 && !a.fled) {
        a.fled = true;
        a.chase = 0;
        a.i = Math.max(0, a.i - 2);
        const wp = WAYPOINTS[Math.min(a.i, WAYPOINTS.length - 1)];
        const s = a.side === 'L' ? -1 : 1;
        a.tp = [wp[0] * s, 0, wp[1]];
      }
    } else {
      a.scare = Math.max(0, a.scare - dt * 0.45);
      if (a.scare < 0.15) a.fled = false;
    }
  }

  private isAnimVisibleInCam(a: Animatronic, camIdx: number): boolean {
    const cam = this.world.cams[camIdx];
    if (!cam) return false;
    return Math.hypot(a.root.position.x - cam.position.x, a.root.position.z - cam.position.z) < 11;
  }

  private triggerCaught(a: Animatronic) {
    this.phase = 'caught';
    this.camOpen = false;
    this.activeWeapon = 'none';
    this.gunEquipped = false;
    this.gunGroup.visible = false;
    this.shotgunGroup.visible = false;
    this.world.lucas.visible = false;
    this.caughtAnim = a;
    this.caughtBy = this.getAnimName(a.kind);
    this.caughtAt = this.formatClock();
    this.jumpTimer = 0;
    this.releasePointerLock();
    sound.playJumpscare();
    this.emitHud();
  }

  private updateCaught(dt: number, elapsed: number) {
    this.jumpTimer += dt;
    if (this.caughtAnim) {
      const a = this.caughtAnim;
      const forward = new THREE.Vector3(0, 0, -1.15).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      a.root.position.set(this.px + forward.x, 0, this.pz + forward.z);
      a.root.rotation.set(0, this.yaw + Math.PI, 0);
      this.camera.position.set(
        this.px + (Math.random() - 0.5) * 0.08,
        1.58 + (Math.random() - 0.5) * 0.08,
        this.pz + (Math.random() - 0.5) * 0.08,
      );
      this.camera.rotation.set(0.05 + Math.sin(elapsed * 44) * 0.05, this.yaw + Math.cos(elapsed * 37) * 0.05, 0);
      a.jaw.rotation.x = 0.55 + Math.sin(elapsed * 32) * 0.2;
      a.arms.forEach((arm) => {
        arm.pivot.rotation.x = -1.45;
      });
    }
  }

  private updateDay(dt: number, elapsed: number) {
    this.dayTime += dt;
    this.dayVisitorTimer += dt;
    if (this.dayTime >= 216) {
      this.startNextNightNow();
      return;
    }
    this.updatePlayerMovement(dt, (x, z) => this.world.walk(x, z));
    this.updatePlayerEquipment(dt);

    // Animate daytime kids playing around carousel
    this.world.kids.forEach((k, i) => {
      const ang = elapsed * 0.85 + (i / 8) * Math.PI * 2;
      const rad = 3.2 + (i % 2) * 0.6;
      k.position.set(-3 + Math.cos(ang) * rad, 0, -18.5 + Math.sin(ang) * rad);
      k.rotation.y = -ang;
      k.legs[0].rotation.x = Math.sin(elapsed * 9 + i) * 0.55;
      k.legs[1].rotation.x = -Math.sin(elapsed * 9 + i) * 0.55;
      k.arms[0].rotation.x = -k.legs[0].rotation.x * 0.7;
      k.arms[1].rotation.x = -k.legs[1].rotation.x * 0.7;
    });

    // Animate adult parents/visitors walking in from outside through the double glass Entry Door
    const targets: [number, number][] = [
      [8.4, -24.8], // Checking in at reception desk
      [5.8, -19.5], // Dining tables
      [1.2, -21.8], // Watching Show Stage
      [10.8, -15.6], // Near Ball Pit
      [-6.5, -17.2], // Near Carousel
      [-10.2, -21.8], // West Main Hall
    ];
    this.world.dayVisitors.forEach((v, i) => {
      const delay = i * 2.2;
      const localT = Math.max(0, this.dayVisitorTimer - delay);
      const tx = targets[i][0];
      const tz = targets[i][1];
      const waypoints: [number, number][] = [
        [10 + (i % 2 === 0 ? -0.4 : 0.4), -31.5],
        [10 + (i % 2 === 0 ? -0.35 : 0.35), -28.0],
        [9.4, -25.2],
        [tx, tz],
      ];
      const stepTime = 4.2;
      const seg = Math.min(2, Math.floor(localT / stepTime));
      const frac = Math.min(1, (localT - seg * stepTime) / stepTime);
      const reached = localT >= stepTime * 3;
      if (!reached) {
        const a = waypoints[seg];
        const b = waypoints[seg + 1];
        const nx = THREE.MathUtils.lerp(a[0], b[0], frac);
        const nz = THREE.MathUtils.lerp(a[1], b[1], frac);
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        v.position.set(nx, 0, nz);
        if (Math.hypot(dx, dz) > 0.01) {
          v.rotation.y = Math.atan2(dx, dz);
        }
        v.legs[0].rotation.x = Math.sin(elapsed * 6.5 + i) * 0.45;
        v.legs[1].rotation.x = -Math.sin(elapsed * 6.5 + i) * 0.45;
        v.arms[0].rotation.x = -v.legs[0].rotation.x * 0.65;
        v.arms[1].rotation.x = -v.legs[1].rotation.x * 0.65;
      } else {
        // Gentle idle stroll / looking around inside the kindergarten
        const swayX = Math.sin(elapsed * 0.45 + i * 1.9) * 0.65;
        const swayZ = Math.cos(elapsed * 0.38 + i * 1.3) * 0.55;
        v.position.set(tx + swayX, 0, tz + swayZ);
        v.rotation.y = Math.atan2(Math.cos(elapsed * 0.45 + i * 1.9), -Math.sin(elapsed * 0.38 + i * 1.3));
        v.legs[0].rotation.x = Math.sin(elapsed * 3.2 + i) * 0.16;
        v.legs[1].rotation.x = -Math.sin(elapsed * 3.2 + i) * 0.16;
        v.arms[0].rotation.x = -v.legs[0].rotation.x * 0.5;
        v.arms[1].rotation.x = -v.legs[1].rotation.x * 0.5;
      }
    });
  }

  private updateOutside(dt: number) {
    const walkOutside = (x: number, z: number) =>
      x >= -15 && x <= 15 && z >= OUTSIDE_Z - 4.2 && z <= OUTSIDE_Z + 17;
    this.updatePlayerMovement(dt, walkOutside);
    this.updatePlayerEquipment(dt);
  }

  private updateHome(dt: number) {
    const walkHome = (x: number, z: number) =>
      x >= -3.1 && x <= 3.1 && z >= HOME_Z - 2.6 && z <= HOME_Z + 2.6;
    this.updatePlayerMovement(dt, walkHome);
    this.updatePlayerEquipment(dt);

    // Sleep trigger at bed
    if (this.px < -1.6 && this.pz < HOME_Z - 0.9) {
      sound.tone(440, 0.2, 'sine', 0.14);
      if (this.homeIdx === 0) {
        this.beginHomeNight(1);
      } else {
        this.phase = 'win';
        localStorage.removeItem('pips_night');
        this.releasePointerLock();
        sound.tone(523, 0.25, 'triangle', 0.16);
        setTimeout(() => sound.tone(659, 0.25, 'triangle', 0.16), 220);
        setTimeout(() => sound.tone(784, 0.45, 'triangle', 0.18), 440);
        this.emitHud();
      }
    }
  }

  private updatePlayerMovement(dt: number, walkFn: (x: number, z: number) => boolean) {
    const turnSpd = 2.0 * this.sensitivity;
    if (this.keys['ArrowLeft']) this.yaw += turnSpd * dt;
    if (this.keys['ArrowRight']) this.yaw -= turnSpd * dt;
    if (this.keys['ArrowUp']) this.pitch = Math.min(1.25, this.pitch + turnSpd * 0.75 * dt);
    if (this.keys['ArrowDown']) this.pitch = Math.max(-1.25, this.pitch - turnSpd * 0.75 * dt);

    // Hold-press anywhere on left/right/top/bottom of screen smoothly rotates camera direction
    if (
      this.draggingLook &&
      !this.pointerLocked &&
      performance.now() - this.pointerDownTime > 120 &&
      this.pointerMovedDist < 10
    ) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      const nx = (this.lastTouchX / w) * 2 - 1;
      const ny = (this.lastTouchY / h) * 2 - 1;
      if (Math.abs(nx) > 0.12) {
        this.yaw -= nx * turnSpd * 1.05 * dt;
      }
      if (Math.abs(ny) > 0.2) {
        this.pitch = THREE.MathUtils.clamp(
          this.pitch - ny * turnSpd * 0.65 * dt,
          -1.35,
          1.35,
        );
      }
    }

    const fwd =
      (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0) + this.moveVec.y;
    const strafe =
      (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0) + this.moveVec.x;

    const sprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.sprintMobile);
    const spd = (sprint ? 5.1 : 3.2) * dt;

    const moving = Math.abs(fwd) > 0.05 || Math.abs(strafe) > 0.05;
    if (moving) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      let vx = -sin * fwd + cos * strafe;
      let vz = -cos * fwd - sin * strafe;
      const len = Math.hypot(vx, vz) || 1;
      vx = (vx / len) * spd;
      vz = (vz / len) * spd;

      if (walkFn(this.px + vx, this.pz)) this.px += vx;
      if (walkFn(this.px, this.pz + vz)) this.pz += vz;

      this.bobPhase += dt * (sprint ? 12 : 8.5);
      this.footAcc += dt * (sprint ? 2.6 : 1.75);
      if (this.footAcc >= 1) {
        this.footAcc = 0;
        sound.playFootstep(sprint);
      }
    }

    this.camera.position.set(this.px, this.py + Math.sin(this.bobPhase) * 0.032, this.pz);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    // Sync Lucas full body: visible in 1st-person (looking down shows torso, badge, arms & legs) and on CCTV
    const bodyBackOffset = this.camOpen ? 0 : 0.09;
    this.world.lucas.position.set(
      this.px + Math.sin(this.yaw) * bodyBackOffset,
      0,
      this.pz + Math.cos(this.yaw) * bodyBackOffset,
    );
    this.world.lucas.rotation.y = this.yaw;
    this.world.lucas.visible = true;
    this.world.lucas.head.visible = this.camOpen;
    this.world.lucasTip.visible = this.flashOn;

    const stride = moving ? Math.sin(this.bobPhase) * 0.48 : 0;
    this.world.lucas.legs[0].rotation.x += (stride - this.world.lucas.legs[0].rotation.x) * Math.min(1, dt * 12);
    this.world.lucas.legs[1].rotation.x += (-stride - this.world.lucas.legs[1].rotation.x) * Math.min(1, dt * 12);
    this.world.lucas.arms[0].rotation.x += (-stride * 0.65 - this.world.lucas.arms[0].rotation.x) * Math.min(1, dt * 12);
    if (!this.camOpen && this.activeWeapon !== 'none') {
      // Hide 3rd-person right arm in 1st-person when holding pistol/shotgun so it doesn't overlap the weapon viewmodel
      this.world.lucas.arms[1].visible = false;
    } else {
      this.world.lucas.arms[1].visible = true;
      const rightArmTarget = this.flashOn ? 1.15 : stride * 0.65;
      this.world.lucas.arms[1].rotation.x +=
        (rightArmTarget - this.world.lucas.arms[1].rotation.x) * Math.min(1, dt * 12);
    }
  }

  private updatePlayerEquipment(dt: number) {
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 8);
    if (this.gunFlash > 0) this.gunFlash = Math.max(0, this.gunFlash - dt);
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        if (this.activeWeapon === 'shotgun') {
          const need = Math.min(4 - this.shotgunAmmo, this.shotgunReserve);
          this.shotgunAmmo += need;
          this.shotgunReserve -= need;
        } else {
          const need = Math.min(10 - this.ammo, this.reserve);
          this.ammo += need;
          this.reserve -= need;
        }
      }
    }
    this.flashLight.intensity = this.flashOn && !this.powerOut ? 6.2 : 0;
  }

  private updateWorldAnimations(elapsed: number, dt: number) {
    // Office blast doors smooth slide
    (['L', 'R'] as const).forEach((s) => {
      const d = this.world.doors[s];
      const ty = d.closed ? 1.3 : 3.7;
      d.mesh.position.y += (ty - d.mesh.position.y) * Math.min(1, dt * 12);
      const col = d.closed ? 0x22ee55 : 0xff2b20;
      (d.btnCap.material as THREE.MeshStandardMaterial).color.setHex(col);
      (d.btnCap.material as THREE.MeshStandardMaterial).emissive.setHex(col);
    });

    // Main double glass Entry Door swings open during daytime, end-of-night morning cine, or intro opening shot
    const openDoor =
      this.phase === 'day' ||
      this.phase === 'outside' ||
      (this.phase === 'cine' && this.activeCine === CINE_INTRO && this.cineIdx === 0) ||
      (this.phase === 'cine' && this.activeCine === CINE_DAY && this.cineIdx >= 1);
    const targetLeft = openDoor ? -Math.PI * 0.46 : 0;
    const targetRight = openDoor ? Math.PI * 0.46 : 0;
    this.world.entryDoors.left.rotation.y +=
      (targetLeft - this.world.entryDoors.left.rotation.y) * Math.min(1, dt * 6);
    this.world.entryDoors.right.rotation.y +=
      (targetRight - this.world.entryDoors.right.rotation.y) * Math.min(1, dt * 6);

    // Desk fan & carousel & clock
    this.world.fan.rotation.y += dt * (this.powerOut ? 0 : 12);
    this.world.carousel.rotation.y += dt * (this.powerOut ? 0 : 0.48);
    this.world.carouselHorses.forEach((h) => {
      h.group.position.y = h.baseY + Math.sin(elapsed * 2.2 + h.phase) * 0.16;
    });
    this.world.clockHand.rotation.z = -(elapsed * 0.25);

    // Generator power bar
    const pRatio = Math.max(0.02, this.power / 100);
    this.world.genBar.scale.x = pRatio;
    this.world.genBar.position.x = 2.3 - (1 - pRatio) * 0.45;
    (this.world.genBar.material as THREE.MeshBasicMaterial).color.setHex(
      this.power > 45 ? 0x22cc55 : this.power > 20 ? 0xeab308 : 0xef4444,
    );

    // Floating playroom spheres & conveyor blocks
    this.world.floaterBalls.forEach((b, i) => {
      b.position.y = 1.6 + Math.sin(elapsed * 1.4 + i) * 0.25;
      b.rotation.y += dt * 0.6;
    });
    this.world.movingBlocks.forEach((m, i) => {
      m.position.x = -12.5 + ((elapsed * 0.8 + i * 0.9) % 4) - 2;
    });

    // Chores marker pulse
    this.world.chores.forEach((c, i) => {
      if (c.marker.visible) {
        c.marker.position.y = c.baseY + 0.55 + Math.sin(elapsed * 3.5 + i) * 0.12;
        c.marker.rotation.y += dt * 2;
      }
    });

    // Ammo pickups bob
    this.world.pickups.forEach((p, i) => {
      if (p.mesh.visible) {
        p.mesh.position.y = p.baseY + Math.sin(elapsed * 2.8 + i) * 0.06;
        p.mesh.rotation.y += dt * 1.4;
      }
    });
  }

  private updateParticles(dt: number) {
    if (this.sparkFlashTimer > 0) this.sparkFlashTimer -= dt;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(Math.max(0.01, s.life * 2));
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
      }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      s.mesh.position.y += dt * 0.8;
      s.mesh.scale.multiplyScalar(1 + dt * 0.8);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, s.life * 0.5);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.smokes.splice(i, 1);
      }
    }
  }

  private formatClock(): string {
    if (this.phase === 'day' || this.phase === 'outside') {
      const h = 6 + Math.floor((this.dayTime / 216) * 18);
      const disp = h % 12 === 0 ? 12 : h % 12;
      return `${disp} ${h >= 12 ? this.bundle.clockPm : this.bundle.clockAm}`;
    }
    const hr = Math.min(6, Math.floor(this.gameTime / 70));
    return hr === 0 ? `12 ${this.bundle.clockAm}` : `${hr} ${this.bundle.clockAm}`;
  }

  private computeNearPrompt(): string | null {
    if (this.phase === 'day') {
      let best: (typeof this.world.chores)[number] | null = null;
      let bestD = 2.5;
      this.world.chores.forEach((c) => {
        if (c.done && !c.rep) return;
        const d = Math.hypot(this.px - c.x, this.pz - c.z);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      });
      if (!best) {
        return this.isNearInsideEntry() ? this.bundle.entryDoorPrompt : null;
      }
      const b = best as (typeof this.world.chores)[number];
      if (b.type === 'gen') return `[E] ${this.bundle.chorePower} (+25%)`;
      if (b.type === 'doorL') return `[E] ${this.bundle.leftDoorBtn} (2 ${this.bundle.choreScrap})`;
      if (b.type === 'doorR') return `[E] ${this.bundle.rightDoorBtn} (2 ${this.bundle.choreScrap})`;
      if (b.type === 'trash') return `[E] ${this.bundle.choreTrash}`;
      if (b.type === 'table') return `[E] ${this.bundle.choreTables}`;
      return `[E] ${this.bundle.choreAnimatronics}`;
    }
    if (this.isNearOutsideEntry()) {
      return this.bundle.enterKindergartenPrompt;
    }
    if (this.isNearShop()) {
      return this.bundle.shopHint;
    }
    return null;
  }

  private emitHud() {
    const trash = this.world.chores.filter((c) => c.type === 'trash');
    const tables = this.world.chores.filter((c) => c.type === 'table');
    const svc = this.world.chores.filter((c) => c.type === 'svc');

    let cine: CineData | null = null;
    if (this.phase === 'cine' && this.activeCine[this.cineIdx]) {
      const shot = this.activeCine[this.cineIdx];
      let fade = 0;
      if (this.cineT < 0.45) fade = 1 - this.cineT / 0.45;
      else if (this.cineT > shot.time - 0.45) fade = (this.cineT - (shot.time - 0.45)) / 0.45;
      cine = {
        tag: String(this.bundle[shot.tagKey] || ''),
        text: String(this.bundle[shot.textKey] || ''),
        fade: Math.max(0, Math.min(1, fade)),
        shotIdx: this.cineIdx,
        totalShots: this.activeCine.length,
      };
    }

    const camNameKey = this.world.cams[this.camIdx]?.camNameKey || 'camStage';
    this.onHudUpdate({
      phase: this.phase,
      paused: this.paused,
      night: this.night,
      timeStr: this.formatClock(),
      power: Math.round(this.power),
      usage: this.usage,
      ammo: this.ammo,
      reserve: this.reserve,
      shotgunAmmo: this.shotgunAmmo,
      shotgunReserve: this.shotgunReserve,
      activeWeapon: this.activeWeapon,
      reloading: this.reloadTimer > 0,
      gunEquipped: this.gunEquipped,
      flashlightOn: this.flashOn,
      doorL: this.world.doors.L.closed,
      doorR: this.world.doors.R.closed,
      doorLvlL: this.world.doorLevels.L,
      doorLvlR: this.world.doorLevels.R,
      lightL: this.lightL,
      lightR: this.lightR,
      camOpen: this.camOpen,
      camIdx: this.camIdx,
      camName: String(this.bundle[camNameKey] || ''),
      camStaticBurst: this.camStaticBurst,
      powerOut: this.powerOut,
      scrap: this.scrap,
      money: this.money,
      trashDone: trash.filter((c) => c.done).length,
      trashTotal: trash.length,
      tableDone: tables.filter((c) => c.done).length,
      tableTotal: tables.length,
      svcDone: svc.filter((c) => c.done).length,
      svcTotal: svc.length,
      nearPrompt: this.computeNearPrompt(),
      nearShop: this.isNearShop(),
      postNight5Day: this.postNight5Day,
      homeIdx: this.homeIdx,
      caughtBy: this.caughtBy,
      caughtAt: this.caughtAt,
      cine,
      hitMarker: this.hitMarkerTimer > 0,
      toast: this.toastText,
      pointerLocked: this.pointerLocked,
    });
  }

  // --- Input & Lifecycle Events ---

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;

    if (this.paused) return;

    if (this.phase === 'cine' && (e.code === 'Space' || e.code === 'Enter')) {
      this.skipCine();
      return;
    }

    if (['night', 'day', 'outside', 'home'].includes(this.phase)) {
      if (e.code === 'KeyG') this.selectWeapon('none');
      else if (e.code === 'KeyV') this.selectWeapon('pistol');
      else if (e.code === 'KeyH') this.selectWeapon('shotgun');
      else if (e.code === 'KeyF') this.toggleFlashlight();
      else if (e.code === 'KeyR') this.reload();
      else if (e.code === 'KeyJ' || e.code === 'Enter') this.fireWeaponOrInteract();
    }

    if (this.phase === 'night') {
      if (e.code === 'KeyQ') this.toggleDoor('L');
      else if (e.code === 'KeyE') this.toggleDoor('R');
      else if (e.code === 'KeyZ') this.toggleHallLight('L');
      else if (e.code === 'KeyX') this.toggleHallLight('R');
      else if (e.code === 'Space') {
        e.preventDefault();
        this.toggleCameras();
      } else if (e.code >= 'Digit1' && e.code <= 'Digit6') {
        this.selectCamera(Number(e.code.slice(5)) - 1);
      }
    } else if (this.phase === 'day') {
      if (e.code === 'KeyE') this.interact();
      else if (e.code === 'KeyN') this.startNextNightNow();
      else if (e.code === 'KeyO') this.toggleOutside();
    } else if (this.phase === 'outside') {
      if (e.code === 'KeyO') this.toggleOutside();
      else if (e.code === 'KeyE') this.interact();
      else if (e.code === 'Digit1') this.buyItem(1);
      else if (e.code === 'Digit2') this.buyItem(2);
      else if (e.code === 'Digit3') this.buyItem(3);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.target !== this.renderer.domElement) return;
    if (this.paused) return;
    if (this.phase === 'cine') {
      this.skipCine();
      return;
    }
    if (!['night', 'day', 'outside', 'home'].includes(this.phase)) return;

    this.draggingLook = true;
    this.draggingButton = e.button;
    this.pointerDownTime = performance.now();
    this.pointerMovedDist = 0;
    this.lastTouchX = e.clientX;
    this.lastTouchY = e.clientY;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (this.draggingLook && this.draggingButton === 0 && !this.paused) {
      const heldMs = performance.now() - this.pointerDownTime;
      if (!this.camOpen && heldMs < 240 && this.pointerMovedDist < 10) {
        this.fireWeaponOrInteract();
      }
    }
    this.draggingLook = false;
    this.draggingButton = -1;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.paused) return;
    if (!['night', 'day', 'outside', 'home'].includes(this.phase)) return;
    let dx = 0;
    let dy = 0;
    if (document.pointerLockElement === this.renderer.domElement) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.draggingLook) {
      dx = e.clientX - this.lastTouchX;
      dy = e.clientY - this.lastTouchY;
      this.pointerMovedDist += Math.hypot(dx, dy);
      this.lastTouchX = e.clientX;
      this.lastTouchY = e.clientY;
    } else {
      return;
    }

    if (this.camOpen) {
      this.camManualPan = THREE.MathUtils.clamp(
        this.camManualPan - dx * 0.0028 * this.sensitivity,
        -0.65,
        0.65,
      );
      this.camManualTilt = THREE.MathUtils.clamp(
        this.camManualTilt - dy * 0.0022 * this.sensitivity,
        -0.45,
        0.45,
      );
      return;
    }

    this.yaw -= dx * 0.0028 * this.sensitivity;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - dy * 0.0024 * this.sensitivity,
      -1.35,
      1.35,
    );
  };

  private onTouchStart = (e: TouchEvent) => {
    if (e.target !== this.renderer.domElement || e.touches.length === 0) return;
    this.draggingLook = true;
    this.pointerDownTime = performance.now();
    this.pointerMovedDist = 0;
    this.lastTouchX = e.touches[0].clientX;
    this.lastTouchY = e.touches[0].clientY;
  };

  private onTouchMove = (e: TouchEvent) => {
    if (e.target !== this.renderer.domElement || e.touches.length === 0) return;
    if (this.paused) return;
    const t = e.touches[0];
    const dx = t.clientX - this.lastTouchX;
    const dy = t.clientY - this.lastTouchY;
    this.pointerMovedDist += Math.hypot(dx, dy);
    this.lastTouchX = t.clientX;
    this.lastTouchY = t.clientY;
    if (this.camOpen) {
      this.camManualPan = THREE.MathUtils.clamp(
        this.camManualPan - dx * 0.004 * this.sensitivity,
        -0.65,
        0.65,
      );
      this.camManualTilt = THREE.MathUtils.clamp(
        this.camManualTilt - dy * 0.0032 * this.sensitivity,
        -0.45,
        0.45,
      );
      return;
    }
    this.yaw -= dx * 0.004 * this.sensitivity;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - dy * 0.004 * this.sensitivity,
      -1.35,
      1.35,
    );
  };

  private onWheel = (e: WheelEvent) => {
    if (this.paused || this.camOpen) return;
    if (!['night', 'day', 'outside', 'home'].includes(this.phase)) return;
    const order: WeaponId[] = ['none', 'pistol', 'shotgun'];
    const idx = order.indexOf(this.activeWeapon);
    const next = order[(idx + (e.deltaY > 0 ? 1 : 2)) % order.length];
    this.selectWeapon(next);
  };

  private onTouchEnd = () => {
    this.draggingLook = false;
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private releasePointerLock() {
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.gunCamera.aspect = w / h;
    this.gunCamera.updateProjectionMatrix();
    this.world.cams.forEach((c) => {
      c.aspect = w / h;
      c.updateProjectionMatrix();
    });
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = () => {
    this.contextLost = false;
  };

  private attachEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.renderer.domElement.addEventListener('touchmove', this.onTouchMove, { passive: true });
    this.renderer.domElement.addEventListener('touchend', this.onTouchEnd);
    this.renderer.domElement.addEventListener('touchcancel', this.onTouchEnd);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.releasePointerLock();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('touchstart', this.onTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.onTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.onTouchEnd);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.gunScene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.sharedSparkGeo.dispose();
    this.sharedSmokeGeo.dispose();
    this.cineDustTex.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
