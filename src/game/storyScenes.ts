import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { TranslationBundle } from '../i18n/translations';

export interface StorySceneController {
  setScene: (idx: number) => void;
  setLanguageBundle: (bundle: TranslationBundle) => void;
  dispose: () => void;
}

const StoryLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGrain: { value: 0.042 },
    uVignette: { value: 0.52 },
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
    uniform float uGrain;
    uniform float uVignette;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float r2 = dot(center, center);
      // Subtle real-lens edge chromatic aberration
      vec2 chroma = center * (0.0028 * r2 * 4.0);
      float r = texture2D(tDiffuse, vUv + chroma).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - chroma).b;
      vec3 col = vec3(r, g, b);

      // Subtle 35mm film grain
      float n = (rand(vUv * 420.0 + fract(uTime * 19.3)) - 0.5) * uGrain;
      col += n;

      // Soft cinema edge vignette
      float vig = smoothstep(0.92, 0.22, length(center * vec2(1.05, 1.2)));
      col *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

function makeCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  opts?: { repeatX?: number; repeatY?: number; srgb?: boolean; anisotropy?: number },
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = opts?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts?.repeatX || opts?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX || 1, opts.repeatY || 1);
  }
  if (opts?.anisotropy) tex.anisotropy = opts.anisotropy;
  return tex;
}

function makeSoftCircleSprite(): THREE.CanvasTexture {
  return makeCanvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,244,220,0.55)');
    g.addColorStop(1, 'rgba(255,244,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
}

export function createStoryScenePlayer(
  container: HTMLElement,
  initialBundle: TranslationBundle,
): StorySceneController {
  let currentBundle = initialBundle;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  let isSoftwareGl = false;
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const ren = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      isSoftwareGl = /swiftshader|llvmpipe|software|angle.*swiftshader/i.test(ren);
    }
  } catch {
    // ignore
  }

  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
  const initW = container.clientWidth || window.innerWidth;
  const initH = Math.max(1, container.clientHeight || window.innerHeight);
  renderer.setSize(initW, initH);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040508);
  scene.fog = new THREE.FogExp2(0x06080f, 0.042);

  // Realistic PBR IBL reflections via RoomEnvironment (even on software WebGL)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.58;
  envScene.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(50, initW / initH, 0.08, 120);
  camera.rotation.order = 'YXZ';

  // Post-processing pipeline (GPU only)
  let composer: EffectComposer | null = null;
  let lensPass: ShaderPass | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.setSize(initW, initH);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.34, 0.55, 0.84);
    composer.addPass(bloomPass);
    lensPass = new ShaderPass(StoryLensShader);
    composer.addPass(lensPass);
    composer.addPass(new OutputPass());
  }

  // Base Hemisphere fill (subtle sky/ground contrast)
  const hemi = new THREE.HemisphereLight(0x4b638a, 0x1a140f, 0.52);
  scene.add(hemi);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Shared procedural PBR textures
  const texWood = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#4a3320';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 90; i++) {
        const y = (i / 90) * 256;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(20,12,6,0.18)' : 'rgba(130,90,52,0.12)';
        ctx.fillRect(0, y, 256, 2 + Math.random() * 3);
      }
      ctx.strokeStyle = 'rgba(18,10,5,0.45)';
      ctx.lineWidth = 2;
      for (let x = 0; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
    },
    { repeatX: 3, repeatY: 3, anisotropy: maxAniso },
  );

  const texPlaster = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#332f2c';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,235,0.035)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 14, 4 + Math.random() * 10);
      }
    },
    { repeatX: 2, repeatY: 2, anisotropy: maxAniso },
  );

  const texConcrete = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#1c1f24';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 800; i++) {
        ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 8, 3 + Math.random() * 8);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, 128, 128);
      ctx.strokeRect(128, 128, 128, 128);
    },
    { repeatX: 5, repeatY: 5, anisotropy: maxAniso },
  );

  const texWetAsphalt = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#0e1116';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(180,200,225,0.03)' : 'rgba(0,0,0,0.14)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
      }
    },
    { repeatX: 5, repeatY: 5, anisotropy: maxAniso },
  );

  // Puddle roughness map: dark patches = mirror-smooth water puddles, bright = dry damp asphalt
  const texPuddleRough = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#707070';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 18; i++) {
        const px = Math.random() * 256;
        const py = Math.random() * 256;
        const rx = 20 + Math.random() * 44;
        const ry = 14 + Math.random() * 34;
        const g = ctx.createRadialGradient(px, py, 2, px, py, rx);
        g.addColorStop(0, '#0a0a0a');
        g.addColorStop(0.65, '#181818');
        g.addColorStop(1, 'rgba(112,112,112,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeatX: 4, repeatY: 4, srgb: false, anisotropy: maxAniso },
  );

  const texCheckerTile = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#2b323a' : '#1b2026';
          ctx.fillRect(x * 64, y * 64, 64, 64);
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x * 64, y * 64, 64, 64);
        }
      }
    },
    { repeatX: 5, repeatY: 5, anisotropy: maxAniso },
  );

  const texCork = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      ctx.fillStyle = '#8b6239';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(48,28,12,0.22)' : 'rgba(220,175,120,0.16)';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 2 + Math.random() * 4);
      }
    },
    { repeatX: 2, repeatY: 2, anisotropy: maxAniso },
  );

  const texCorrugated = makeCanvasTexture(
    256,
    256,
    (ctx) => {
      for (let y = 0; y < 256; y += 12) {
        const g = ctx.createLinearGradient(0, y, 0, y + 12);
        g.addColorStop(0, '#1d2229');
        g.addColorStop(0.5, '#353d49');
        g.addColorStop(1, '#181c22');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, 256, 12);
      }
    },
    { repeatX: 2, repeatY: 2, anisotropy: maxAniso },
  );

  const dustSprite = makeSoftCircleSprite();

  // Falling rain streaks (used in rain scenes)
  const rainCount = 460;
  const rainPos = new Float32Array(rainCount * 6);
  const rainSeed = new Float32Array(rainCount);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 18;
    const ry = Math.random() * 11;
    const rz = (Math.random() - 0.5) * 18;
    rainSeed[i] = 11 + Math.random() * 4;
    rainPos[i * 6] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.04;
    rainPos[i * 6 + 4] = ry + 0.36;
    rainPos[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xaad0ff,
    transparent: true,
    opacity: 0.38,
  });
  const rainStreaks = new THREE.LineSegments(rainGeo, rainMat);
  scene.add(rainStreaks);

  // Floating dust motes (used in indoor moody light beams)
  const dustCount = 130;
  const dustPos = new Float32Array(dustCount * 3);
  const dustVel = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 7;
    dustPos[i * 3 + 1] = 0.2 + Math.random() * 2.8;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 7;
    dustVel[i * 3] = (Math.random() - 0.5) * 0.14;
    dustVel[i * 3 + 1] = 0.04 + Math.random() * 0.08;
    dustVel[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe6b8,
    size: 0.042,
    map: dustSprite,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  const sharedDisposables: { dispose: () => void }[] = [
    texWood,
    texPlaster,
    texConcrete,
    texWetAsphalt,
    texPuddleRough,
    texCheckerTile,
    texCork,
    texCorrugated,
    dustSprite,
    rainGeo,
    rainMat,
    dustGeo,
    dustMat,
    envRT,
  ];

  const group = new THREE.Group();
  scene.add(group);
  let sceneTextures: THREE.Texture[] = [];
  let propUpdaters: ((bundle: TranslationBundle) => void)[] = [];

  let activeKind = 'room';
  let elapsed = 0;
  let camStart = new THREE.Vector3(0, 1.4, 3);
  let camEnd = new THREE.Vector3(0, 1.4, 2.2);
  let lookStart = new THREE.Vector3(0, 1, 0);
  let lookEnd = new THREE.Vector3(0, 1, 0);
  let fovStart = 50;
  let fovEnd = 46;

  let hazardMesh: THREE.Mesh | null = null;
  let workLamp: THREE.PointLight | null = null;
  let pendantGroup: THREE.Group | null = null;
  let laptopScreen: THREE.Mesh | null = null;
  let washerDrums: THREE.Group[] = [];
  let steamWisps: THREE.Mesh[] = [];
  let puddleRings: THREE.Mesh[] = [];

  const clearGroup = () => {
    while (group.children.length > 0) {
      const ch = group.children[0];
      group.remove(ch);
      ch.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }
    sceneTextures.forEach((t) => t.dispose());
    sceneTextures = [];
    propUpdaters = [];
    hazardMesh = null;
    workLamp = null;
    pendantGroup = null;
    laptopScreen = null;
    washerDrums = [];
    steamWisps = [];
    puddleRings = [];
  };

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    sceneTextures.push(t);
    return t;
  };

  const makeLivePropTexture = (
    w: number,
    h: number,
    drawProp: (ctx: CanvasRenderingContext2D, b: TranslationBundle) => void,
  ): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const tex = trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const redraw = (b: TranslationBundle) => {
      ctx.save();
      drawProp(ctx, b);
      ctx.restore();
      tex.needsUpdate = true;
    };
    redraw(currentBundle);
    propUpdaters.push(redraw);
    return tex;
  };

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    opts?: { cast?: boolean; receive?: boolean; rx?: number; ry?: number; rz?: number; parent?: THREE.Object3D },
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (opts?.rx) m.rotation.x = opts.rx;
    if (opts?.ry) m.rotation.y = opts.ry;
    if (opts?.rz) m.rotation.z = opts.rz;
    m.castShadow = opts?.cast ?? true;
    m.receiveShadow = opts?.receive ?? true;
    (opts?.parent ?? group).add(m);
    return m;
  };

  const addConeBeam = (
    x: number,
    y: number,
    z: number,
    rBottom: number,
    h: number,
    color: number,
    opacity = 0.09,
    rx = 0,
    rz = 0,
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.ConeGeometry(rBottom, h, 24, 1, true), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    group.add(m);
    return m;
  };

  const addShadowKey = (
    color: number,
    intensity: number,
    px: number,
    py: number,
    pz: number,
    tx = 0,
    ty = 1,
    tz = 0,
  ) => {
    const dl = new THREE.DirectionalLight(color, intensity);
    dl.position.set(px, py, pz);
    dl.target.position.set(tx, ty, tz);
    group.add(dl.target);
    if (!isSoftwareGl) {
      dl.castShadow = true;
      dl.shadow.mapSize.set(1024, 1024);
      dl.shadow.camera.near = 0.3;
      dl.shadow.camera.far = 28;
      dl.shadow.camera.left = -7;
      dl.shadow.camera.right = 7;
      dl.shadow.camera.top = 7;
      dl.shadow.camera.bottom = -7;
      dl.shadow.bias = -0.0005;
      dl.shadow.normalBias = 0.02;
    }
    group.add(dl);
    return dl;
  };

  const buildScene = (idx: number) => {
    clearGroup();
    elapsed = 0;
    const kinds = ['room', 'whs', 'chk', 'car', 'env', 'door', 'laundro', 'fly', 'fly', 'phone'];
    activeKind = kinds[Math.max(0, Math.min(kinds.length - 1, idx))];

    rainStreaks.visible = ['room', 'car', 'laundro', 'phone'].includes(activeKind);
    dustPoints.visible = ['room', 'whs', 'chk', 'env', 'door', 'fly'].includes(activeKind);
    (scene.fog as THREE.FogExp2).density = ['car', 'phone', 'whs'].includes(activeKind) ? 0.058 : 0.032;

    if (activeKind === 'room') {
      hemi.color.setHex(0x3a4d70);
      hemi.groundColor.setHex(0x1b130d);
      hemi.intensity = 0.45;
      addShadowKey(0xffcf88, 1.35, 3.5, 4.2, 2.5, 0.4, 0.9, -1.6);

      // Floor + rug + plaster walls + baseboard
      addMesh(
        new THREE.BoxGeometry(8, 0.14, 7),
        new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.58, metalness: 0.04 }),
        0,
        -0.07,
        0,
        { cast: false },
      );
      addMesh(
        new THREE.BoxGeometry(2.6, 0.02, 2.1),
        new THREE.MeshStandardMaterial({ color: 0x2c2422, roughness: 0.95 }),
        -0.2,
        0.01,
        0.2,
        { cast: false },
      );
      const wallMat = new THREE.MeshStandardMaterial({ map: texPlaster, roughness: 0.9 });
      addMesh(new THREE.BoxGeometry(8, 3.8, 0.16), wallMat, 0, 1.9, -2.6, { cast: false });
      addMesh(new THREE.BoxGeometry(0.16, 3.8, 7), wallMat, -3.9, 1.9, 0.5, { cast: false });
      addMesh(
        new THREE.BoxGeometry(8, 0.14, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x191512, roughness: 0.7 }),
        0,
        0.07,
        -2.49,
      );

      // Rainy window frame + glass + bokeh city street lights outside
      addMesh(
        new THREE.PlaneGeometry(1.75, 1.45),
        new THREE.MeshStandardMaterial({ color: 0x060f1e, roughness: 0.15, emissive: 0x081529, emissiveIntensity: 0.9 }),
        -1.35,
        1.88,
        -2.49,
        { cast: false },
      );
      // Warm distant streetlamp bokeh spheres visible beyond window
      for (const [bx, by, col] of [
        [-1.7, 1.55, 0xffa840],
        [-0.95, 1.42, 0x5288ff],
        [-1.3, 1.92, 0xffd078],
      ] as [number, number, number][]) {
        addMesh(
          new THREE.SphereGeometry(0.09, 12, 12),
          new THREE.MeshBasicMaterial({ color: col }),
          bx,
          by,
          -3.1,
          { cast: false, receive: false },
        );
      }
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.65 });
      addMesh(new THREE.BoxGeometry(1.86, 0.07, 0.1), frameMat, -1.35, 2.6, -2.47);
      addMesh(new THREE.BoxGeometry(1.94, 0.08, 0.18), frameMat, -1.35, 1.13, -2.44);
      addMesh(new THREE.BoxGeometry(0.07, 1.48, 0.1), frameMat, -2.23, 1.88, -2.47);
      addMesh(new THREE.BoxGeometry(0.07, 1.48, 0.1), frameMat, -0.47, 1.88, -2.47);
      addMesh(new THREE.BoxGeometry(0.04, 1.44, 0.08), frameMat, -1.35, 1.88, -2.46);
      addMesh(new THREE.BoxGeometry(1.76, 0.04, 0.08), frameMat, -1.35, 1.88, -2.46);

      // Bed with headboard, mattress, folded blanket, pillows
      const darkWood = new THREE.MeshStandardMaterial({ map: texWood, color: 0x5a4232, roughness: 0.6 });
      addMesh(new THREE.BoxGeometry(1.68, 0.24, 2.25), darkWood, -2.15, 0.2, 0.45);
      addMesh(new THREE.BoxGeometry(1.7, 0.92, 0.09), darkWood, -2.15, 0.54, -0.68);
      addMesh(
        new THREE.BoxGeometry(1.56, 0.22, 2.12),
        new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.88 }),
        -2.15,
        0.42,
        0.47,
      );
      addMesh(
        new THREE.BoxGeometry(1.6, 0.18, 1.45),
        new THREE.MeshStandardMaterial({ color: 0x2a394b, roughness: 0.92 }),
        -2.15,
        0.49,
        0.78,
      );
      addMesh(
        new THREE.BoxGeometry(0.65, 0.14, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xd4cfc5, roughness: 0.88 }),
        -2.15,
        0.59,
        -0.36,
        { rx: 0.12 },
      );

      // Study Desk with drawers, laptop, mug, resumes, architect lamp & chair
      addMesh(new THREE.BoxGeometry(2.15, 0.07, 0.95), darkWood, 1.35, 0.76, -1.78);
      addMesh(new THREE.BoxGeometry(0.55, 0.72, 0.88), darkWood, 2.1, 0.36, -1.78);
      addMesh(new THREE.BoxGeometry(0.08, 0.72, 0.85), darkWood, 0.35, 0.36, -1.78);
      // Chair silhouette tucked slightly out
      const chairMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.65 });
      addMesh(new THREE.BoxGeometry(0.52, 0.07, 0.5), chairMat, 1.12, 0.48, -1.06, { ry: 0.26 });
      addMesh(new THREE.BoxGeometry(0.5, 0.58, 0.07), chairMat, 1.05, 0.78, -0.82, { ry: 0.26 });
      addMesh(new THREE.CylinderGeometry(0.03, 0.04, 0.45, 10), chairMat, 1.12, 0.24, -1.06);

      // Detailed Laptop with job-board canvas texture
      const lapTex = makeLivePropTexture(320, 200, (ctx, b) => {
        ctx.fillStyle = '#0c1624';
        ctx.fillRect(0, 0, 320, 200);
        ctx.fillStyle = '#182b44';
        ctx.fillRect(0, 0, 320, 28);
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(b.cinePropJobsHeader, 14, 18, 292);
        ctx.fillStyle = '#334155';
        for (let r = 0; r < 5; r++) {
          ctx.fillRect(18, 44 + r * 28, 284, 18);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(236, 47 + r * 28, 58, 12);
          ctx.fillStyle = '#334155';
        }
      });
      const metalDark = new THREE.MeshStandardMaterial({ color: 0x252a34, roughness: 0.35, metalness: 0.75 });
      addMesh(new THREE.BoxGeometry(0.5, 0.025, 0.34), metalDark, 1.08, 0.81, -1.68);
      addMesh(new THREE.BoxGeometry(0.5, 0.32, 0.022), metalDark, 1.08, 0.96, -1.85, { rx: -0.18 });
      laptopScreen = addMesh(
        new THREE.PlaneGeometry(0.46, 0.28),
        new THREE.MeshStandardMaterial({
          map: lapTex,
          emissiveMap: lapTex,
          emissive: 0x8cc8ff,
          emissiveIntensity: 0.95,
          roughness: 0.2,
        }),
        1.08,
        0.96,
        -1.838,
        { rx: -0.18, cast: false },
      );

      // Resumes stack with visible printed resume sheet + coffee mug + lamp
      const resumeTex = makeLivePropTexture(256, 320, (ctx, b) => {
        ctx.fillStyle = '#f3ede0';
        ctx.fillRect(0, 0, 256, 320);
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 20px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(b.cinePropResume, 24, 44, 208);
        ctx.fillStyle = '#334155';
        ctx.font = '13px monospace';
        ctx.fillText('LUCAS B. REED', 24, 70, 208);
        ctx.fillStyle = '#64748b';
        for (let r = 0; r < 8; r++) {
          ctx.fillRect(24, 96 + r * 22, r % 3 === 0 ? 140 : 204, 8);
        }
      });
      const paperMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.85 });
      addMesh(new THREE.BoxGeometry(0.26, 0.015, 0.33), paperMat, 1.62, 0.8, -1.65, { ry: 0.06, cast: false });
      addMesh(new THREE.BoxGeometry(0.26, 0.015, 0.33), paperMat, 1.63, 0.816, -1.66, { ry: -0.05, cast: false });
      addMesh(new THREE.BoxGeometry(0.26, 0.015, 0.33), paperMat, 1.61, 0.832, -1.65, { ry: 0.09, cast: false });
      addMesh(
        new THREE.PlaneGeometry(0.25, 0.32),
        new THREE.MeshStandardMaterial({
          map: resumeTex,
          emissiveMap: resumeTex,
          emissive: 0xfff5e0,
          emissiveIntensity: 0.32,
          roughness: 0.8,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
        1.61,
        0.842,
        -1.65,
        { rx: -Math.PI / 2, rz: -0.09, cast: false, receive: false },
      );
      addMesh(
        new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14),
        new THREE.MeshStandardMaterial({ color: 0xb43b2c, roughness: 0.35 }),
        0.68,
        0.84,
        -1.58,
      );
      // Warm architect desk lamp
      const brass = new THREE.MeshStandardMaterial({ color: 0x9b7e48, roughness: 0.32, metalness: 0.82 });
      addMesh(new THREE.CylinderGeometry(0.09, 0.1, 0.03, 16), brass, 2.08, 0.81, -1.96);
      addMesh(new THREE.CylinderGeometry(0.015, 0.018, 0.44, 10), brass, 2.08, 1.02, -1.96, { rz: 0.22 });
      addMesh(
        new THREE.ConeGeometry(0.14, 0.18, 18, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x20332b, roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide }),
        1.98,
        1.22,
        -1.92,
        { rz: 0.38 },
      );
      addMesh(
        new THREE.SphereGeometry(0.045, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffe4a8 }),
        1.96,
        1.16,
        -1.91,
        { cast: false, receive: false },
      );
      const l = new THREE.PointLight(0xffbe6b, 4.2, 7.5, 1.6);
      l.position.set(1.94, 1.12, -1.86);
      group.add(l);
      addConeBeam(1.88, 0.96, -1.86, 0.56, 0.62, 0xffcc77, 0.09, 0, 0.22);

      // Framed Electrical Cert with glass sheen
      const certTex = makeLivePropTexture(320, 210, (ctx, b) => {
        ctx.fillStyle = '#e7dec9';
        ctx.fillRect(0, 0, 320, 210);
        ctx.strokeStyle = '#6f5023';
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, 300, 190);
        ctx.fillStyle = '#1f2329';
        ctx.font = 'bold 18px serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.cinePropLicenseTitle, 160, 56, 276);
        ctx.font = 'bold 16px monospace';
        ctx.fillText('LUCAS B. REED', 160, 105, 276);
        ctx.font = '12px monospace';
        ctx.fillText(b.cinePropLicenseSub, 160, 134, 276);
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.arc(160, 168, 16, 0, Math.PI * 2);
        ctx.fill();
      });
      addMesh(new THREE.BoxGeometry(1.02, 0.68, 0.04), darkWood, 1.38, 1.88, -2.51);
      addMesh(
        new THREE.PlaneGeometry(0.92, 0.58),
        new THREE.MeshPhysicalMaterial({
          map: certTex,
          emissiveMap: certTex,
          emissive: 0xfff4dd,
          emissiveIntensity: 0.25,
          roughness: 0.25,
          clearcoat: 0.85,
          clearcoatRoughness: 0.12,
        }),
        1.38,
        1.88,
        -2.482,
        { cast: false, receive: false },
      );

      camStart.set(0.15, 1.48, 2.35);
      camEnd.set(0.68, 1.36, 1.32);
      lookStart.set(0.25, 1.15, -1.7);
      lookEnd.set(0.95, 1.05, -1.72);
      fovStart = 50;
      fovEnd = 43;
    } else if (activeKind === 'whs') {
      hemi.color.setHex(0x526b88);
      hemi.groundColor.setHex(0x141418);
      hemi.intensity = 0.38;
      addShadowKey(0xaec8e8, 1.5, 1.5, 4.4, -0.5, 0, 1.2, -4.5);

      // Concrete warehouse floor + safety stripes
      addMesh(
        new THREE.BoxGeometry(15, 0.14, 18),
        new THREE.MeshStandardMaterial({ map: texConcrete, roughness: 0.65, metalness: 0.08 }),
        0,
        -0.07,
        -2.5,
        { cast: false },
      );
      addMesh(
        new THREE.PlaneGeometry(0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0xb98a1f, roughness: 0.7 }),
        -1.95,
        0.01,
        -2.2,
        { rx: -Math.PI / 2, cast: false },
      );
      addMesh(
        new THREE.PlaneGeometry(0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0xb98a1f, roughness: 0.7 }),
        1.95,
        0.01,
        -2.2,
        { rx: -Math.PI / 2, cast: false },
      );

      // Corrugated shuttered loading bay + steel tracks + padlock chain + CLOSED sign
      addMesh(
        new THREE.BoxGeometry(15, 5.2, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.85 }),
        0,
        2.6,
        -7.2,
        { cast: false },
      );
      addMesh(
        new THREE.BoxGeometry(4.6, 3.6, 0.16),
        new THREE.MeshStandardMaterial({ map: texCorrugated, roughness: 0.42, metalness: 0.72 }),
        0,
        1.8,
        -6.98,
      );
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.4, metalness: 0.8 });
      addMesh(new THREE.BoxGeometry(0.18, 3.8, 0.24), ironMat, -2.35, 1.9, -6.92);
      addMesh(new THREE.BoxGeometry(0.18, 3.8, 0.24), ironMat, 2.35, 1.9, -6.92);
      // Safety bollards
      for (const bxPos of [-2.45, 2.45]) {
        addMesh(
          new THREE.CylinderGeometry(0.11, 0.12, 0.95, 12),
          new THREE.MeshStandardMaterial({ color: 0xd99b18, roughness: 0.5 }),
          bxPos,
          0.48,
          -6.4,
        );
      }
      // Heavy padlock & chain across shutter latch
      addMesh(
        new THREE.TorusGeometry(0.08, 0.022, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0x8b95a5, metalness: 0.9, roughness: 0.25 }),
        0,
        0.58,
        -6.86,
      );
      addMesh(
        new THREE.BoxGeometry(0.14, 0.18, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xc29c46, metalness: 0.85, roughness: 0.3 }),
        0,
        0.47,
        -6.85,
      );

      const closedTex = makeLivePropTexture(320, 120, (ctx, b) => {
        ctx.fillStyle = '#140808';
        ctx.fillRect(0, 0, 320, 120);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, 300, 100);
        ctx.fillStyle = '#ff493d';
        ctx.font = 'bold 50px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.cinePropClosed, 160, 78, 280);
      });
      addMesh(
        new THREE.PlaneGeometry(1.75, 0.66),
        new THREE.MeshStandardMaterial({
          map: closedTex,
          emissiveMap: closedTex,
          emissive: 0xff3b30,
          emissiveIntensity: 0.72,
          roughness: 0.35,
        }),
        0,
        2.35,
        -6.88,
        { cast: false },
      );

      // Multi-tier industrial steel racks & cardboard boxes
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.7, roughness: 0.45 });
      const cardMat = new THREE.MeshStandardMaterial({ color: 0x735334, roughness: 0.88 });
      const palletMat = new THREE.MeshStandardMaterial({ map: texWood, color: 0x5c422a, roughness: 0.85 });
      for (const sx of [-3.1, 3.1]) {
        for (let rz = -5.6; rz <= -0.6; rz += 2.3) {
          for (const ox of [-0.45, 0.45]) {
            for (const oz of [-0.85, 0.85]) {
              addMesh(new THREE.BoxGeometry(0.08, 3.6, 0.08), rackMat, sx + ox, 1.8, rz + oz);
            }
          }
          for (const sy of [1.0, 2.25]) {
            addMesh(new THREE.BoxGeometry(1.05, 0.07, 1.85), rackMat, sx, sy, rz);
            addMesh(new THREE.BoxGeometry(0.95, 0.1, 1.5), palletMat, sx, sy + 0.08, rz);
            addMesh(new THREE.BoxGeometry(0.7, 0.56, 0.72), cardMat, sx, sy + 0.42, rz - 0.32, { ry: 0.08 });
            addMesh(new THREE.BoxGeometry(0.62, 0.48, 0.65), cardMat, sx, sy + 0.38, rz + 0.38, { ry: -0.1 });
          }
        }
      }
      addMesh(new THREE.BoxGeometry(1.1, 0.12, 1.1), palletMat, -0.55, 0.06, -2.5, { ry: 0.25 });

      // Swaying pendant industrial fixture
      pendantGroup = new THREE.Group();
      pendantGroup.position.set(0, 4.4, -2.9);
      addMesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 8), rackMat, 0, -0.55, 0, { parent: pendantGroup });
      addMesh(
        new THREE.ConeGeometry(0.32, 0.22, 18, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x333b44, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide }),
        0,
        -1.15,
        0,
        { parent: pendantGroup },
      );
      addMesh(
        new THREE.SphereGeometry(0.08, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xdff2ff }),
        0,
        -1.22,
        0,
        { cast: false, receive: false, parent: pendantGroup },
      );
      const l = new THREE.PointLight(0xb2d4ff, 5.2, 16, 1.4);
      l.position.set(0, -1.25, 0);
      pendantGroup.add(l);
      group.add(pendantGroup);
      workLamp = l;
      addConeBeam(0, 1.7, -2.9, 2.4, 3.2, 0xa8d4ff, 0.06);

      camStart.set(-0.25, 1.65, 2.9);
      camEnd.set(0.35, 1.52, 0.75);
      lookStart.set(0, 1.35, -5.5);
      lookEnd.set(0, 1.65, -6.5);
      fovStart = 52;
      fovEnd = 44;
    } else if (activeKind === 'chk') {
      hemi.color.setHex(0x6e5538);
      hemi.groundColor.setHex(0x1b120b);
      hemi.intensity = 0.48;
      addShadowKey(0xffdda6, 1.7, 1.2, 2.4, 1.1, 0, 0.06, 0);

      // Rich oak desk + bounced check + pen + torn bank envelope + coffee mug ring
      addMesh(
        new THREE.BoxGeometry(5, 0.14, 4),
        new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.52, metalness: 0.04 }),
        0,
        -0.07,
        0,
        { cast: false },
      );
      const chkTex = makeLivePropTexture(768, 420, (ctx, b) => {
        ctx.fillStyle = '#ebe3cf';
        ctx.fillRect(0, 0, 768, 420);
        ctx.strokeStyle = '#5f7386';
        ctx.lineWidth = 4;
        ctx.strokeRect(20, 20, 728, 380);
        ctx.strokeStyle = 'rgba(95,115,134,0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(28, 28, 712, 364);
        ctx.fillStyle = '#18222d';
        ctx.font = 'bold 25px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(b.cinePropCheckIssuer, 44, 72, 480);
        ctx.font = '15px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(b.cinePropCheckNo, 724, 72, 190);
        ctx.textAlign = 'left';
        ctx.font = '21px monospace';
        ctx.fillText(b.cinePropCheckPayTo, 44, 152, 680);
        ctx.fillText(b.cinePropCheckMemo, 44, 210, 680);
        ctx.fillStyle = '#475569';
        ctx.fillText('|:041200894|:   0004928172||', 44, 365);
        ctx.save();
        ctx.translate(455, 225);
        ctx.rotate(-0.22);
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = 9;
        ctx.strokeRect(-165, -52, 330, 104);
        ctx.fillStyle = '#b91c1c';
        ctx.font = 'bold 48px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.cinePropCheckStamp, 0, 16, 305);
        ctx.restore();
      });
      // Crisp slightly elevated paper sheet + zero shadow acne + subtle emissive ink clarity
      addMesh(
        new THREE.BoxGeometry(1.5, 0.008, 0.8),
        new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.85 }),
        0,
        0.006,
        0,
        { ry: -0.04, cast: false },
      );
      addMesh(
        new THREE.PlaneGeometry(1.48, 0.78),
        new THREE.MeshStandardMaterial({
          map: chkTex,
          emissiveMap: chkTex,
          emissive: 0xfff6e2,
          emissiveIntensity: 0.48,
          roughness: 0.78,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        0,
        0.013,
        0,
        { rx: -Math.PI / 2, rz: -0.04, cast: false, receive: false },
      );
      // Bank pen + torn envelope edge
      addMesh(
        new THREE.CylinderGeometry(0.013, 0.011, 0.32, 12),
        new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.3, metalness: 0.65 }),
        0.64,
        0.022,
        0.24,
        { rx: Math.PI / 2, rz: 0.45 },
      );
      addMesh(
        new THREE.BoxGeometry(0.68, 0.012, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xd8cfbe, roughness: 0.88 }),
        -0.78,
        0.008,
        -0.38,
        { ry: 0.32 },
      );

      const l = new THREE.PointLight(0xffdca0, 4.0, 6.5, 1.4);
      l.position.set(0.45, 1.35, 0.45);
      group.add(l);
      camStart.set(0.06, 1.42, 0.96);
      camEnd.set(0, 1.12, 0.64);
      lookStart.set(0, 0.02, 0.02);
      lookEnd.set(0, 0.02, 0.02);
      fovStart = 48;
      fovEnd = 42;
    } else if (activeKind === 'car') {
      hemi.color.setHex(0x284066);
      hemi.groundColor.setHex(0x0b0e14);
      hemi.intensity = 0.48;
      addShadowKey(0x88b4ff, 1.4, -4.5, 5.5, 3.5, 0, 0.6, 0);

      // Wet rain-slicked road with puddle roughness map
      addMesh(
        new THREE.PlaneGeometry(20, 24),
        new THREE.MeshStandardMaterial({
          map: texWetAsphalt,
          roughnessMap: texPuddleRough,
          roughness: 0.85,
          metalness: 0.25,
          envMapIntensity: 1.4,
        }),
        0,
        0,
        0,
        { rx: -Math.PI / 2, cast: false },
      );
      // Concrete curb & highway dashed line
      addMesh(
        new THREE.BoxGeometry(2.2, 0.14, 22),
        new THREE.MeshStandardMaterial({ map: texConcrete, roughness: 0.85 }),
        -2.9,
        0.07,
        0,
      );
      for (let z = -8; z <= 8; z += 2.6) {
        addMesh(
          new THREE.PlaneGeometry(0.14, 1.2),
          new THREE.MeshStandardMaterial({ color: 0xb69534, roughness: 0.65 }),
          2.2,
          0.01,
          z,
          { rx: -Math.PI / 2, cast: false },
        );
      }

      // Sculpted clearcoat sedan
      const carPaint = new THREE.MeshPhysicalMaterial({
        color: 0x243448,
        metalness: 0.62,
        roughness: 0.26,
        clearcoat: 0.92,
        clearcoatRoughness: 0.1,
      });
      const glassDark = new THREE.MeshPhysicalMaterial({
        color: 0x0b111a,
        metalness: 0.1,
        roughness: 0.08,
        clearcoat: 1.0,
      });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, metalness: 0.92, roughness: 0.2 });
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.86 });

      // Lower chassis + wheel arches + cabin + bumpers
      addMesh(new THREE.BoxGeometry(1.86, 0.56, 4.18), carPaint, 0, 0.55, 0);
      addMesh(new THREE.BoxGeometry(1.62, 0.5, 1.96), carPaint, 0, 1.06, -0.2);
      addMesh(new THREE.PlaneGeometry(1.52, 0.52), glassDark, 0, 1.06, 0.81, { rx: -0.44, cast: false });
      addMesh(new THREE.BoxGeometry(1.9, 0.18, 0.18), chromeMat, 0, 0.34, 2.08);
      addMesh(new THREE.BoxGeometry(1.9, 0.18, 0.18), chromeMat, 0, 0.34, -2.08);
      // Side mirrors
      addMesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), carPaint, -0.96, 0.92, 0.62);
      addMesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), carPaint, 0.96, 0.92, 0.62);
      // Popped open hood exposing engine block & rising radiator steam
      addMesh(new THREE.BoxGeometry(1.72, 0.07, 1.24), carPaint, 0, 1.22, 1.32, { rx: -0.58 });
      addMesh(
        new THREE.BoxGeometry(1.1, 0.36, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x1b1e24, metalness: 0.65, roughness: 0.5 }),
        0,
        0.74,
        1.48,
      );
      for (let s = 0; s < 4; s++) {
        const w = addMesh(
          new THREE.SphereGeometry(0.16 + s * 0.05, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xdbe6f2, transparent: true, opacity: 0.16, depthWrite: false }),
          (s - 1.5) * 0.18,
          1.1 + s * 0.25,
          1.55,
          { cast: false, receive: false },
        );
        steamWisps.push(w);
      }

      // 4 multi-part wheels (tire + alloy hub)
      for (const wx of [-0.94, 0.94]) {
        for (const wz of [-1.25, 1.25]) {
          addMesh(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 20), tireMat, wx, 0.35, wz, { rz: Math.PI / 2 });
          addMesh(new THREE.CylinderGeometry(0.21, 0.21, 0.26, 14), chromeMat, wx, 0.35, wz, { rz: Math.PI / 2 });
        }
      }

      // Headlights & amber hazard flasher
      addMesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.06),
        new THREE.MeshBasicMaterial({ color: 0xfff0c8 }),
        0.68,
        0.65,
        2.09,
        { cast: false },
      );
      addConeBeam(0.68, 0.56, 3.6, 1.15, 3.2, 0xffeeb0, 0.075, -Math.PI / 2);
      hazardMesh = addMesh(
        new THREE.BoxGeometry(0.24, 0.14, 0.07),
        new THREE.MeshBasicMaterial({ color: 0xff8800 }),
        -0.7,
        0.65,
        2.09,
        { cast: false },
      );

      // Streetlamp pole on sidewalk + warm overhead pool
      addMesh(new THREE.CylinderGeometry(0.06, 0.09, 4.5, 10), chromeMat, -2.6, 2.25, -2.2);
      const streetL = new THREE.PointLight(0xffb45c, 4.5, 12, 1.5);
      streetL.position.set(-1.9, 4.3, -2.2);
      group.add(streetL);
      const towLight = new THREE.PointLight(0xff7a00, 3.2, 7.5, 1.6);
      towLight.position.set(-0.72, 0.85, 2.35);
      group.add(towLight);
      workLamp = towLight;

      // Rain splash ripples on road puddles
      for (const [rx, rz] of [
        [1.1, 2.4],
        [-1.3, 3.1],
        [0.4, 3.7],
      ]) {
        const ring = addMesh(
          new THREE.RingGeometry(0.04, 0.06, 16),
          new THREE.MeshBasicMaterial({ color: 0x9bc4f0, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
          rx,
          0.015,
          rz,
          { rx: -Math.PI / 2, cast: false, receive: false },
        );
        puddleRings.push(ring);
      }

      camStart.set(2.55, 1.25, 4.15);
      camEnd.set(1.25, 1.08, 2.85);
      lookStart.set(0, 0.72, 0.6);
      lookEnd.set(-0.15, 0.78, 1.1);
      fovStart = 48;
      fovEnd = 42;
    } else if (activeKind === 'env') {
      hemi.color.setHex(0x5c4832);
      hemi.groundColor.setHex(0x16100b);
      hemi.intensity = 0.42;
      addShadowKey(0xffcf94, 1.55, -0.8, 2.1, 0.9, 0, 0.05, 0);

      addMesh(
        new THREE.BoxGeometry(5, 0.14, 4),
        new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.56 }),
        0,
        -0.07,
        0,
        { cast: false },
      );
      const billTex = makeLivePropTexture(768, 480, (ctx, b) => {
        ctx.fillStyle = '#ede5d4';
        ctx.fillRect(0, 0, 768, 480);
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 768, 66);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(b.cinePropHospHeader, 32, 43, 704);
        ctx.fillStyle = '#1f2937';
        ctx.font = '22px monospace';
        ctx.fillText(b.cinePropHospPatient, 36, 128, 696);
        ctx.fillText(b.cinePropHospCare, 36, 172, 696);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(b.cinePropHospPastDue, 36, 238, 696);
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 7;
        ctx.strokeRect(185, 295, 398, 92);
        ctx.fillStyle = '#b91c1c';
        ctx.font = 'bold 46px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.cinePropHospFinal, 384, 358, 376);
      });
      addMesh(
        new THREE.BoxGeometry(1.2, 0.008, 0.76),
        new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.85 }),
        0,
        0.006,
        0,
        { ry: 0.08, cast: false },
      );
      addMesh(
        new THREE.PlaneGeometry(1.18, 0.74),
        new THREE.MeshStandardMaterial({
          map: billTex,
          emissiveMap: billTex,
          emissive: 0xfff6e2,
          emissiveIntensity: 0.48,
          roughness: 0.78,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
        0,
        0.013,
        0,
        { rx: -Math.PI / 2, rz: 0.08, cast: false, receive: false },
      );
      // Secondary overdue envelope + prescription bottle background prop
      addMesh(
        new THREE.BoxGeometry(0.62, 0.015, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xddd4c2, roughness: 0.9 }),
        -0.78,
        0.008,
        -0.42,
        { ry: -0.25 },
      );
      addMesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.16, 14),
        new THREE.MeshPhysicalMaterial({
          color: 0xa84b14,
          roughness: 0.16,
          clearcoat: 0.9,
          transparent: true,
          opacity: 0.76,
        }),
        0.74,
        0.08,
        -0.38,
      );
      addMesh(
        new THREE.CylinderGeometry(0.062, 0.062, 0.03, 14),
        new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.4 }),
        0.74,
        0.17,
        -0.38,
      );

      const l = new THREE.PointLight(0xffcf95, 3.8, 6.5, 1.4);
      l.position.set(-0.4, 1.35, 0.45);
      group.add(l);
      camStart.set(0.14, 1.3, 0.92);
      camEnd.set(-0.02, 1.02, 0.56);
      lookStart.set(0, 0.02, 0.02);
      lookEnd.set(0, 0.02, 0.03);
      fovStart = 46;
      fovEnd = 40;
    } else if (activeKind === 'door') {
      hemi.color.setHex(0x4a4236);
      hemi.groundColor.setHex(0x16120e);
      hemi.intensity = 0.45;
      addShadowKey(0xffdb9c, 1.45, 1.1, 2.6, 2.2, 0, 1.5, 0);

      // Hallway floor, plaster wall, doorframe, paneled door, brass knob, 3B badge & eviction notice
      addMesh(
        new THREE.BoxGeometry(6, 0.1, 4),
        new THREE.MeshStandardMaterial({ map: texWood, color: 0x453020, roughness: 0.65 }),
        0,
        -0.05,
        1.5,
        { cast: false },
      );
      addMesh(
        new THREE.BoxGeometry(6, 3.6, 0.16),
        new THREE.MeshStandardMaterial({ map: texPlaster, roughness: 0.88 }),
        0,
        1.8,
        -0.12,
        { cast: false },
      );
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x241911, roughness: 0.62 });
      addMesh(new THREE.BoxGeometry(1.36, 2.62, 0.14), frameMat, 0, 1.31, -0.02);
      const doorWood = new THREE.MeshStandardMaterial({ map: texWood, color: 0x5c3a22, roughness: 0.56 });
      addMesh(new THREE.BoxGeometry(1.18, 2.52, 0.16), doorWood, 0, 1.26, 0.02);
      // Recessed door panels
      addMesh(new THREE.BoxGeometry(0.84, 0.82, 0.03), doorWood, 0, 1.88, 0.105);
      addMesh(new THREE.BoxGeometry(0.84, 0.82, 0.03), doorWood, 0, 0.72, 0.105);
      // Brass doorknob + peephole + APT 3B plate
      const brass = new THREE.MeshStandardMaterial({ color: 0xd0a84c, metalness: 0.88, roughness: 0.25 });
      addMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14), brass, 0.44, 1.05, 0.11, { rx: Math.PI / 2 });
      addMesh(new THREE.SphereGeometry(0.045, 14, 14), brass, 0.44, 1.05, 0.16);
      addMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), brass, 0, 1.98, 0.12, { rx: Math.PI / 2 });

      const evictTex = makeLivePropTexture(420, 560, (ctx, b) => {
        ctx.fillStyle = '#f5d22e';
        ctx.fillRect(0, 0, 420, 560);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 8;
        ctx.strokeRect(14, 14, 392, 532);
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(28, 28, 364, 96);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 38px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.cinePropEvictLine1, 210, 72, 344);
        ctx.fillText(b.cinePropEvictLine2, 210, 112, 344);
        ctx.fillStyle = '#111';
        ctx.font = 'bold 23px monospace';
        ctx.fillText(b.cinePropEvictPay, 210, 215, 372);
        ctx.font = 'bold 42px monospace';
        ctx.fillText('$1,450.00', 210, 290, 372);
        ctx.font = '20px monospace';
        ctx.fillText(b.cinePropEvictTenant, 210, 385, 372);
        ctx.fillText(b.cinePropEvictApt, 210, 425, 372);
      });
      addMesh(
        new THREE.BoxGeometry(0.58, 0.76, 0.008),
        new THREE.MeshStandardMaterial({ color: 0xe8c72a, roughness: 0.8 }),
        0,
        1.48,
        0.138,
        { rz: -0.025, cast: false },
      );
      addMesh(
        new THREE.PlaneGeometry(0.56, 0.74),
        new THREE.MeshStandardMaterial({
          map: evictTex,
          emissiveMap: evictTex,
          emissive: 0xfff5cf,
          emissiveIntensity: 0.45,
          roughness: 0.75,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
        0,
        1.48,
        0.145,
        { rz: -0.025, cast: false, receive: false },
      );
      // Masking tape strips holding the notice
      const tapeMat = new THREE.MeshStandardMaterial({ color: 0xe6dec2, roughness: 0.7 });
      addMesh(new THREE.BoxGeometry(0.14, 0.035, 0.006), tapeMat, -0.22, 1.83, 0.149, { rz: 0.65, cast: false });
      addMesh(new THREE.BoxGeometry(0.14, 0.035, 0.006), tapeMat, 0.22, 1.82, 0.149, { rz: -0.58, cast: false });

      const l = new THREE.PointLight(0xffdc88, 3.8, 7.5, 1.5);
      l.position.set(0.45, 2.35, 1.45);
      group.add(l);
      camStart.set(-0.16, 1.52, 2.45);
      camEnd.set(0.0, 1.48, 1.38);
      lookStart.set(0, 1.48, 0.14);
      lookEnd.set(0, 1.48, 0.14);
      fovStart = 48;
      fovEnd = 44;
    } else if (activeKind === 'laundro') {
      hemi.color.setHex(0x88cbe8);
      hemi.groundColor.setHex(0x182026);
      hemi.intensity = 0.56;
      addShadowKey(0xdaf3ff, 1.35, -1.2, 3.6, 1.5, 0.5, 0.9, -2.5);

      // Checkerboard floor + tiled wall
      addMesh(
        new THREE.BoxGeometry(11, 0.14, 9),
        new THREE.MeshStandardMaterial({ map: texCheckerTile, roughness: 0.34, metalness: 0.1 }),
        0,
        -0.07,
        -0.5,
        { cast: false },
      );
      addMesh(
        new THREE.BoxGeometry(11, 3.8, 0.16),
        new THREE.MeshStandardMaterial({ map: texCheckerTile, color: 0x627480, roughness: 0.5 }),
        0,
        1.9,
        -3.55,
        { cast: false },
      );
      const steel = new THREE.MeshStandardMaterial({ color: 0xc8d2dc, metalness: 0.55, roughness: 0.32 });
      const chrome = new THREE.MeshStandardMaterial({ color: 0xe6edf4, metalness: 0.92, roughness: 0.16 });
      const glass = new THREE.MeshPhysicalMaterial({ color: 0x162b3d, roughness: 0.08, clearcoat: 1.0, metalness: 0.2 });

      for (let i = -3.1; i <= 3.1; i += 1.24) {
        addMesh(new THREE.BoxGeometry(1.06, 1.34, 0.94), steel, i, 0.67, -2.92);
        // Control panel header
        addMesh(
          new THREE.BoxGeometry(1.06, 0.22, 0.96),
          new THREE.MeshStandardMaterial({ color: 0x2a3946, roughness: 0.4 }),
          i,
          1.28,
          -2.92,
        );
        // Chrome porthole bezel + glass + spinning inner laundry drum
        addMesh(new THREE.TorusGeometry(0.28, 0.04, 10, 22), chrome, i, 0.72, -2.43);
        addMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 18), glass, i, 0.72, -2.44, { rx: Math.PI / 2 });
        const drumGrp = new THREE.Group();
        drumGrp.position.set(i, 0.72, -2.41);
        addMesh(
          new THREE.BoxGeometry(0.28, 0.14, 0.02),
          new THREE.MeshStandardMaterial({ color: 0x457099, roughness: 0.85 }),
          0.04,
          0.04,
          0,
          { parent: drumGrp, cast: false },
        );
        addMesh(
          new THREE.BoxGeometry(0.2, 0.14, 0.02),
          new THREE.MeshStandardMaterial({ color: 0xd9e4ee, roughness: 0.85 }),
          -0.06,
          -0.05,
          0.005,
          { parent: drumGrp, cast: false },
        );
        group.add(drumGrp);
        washerDrums.push(drumGrp);
      }

      // Folding table + wire basket in foreground
      addMesh(new THREE.BoxGeometry(2.2, 0.08, 0.95), steel, -2.2, 0.86, 0.15);
      addMesh(
        new THREE.BoxGeometry(0.56, 0.34, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x2e4a68, roughness: 0.65 }),
        -2.0,
        1.07,
        0.15,
      );

      // Cool fluorescent ceiling fixtures
      for (const fx of [-1.8, 1.8]) {
        addMesh(
          new THREE.BoxGeometry(2.6, 0.08, 0.3),
          new THREE.MeshBasicMaterial({ color: 0xe6f8ff }),
          fx,
          3.25,
          -1.6,
          { cast: false, receive: false },
        );
        addConeBeam(fx, 1.85, -1.6, 1.8, 2.7, 0xc8f0ff, 0.045);
      }
      const l = new THREE.PointLight(0xd9f4ff, 4.8, 15, 1.4);
      l.position.set(0, 2.95, -1.2);
      group.add(l);

      camStart.set(-1.35, 1.48, 2.45);
      camEnd.set(0.95, 1.42, 0.65);
      lookStart.set(0.2, 1.15, -2.7);
      lookEnd.set(0.9, 1.08, -2.7);
      fovStart = 50;
      fovEnd = 44;
    } else if (activeKind === 'fly') {
      hemi.color.setHex(0x6e5c45);
      hemi.groundColor.setHex(0x1a130b);
      hemi.intensity = 0.46;
      addShadowKey(0xffeac0, 1.5, 0.45, 2.4, 1.7, 0, 1.42, 0);

      // Wood-framed cork bulletin board + layered local flyers + pushpins
      addMesh(
        new THREE.BoxGeometry(4.5, 3.2, 0.14),
        new THREE.MeshStandardMaterial({ map: texPlaster, roughness: 0.9 }),
        0,
        1.45,
        -0.22,
        { cast: false },
      );
      addMesh(
        new THREE.BoxGeometry(3.65, 2.35, 0.14),
        new THREE.MeshStandardMaterial({ map: texWood, color: 0x452f1c, roughness: 0.6 }),
        0,
        1.42,
        -0.1,
      );
      addMesh(
        new THREE.BoxGeometry(3.38, 2.08, 0.12),
        new THREE.MeshStandardMaterial({ map: texCork, roughness: 0.92 }),
        0,
        1.42,
        -0.06,
      );
      // Secondary pinned neighborhood flyers
      addMesh(
        new THREE.BoxGeometry(0.6, 0.72, 0.01),
        new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.85 }),
        -1.08,
        1.56,
        0.006,
        { rz: 0.06 },
      );
      addMesh(
        new THREE.BoxGeometry(0.54, 0.62, 0.01),
        new THREE.MeshStandardMaterial({ color: 0xf1dc99, roughness: 0.85 }),
        1.06,
        1.22,
        0.006,
        { rz: -0.08 },
      );

      const flyerTex = makeLivePropTexture(560, 700, (ctx, b) => {
        ctx.fillStyle = '#f5eed8';
        ctx.fillRect(0, 0, 560, 700);
        ctx.strokeStyle = '#991b1b';
        ctx.lineWidth = 14;
        ctx.strokeRect(18, 18, 524, 664);
        ctx.fillStyle = '#991b1b';
        ctx.font = 'bold 50px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.cinePropHelpWanted, 280, 102, 496);
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 34px serif';
        ctx.fillText(b.signKindergarten, 280, 180, 496);
        ctx.font = '24px monospace';
        ctx.fillText(b.cinePropGuardRole, 280, 250, 496);
        ctx.fillText(b.cinePropStartTonight, 280, 294, 496);
        ctx.fillStyle = '#15803d';
        ctx.font = 'bold 68px monospace';
        ctx.fillText(b.cinePropPerHr, 280, 415, 496);
        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 23px monospace';
        ctx.fillText(b.cinePropNoExp, 280, 505, 496);
        ctx.font = 'bold 26px monospace';
        ctx.fillText(b.cinePropCall, 280, 576, 496);
      });
      // Crisp backing sheet + illuminated main Help Wanted flyer clear of corkboard & side flyers
      addMesh(
        new THREE.BoxGeometry(0.94, 1.16, 0.008),
        new THREE.MeshStandardMaterial({ color: 0xeee6d0, roughness: 0.85 }),
        0,
        1.42,
        0.024,
        { rz: -0.015, cast: false },
      );
      addMesh(
        new THREE.PlaneGeometry(0.92, 1.14),
        new THREE.MeshStandardMaterial({
          map: flyerTex,
          emissiveMap: flyerTex,
          emissive: 0xfff6e0,
          emissiveIntensity: 0.45,
          roughness: 0.78,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
        0,
        1.42,
        0.031,
        { rz: -0.015, cast: false, receive: false },
      );
      // Red & yellow glossy pushpin heads
      addMesh(
        new THREE.SphereGeometry(0.032, 12, 12),
        new THREE.MeshPhysicalMaterial({ color: 0xef4444, roughness: 0.2, clearcoat: 0.8 }),
        0,
        1.94,
        0.052,
      );
      addMesh(
        new THREE.SphereGeometry(0.028, 10, 10),
        new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.25, clearcoat: 0.7 }),
        -1.08,
        1.86,
        0.036,
      );

      const l = new THREE.PointLight(0xffebc2, 3.8, 8, 1.5);
      l.position.set(0.35, 2.05, 1.45);
      group.add(l);
      camStart.set(idx === 7 ? -0.14 : 0, 1.43, idx === 7 ? 2.38 : 1.72);
      camEnd.set(0, idx === 7 ? 1.42 : 1.38, idx === 7 ? 1.76 : 1.34);
      lookStart.set(0, 1.42, 0.03);
      lookEnd.set(0, idx === 7 ? 1.42 : 1.38, 0.03);
      fovStart = idx === 7 ? 48 : 44;
      fovEnd = idx === 7 ? 44 : 40;
    } else if (activeKind === 'phone') {
      hemi.color.setHex(0x283e60);
      hemi.groundColor.setHex(0x0b0e14);
      hemi.intensity = 0.45;
      addShadowKey(0xffc966, 1.4, 1.4, 3.2, 1.8, 0, 1.2, 0);

      // Rain-slicked street + sidewalk + glowing phone booth + Pip's neon sign across the street
      addMesh(
        new THREE.PlaneGeometry(18, 20),
        new THREE.MeshStandardMaterial({
          map: texWetAsphalt,
          roughnessMap: texPuddleRough,
          roughness: 0.82,
          metalness: 0.28,
          envMapIntensity: 1.5,
        }),
        0,
        0,
        -2,
        { rx: -Math.PI / 2, cast: false },
      );
      addMesh(
        new THREE.BoxGeometry(8, 0.14, 3.6),
        new THREE.MeshStandardMaterial({ map: texConcrete, roughness: 0.82 }),
        0,
        0.07,
        0.2,
      );

      // Glass & anodized metal phone booth
      const boothMetal = new THREE.MeshStandardMaterial({ color: 0x1e2633, metalness: 0.78, roughness: 0.34 });
      const boothGlass = new THREE.MeshPhysicalMaterial({
        color: 0x20354a,
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
        clearcoat: 1.0,
      });
      for (const [px, pz] of [
        [-0.54, -0.54],
        [0.54, -0.54],
        [-0.54, 0.54],
        [0.54, 0.54],
      ]) {
        addMesh(new THREE.BoxGeometry(0.08, 2.38, 0.08), boothMetal, px, 1.26, pz);
      }
      addMesh(new THREE.BoxGeometry(1.18, 0.24, 1.18), boothMetal, 0, 2.46, 0);
      addMesh(
        new THREE.BoxGeometry(0.96, 0.14, 1.2),
        new THREE.MeshBasicMaterial({ color: 0xffd27d }),
        0,
        2.46,
        0,
        { cast: false },
      );
      addMesh(new THREE.BoxGeometry(0.02, 2.1, 1.0), boothGlass, -0.54, 1.26, 0, { cast: false });
      addMesh(new THREE.BoxGeometry(0.02, 2.1, 1.0), boothGlass, 0.54, 1.26, 0, { cast: false });
      addMesh(new THREE.BoxGeometry(1.0, 2.1, 0.02), boothGlass, 0, 1.26, -0.54, { cast: false });

      // Payphone steel chassis, keypad, handset & coiled cord
      const steel = new THREE.MeshStandardMaterial({ color: 0x8f9ba8, metalness: 0.86, roughness: 0.26 });
      addMesh(new THREE.BoxGeometry(0.36, 0.52, 0.18), steel, 0, 1.42, -0.4);
      addMesh(new THREE.BoxGeometry(0.16, 0.16, 0.03), new THREE.MeshStandardMaterial({ color: 0x1e242c }), 0.04, 1.44, -0.3);
      // Handset hanging on hook
      addMesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.4 }), -0.13, 1.42, -0.31);
      // Coiled dark cord curve
      const cordPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        cordPts.push(
          new THREE.Vector3(
            -0.13 + Math.sin(t * 14) * 0.018,
            1.3 - t * 0.32,
            -0.3 + Math.cos(t * 14) * 0.018,
          ),
        );
      }
      addMesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 24, 0.008, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.6 }),
        0,
        0,
        0,
      );

      addConeBeam(0, 1.35, 0, 0.9, 2.2, 0xffcc66, 0.085);
      const l = new THREE.PointLight(0xffca63, 4.4, 10, 1.5);
      l.position.set(0, 2.22, 0.05);
      group.add(l);

      // Glowing storefront across street: "PIP'S KINDERGARTEN"
      const neonTex = makeLivePropTexture(420, 120, (ctx, b) => {
        ctx.fillStyle = '#0c111e';
        ctx.fillRect(0, 0, 420, 120);
        ctx.strokeStyle = '#ff9c38';
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, 404, 104);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 32px serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.signKindergarten, 210, 62, 384);
        ctx.fillStyle = '#ff4b3a';
        ctx.font = 'bold 20px monospace';
        ctx.fillText(b.cinePropHiringOpen, 210, 96, 384);
      });
      addMesh(
        new THREE.BoxGeometry(3.1, 0.92, 0.18),
        new THREE.MeshStandardMaterial({
          map: neonTex,
          emissiveMap: neonTex,
          emissive: 0xffb85c,
          emissiveIntensity: 1.15,
          roughness: 0.2,
        }),
        -2.6,
        2.7,
        -6.6,
        { cast: false },
      );

      camStart.set(1.65, 1.42, 3.55);
      camEnd.set(0.76, 1.34, 1.92);
      lookStart.set(-0.2, 1.35, -0.3);
      lookEnd.set(-0.4, 1.45, -1.2);
      fovStart = 48;
      fovEnd = 42;
    }

    camera.fov = fovStart;
    camera.updateProjectionMatrix();
  };

  buildScene(0);

  let raf = 0;
  let lastT = performance.now();
  let disposed = false;
  const curLook = new THREE.Vector3();

  const animate = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    elapsed += dt;

    // Smooth cinematic ease-in-out dolly + rack FOV push + subtle handheld breath
    const rawAlpha = Math.min(1, elapsed / 7.6);
    const alpha = rawAlpha * rawAlpha * (3 - 2 * rawAlpha);
    camera.position.lerpVectors(camStart, camEnd, alpha);
    camera.position.x += Math.sin(elapsed * 0.85) * 0.018;
    camera.position.y += Math.cos(elapsed * 1.2) * 0.014;
    curLook.lerpVectors(lookStart, lookEnd, alpha);
    camera.lookAt(curLook);
    camera.rotation.z = Math.sin(elapsed * 0.65) * 0.0045;

    const targetFov = THREE.MathUtils.lerp(fovStart, fovEnd, alpha);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }

    if (lensPass) {
      lensPass.uniforms.uTime.value = elapsed;
    }

    // Rain streaks update
    if (rainStreaks.visible) {
      const pos = rainGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < rainCount; i++) {
        let y = pos.getY(i * 2) - dt * rainSeed[i];
        if (y < 0) y = 10.5;
        const rx = pos.getX(i * 2);
        const rz = pos.getZ(i * 2);
        pos.setXYZ(i * 2, rx, y, rz);
        pos.setXYZ(i * 2 + 1, rx - 0.04, y + 0.36, rz);
      }
      pos.needsUpdate = true;
    }

    // Floating dust motes drift
    if (dustPoints.visible) {
      const pos = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dustCount; i++) {
        let x = pos.getX(i) + dustVel[i * 3] * dt;
        let y = pos.getY(i) + dustVel[i * 3 + 1] * dt;
        let z = pos.getZ(i) + dustVel[i * 3 + 2] * dt;
        if (y > 3.1) y = 0.25;
        if (Math.abs(x) > 3.6) x = -x * 0.9;
        if (Math.abs(z) > 3.6) z = -z * 0.9;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }

    if (hazardMesh && workLamp) {
      const blink = Math.sin(elapsed * 7.2) > 0;
      hazardMesh.visible = blink;
      workLamp.intensity = blink ? 3.2 : 0.15;
    } else if (workLamp && activeKind === 'whs') {
      const buzz = Math.sin(elapsed * 21) > 0.86 ? 0.52 : 1;
      workLamp.intensity = (4.6 + Math.sin(elapsed * 2.2) * 0.5) * buzz;
    }
    if (pendantGroup) {
      pendantGroup.rotation.z = Math.sin(elapsed * 1.15) * 0.035;
    }
    if (laptopScreen) {
      const mat = laptopScreen.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.88 + Math.sin(elapsed * 6.5) * 0.12;
    }
    if (washerDrums.length > 0) {
      washerDrums.forEach((d, i) => {
        d.rotation.z += dt * (i % 2 === 0 ? 4.8 : 1.1);
      });
    }
    if (steamWisps.length > 0) {
      steamWisps.forEach((w, i) => {
        const phase = (elapsed * 0.55 + i * 0.28) % 1;
        w.position.y = 0.95 + phase * 0.95;
        w.scale.setScalar(0.8 + phase * 1.1);
        (w.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.18;
      });
    }
    if (puddleRings.length > 0) {
      puddleRings.forEach((r, i) => {
        const phase = (elapsed * 1.2 + i * 0.35) % 1;
        r.scale.setScalar(0.5 + phase * 3.5);
        (r.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.42;
      });
    }

    if (composer && !isSoftwareGl) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  };
  raf = requestAnimationFrame(animate);

  const onResize = () => {
    if (disposed) return;
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(w, h);
  };
  window.addEventListener('resize', onResize);

  return {
    setScene: (idx: number) => {
      buildScene(idx);
    },
    setLanguageBundle: (bundle: TranslationBundle) => {
      currentBundle = bundle;
      propUpdaters.forEach((fn) => fn(bundle));
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      clearGroup();
      if (composer) composer.dispose();
      sharedDisposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
