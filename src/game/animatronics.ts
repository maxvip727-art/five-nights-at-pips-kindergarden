import * as THREE from 'three';
import type { MaterialSet } from './textures';
import type { TranslationBundle } from '../i18n/translations';

export type AnimatronicKind = 'P' | 'T' | 'G' | 'B' | 'r' | 'C' | 'O';

export interface LimbRig {
  pivot: THREE.Group;
  lower: THREE.Group;
  vel: number;
}

export interface Animatronic {
  id: number;
  kind: AnimatronicKind;
  root: THREE.Group;
  upperBody: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  arms: LimbRig[];
  legs: LimbRig[];
  eyes: THREE.Object3D[];
  eyelids: THREE.Mesh[];
  halos: THREE.Sprite[];
  extras: {
    tail?: THREE.Group;
    antenna?: THREE.Group;
    crtTex?: THREE.CanvasTexture;
    crtCtx?: CanvasRenderingContext2D;
    chalkTex?: THREE.CanvasTexture;
    chalkCtx?: CanvasRenderingContext2D;
    wires?: THREE.Mesh[];
  };
  home: [number, number, number];
  tp: [number, number, number];
  i: number;
  side: 'L' | 'R';
  lvl: number;
  dt: number;
  hp: number;
  stun: number;
  off: number;
  lie: number;
  fall: number | null;
  rise: number;
  scare: number;
  fled: boolean;
  flank: boolean;
  chase: number;
  hitT: number;
  ph: number;
  nb: number;
  fy: number | null;
  ty0: number | null;
  vx: number;
  vz: number;
  tilt: number;
  tv: number;
  lp: [number, number] | null;
  ls: number;
  fx: number;
}

function makeCRTTexture(): [THREE.CanvasTexture, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return [tex, ctx];
}

function drawTutorFace(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  time: number,
  alert: boolean,
  offline: boolean,
) {
  ctx.fillStyle = offline ? '#050806' : '#081b10';
  ctx.fillRect(0, 0, 256, 192);
  if (offline) {
    tex.needsUpdate = true;
    return;
  }
  // Scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < 192; y += 6) ctx.fillRect(0, y, 256, 2);

  const eyeColor = alert ? '#ff4438' : '#7fe3a0';
  ctx.fillStyle = eyeColor;
  ctx.strokeStyle = eyeColor;

  // Eyes
  const blink = Math.sin(time * 1.4) > 0.96;
  const ey = blink ? 4 : alert ? 30 : 24;
  ctx.fillRect(54, 62 - ey / 2, 42, ey);
  ctx.fillRect(160, 62 - ey / 2, 42, ey);

  // Angry / expressive eyebrows when alerted
  if (alert) {
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(46, 36);
    ctx.lineTo(104, 50);
    ctx.moveTo(210, 36);
    ctx.lineTo(152, 50);
    ctx.stroke();
  }

  // Animated waveform mouth
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let x = 58; x <= 198; x += 10) {
    const wave = Math.sin(x * 0.14 + time * (alert ? 14 : 4)) * (alert ? 14 : 5);
    const y = 136 + wave;
    if (x === 58) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  tex.needsUpdate = true;
}

function drawChalkboard(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  letters = 'A  B  C',
  words = 'BE GOOD',
) {
  ctx.fillStyle = '#183327';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = 'rgba(240,245,235,0.82)';
  ctx.fillStyle = 'rgba(240,245,235,0.88)';
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(letters, 128, 66, 228);
  ctx.font = 'bold 28px "Courier New", monospace';
  ctx.fillText('1 + 2 = 3', 128, 122, 228);
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillText(words, 128, 162, 228);
  tex.needsUpdate = true;
}

function makeChalkboardTexture(
  bundle?: TranslationBundle,
): { tex: THREE.CanvasTexture; ctx: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const x = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  drawChalkboard(
    x,
    tex,
    bundle?.tutorBoardLetters || 'A  B  C',
    bundle?.tutorBoardWords || 'BE GOOD',
  );
  return { tex, ctx: x };
}

export function updateTutorChalkboard(a: Animatronic, bundle: TranslationBundle) {
  if (a.extras.chalkCtx && a.extras.chalkTex) {
    drawChalkboard(a.extras.chalkCtx, a.extras.chalkTex, bundle.tutorBoardLetters, bundle.tutorBoardWords);
  }
}

function makeApronTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#d4b47e';
  x.fillRect(0, 0, 256, 256);
  // Stitches
  x.strokeStyle = '#6b4728';
  x.lineWidth = 3;
  x.setLineDash([8, 6]);
  x.strokeRect(10, 10, 236, 236);
  x.setLineDash([]);
  // Painted craft patches
  x.fillStyle = '#c4352b';
  x.fillRect(36, 54, 62, 62);
  x.fillStyle = '#2f6fb3';
  x.fillRect(148, 72, 66, 66);
  x.fillStyle = '#3a8f4e';
  x.fillRect(86, 152, 74, 66);
  x.fillStyle = '#fff5df';
  x.font = 'bold 32px sans-serif';
  x.textAlign = 'center';
  x.fillText('A', 67, 96);
  x.fillText('B', 181, 117);
  x.fillText('C', 123, 196);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePaddleTailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#332016';
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#1a0e08';
  x.lineWidth = 3;
  for (let i = -128; i < 256; i += 18) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 128, 128);
    x.moveTo(i + 128, 0);
    x.lineTo(i, 128);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAnimatronic(
  id: number,
  kind: AnimatronicKind,
  baseColor: number,
  eyeColor: number,
  hx: number,
  lvl: number,
  mats: MaterialSet,
  ET: { value: number },
  hz = -26.0,
  initialBundle?: TranslationBundle,
): Animatronic {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';

  // Materials
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    map: null,
    bumpMap: mats.furBump,
    bumpScale: kind === 'T' ? 0.08 : 0.42,
    roughness: kind === 'T' ? 0.42 : 0.78,
    metalness: kind === 'T' ? 0.55 : 0.05,
    sheen: kind === 'T' ? 0 : 0.45,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(baseColor).lerp(new THREE.Color(0xffffff), 0.35),
  });

  const darkShellMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseColor).multiplyScalar(0.65),
    bumpMap: mats.furBump,
    bumpScale: 0.3,
    roughness: 0.82,
    metalness: 0.08,
  });

  const endoMetal = new THREE.MeshStandardMaterial({
    color: 0x626870,
    metalness: 0.88,
    roughness: 0.34,
  });

  const darkEndo = new THREE.MeshStandardMaterial({
    color: 0x191a1d,
    metalness: 0.65,
    roughness: 0.55,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8a83b,
    metalness: 0.85,
    roughness: 0.28,
  });

  const ivoryMat = new THREE.MeshStandardMaterial({
    color: 0xe7dec2,
    roughness: 0.35,
  });

  const eyeShader = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(eyeColor) }, t: ET },
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform vec3 c;uniform float t;void main(){gl_FragColor=vec4(c*(0.85+0.35*sin(t*3.5)),1.);}',
  });

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // --- PELVIS & HIP ENDOSKELETON ---
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  root.add(pelvis);

  // Pelvis housing
  addMesh(pelvis, new THREE.CylinderGeometry(0.32, 0.38, 0.28, 18), darkShellMat, 0, 0.04, 0).scale.set(1.15, 1, 0.85);
  // Hip axle & spine pistons
  addMesh(pelvis, new THREE.CylinderGeometry(0.06, 0.06, 0.64, 12), endoMetal, 0, -0.02, 0).rotation.z = Math.PI / 2;
  addMesh(pelvis, new THREE.CylinderGeometry(0.085, 0.095, 0.35, 14), endoMetal, 0, 0.24, 0);

  // --- UPPER BODY (SPINE + TORSO SHELL) ---
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 1.08, 0);
  root.add(upperBody);

  // Tapered sculpted torso using LatheGeometry
  const torsoPts = [
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.42, 0.08),
    new THREE.Vector2(0.49, 0.45),
    new THREE.Vector2(0.45, 0.88),
    new THREE.Vector2(0.32, 1.06),
    new THREE.Vector2(0.11, 1.12),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 28);
  const torsoMesh = addMesh(upperBody, torsoGeo, kind === 'r' ? darkShellMat : shellMat, 0, 0, 0);
  torsoMesh.scale.set(1.06, 1, 0.82);

  // Exposed mechanical neck column + collar ring
  addMesh(upperBody, new THREE.CylinderGeometry(0.085, 0.1, 0.26, 14), endoMetal, 0, 1.18, 0);
  addMesh(upperBody, new THREE.TorusGeometry(0.15, 0.028, 8, 20), darkEndo, 0, 1.12, 0).rotation.x = Math.PI / 2;
  // Neck hydraulic cables
  [-0.08, 0.08].forEach((nx) => {
    addMesh(upperBody, new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8), darkEndo, nx, 1.17, 0.04);
  });

  // --- ARTICULATED LEGS ---
  const legs: LimbRig[] = [-0.23, 0.23].map((lx) => {
    const side = Math.sign(lx);
    const hip = new THREE.Group();
    hip.position.set(lx, 0.9, 0);
    root.add(hip);

    // Hip servo joint
    addMesh(hip, new THREE.SphereGeometry(0.115, 16, 12), endoMetal, 0, 0, 0);
    addMesh(hip, new THREE.CylinderGeometry(0.045, 0.045, 0.42, 10), endoMetal, 0, -0.22, 0);
    // Thigh outer shell
    const thigh = addMesh(hip, new THREE.CylinderGeometry(0.135, 0.115, 0.36, 16), shellMat, 0, -0.22, 0);
    thigh.scale.set(1, 1, 0.95);
    addMesh(hip, new THREE.TorusGeometry(0.118, 0.018, 8, 18), darkEndo, 0, -0.39, 0).rotation.x = Math.PI / 2;

    // Knee hinge
    const knee = new THREE.Group();
    knee.position.set(0, -0.45, 0);
    hip.add(knee);

    addMesh(knee, new THREE.SphereGeometry(0.1, 14, 12), endoMetal, 0, 0, 0);
    addMesh(knee, new THREE.CylinderGeometry(0.04, 0.04, 0.42, 10), endoMetal, 0, -0.2, 0);
    // Shin casing
    if (kind !== 'r' || side < 0) {
      addMesh(knee, new THREE.CylinderGeometry(0.112, 0.092, 0.34, 16), shellMat, 0, -0.2, 0);
    } else {
      // Exposed metal piston shin for Ruined Pip's right leg
      addMesh(knee, new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), brassMat, 0.04, -0.2, 0.03);
    }

    // Species-specific feet
    if (kind === 'P' || kind === 'r') {
      // Wide webbed platypus feet
      const footMat =
        kind === 'r'
          ? endoMetal
          : new THREE.MeshStandardMaterial({ color: 0xd97324, roughness: 0.55 });
      const foot = addMesh(knee, new THREE.BoxGeometry(0.28, 0.06, 0.42), footMat, 0, -0.42, 0.1);
      foot.scale.set(1, 1, 1);
      [-0.08, 0, 0.08].forEach((tx) => {
        addMesh(knee, new THREE.CylinderGeometry(0.028, 0.036, 0.14, 8), footMat, tx, -0.42, 0.33).rotation.x = Math.PI / 2;
      });
    } else if (kind === 'G') {
      // Cloven hooves
      addMesh(knee, new THREE.CylinderGeometry(0.1, 0.12, 0.12, 12), darkEndo, 0, -0.4, 0.04);
      [-0.06, 0.06].forEach((hx2) => {
        addMesh(knee, new THREE.BoxGeometry(0.09, 0.09, 0.22), darkEndo, hx2, -0.42, 0.14);
      });
    } else if (kind === 'T') {
      // Heavy industrial boot feet
      addMesh(knee, new THREE.BoxGeometry(0.24, 0.12, 0.38), darkEndo, 0, -0.4, 0.08);
      addMesh(knee, new THREE.BoxGeometry(0.26, 0.04, 0.4), brassMat, 0, -0.44, 0.08);
    } else if (kind === 'C') {
      // Heavy clawed crocodile feet
      const clawFoot = addMesh(knee, new THREE.BoxGeometry(0.3, 0.1, 0.42), darkShellMat, 0, -0.41, 0.08);
      clawFoot.scale.set(1, 1, 1);
      [-0.09, 0, 0.09].forEach((tx) => {
        const c = addMesh(knee, new THREE.ConeGeometry(0.032, 0.14, 6), ivoryMat, tx, -0.42, 0.34);
        c.rotation.x = Math.PI / 2;
      });
    } else if (kind === 'O') {
      // Golden avian owl talons
      const talonMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.45, metalness: 0.25 });
      [-0.07, 0, 0.07].forEach((tx) => {
        addMesh(knee, new THREE.CylinderGeometry(0.025, 0.02, 0.26, 8), talonMat, tx, -0.41, 0.12).rotation.x = Math.PI / 2;
        const tip = addMesh(knee, new THREE.ConeGeometry(0.024, 0.1, 6), darkEndo, tx, -0.42, 0.28);
        tip.rotation.x = Math.PI / 2;
      });
    } else {
      // Rounded mascot toes
      const foot = addMesh(knee, new THREE.SphereGeometry(0.18, 16, 12), darkShellMat, 0, -0.4, 0.08);
      foot.scale.set(0.82, 0.44, 1.28);
      [-0.08, 0, 0.08].forEach((tx) => {
        addMesh(knee, new THREE.SphereGeometry(0.055, 10, 8), ivoryMat, tx, -0.41, 0.27);
      });
    }

    return { pivot: hip, lower: knee, vel: 0 };
  });

  // --- ARTICULATED ARMS ---
  const arms: LimbRig[] = [-0.54, 0.54].map((ax) => {
    const side = Math.sign(ax);
    const shoulder = new THREE.Group();
    shoulder.position.set(ax, 0.94, 0.04);
    upperBody.add(shoulder);

    // Ball shoulder servo
    addMesh(shoulder, new THREE.SphereGeometry(0.11, 16, 12), endoMetal, 0, 0, 0);
    // Shoulder cap pad
    if (kind !== 'r' || side < 0) {
      const cap = addMesh(shoulder, new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), darkShellMat, 0, 0.02, 0);
      cap.rotation.z = side * -0.4;
    }

    // Upper arm piston & casing
    addMesh(shoulder, new THREE.CylinderGeometry(0.032, 0.032, 0.42, 8), endoMetal, 0, -0.22, 0);
    if (kind === 'T') {
      // Accordion ribbed metal sleeve
      for (let r = 0; r < 5; r++) {
        addMesh(shoulder, new THREE.TorusGeometry(0.08, 0.025, 8, 14), shellMat, 0, -0.11 - r * 0.065, 0).rotation.x = Math.PI / 2;
      }
    } else if (kind !== 'r' || side < 0) {
      addMesh(shoulder, new THREE.CylinderGeometry(0.095, 0.08, 0.36, 16), shellMat, 0, -0.22, 0);
    }

    // Elbow hinge
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.45, 0);
    shoulder.add(elbow);

    addMesh(elbow, new THREE.SphereGeometry(0.088, 14, 12), endoMetal, 0, 0, 0);
    addMesh(elbow, new THREE.CylinderGeometry(0.028, 0.028, 0.36, 8), endoMetal, 0, -0.18, 0);

    if (kind !== 'r' || side < 0) {
      addMesh(elbow, new THREE.CylinderGeometry(0.082, 0.068, 0.3, 14), shellMat, 0, -0.18, 0);
    }

    if (kind === 'O') {
      // Layered owl wing feathers along forearm
      for (let f = 0; f < 4; f++) {
        const feather = addMesh(elbow, new THREE.BoxGeometry(0.05, 0.34 - f * 0.04, 0.16), darkShellMat, side * 0.08, -0.14 - f * 0.04, -0.05 - f * 0.04);
        feather.rotation.z = side * -0.18;
      }
    }

    // Wrist & mechanical hand
    const palmMat = kind === 'r' && side > 0 ? endoMetal : darkShellMat;
    const palm = addMesh(elbow, new THREE.BoxGeometry(0.12, 0.13, 0.08), palmMat, 0, -0.37, 0);
    palm.scale.set(1, 1, 1);

    // 4 articulated fingers
    for (let f = -1; f <= 1; f++) {
      const fMat = kind === 'r' ? endoMetal : darkEndo;
      addMesh(elbow, new THREE.CylinderGeometry(0.017, 0.012, 0.12, 8), fMat, f * 0.038, -0.48, 0.01);
      if (kind === 'r' || kind === 'B' || kind === 'C') {
        // Sharp claw tips
        const claw = addMesh(elbow, new THREE.ConeGeometry(0.013, 0.06, 6), endoMetal, f * 0.038, -0.56, 0.02);
        claw.rotation.x = Math.PI;
      }
    }
    // Thumb
    const thumb = addMesh(elbow, new THREE.CylinderGeometry(0.015, 0.011, 0.09, 6), darkEndo, side * -0.07, -0.42, 0.03);
    thumb.rotation.z = side * 0.5;

    return { pivot: shoulder, lower: elbow, vel: 0 };
  });

  // --- HEAD & JAW ---
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);
  upperBody.add(head);

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.14, 0.04);
  head.add(jaw);

  const eyes: THREE.Object3D[] = [];
  const eyelids: THREE.Mesh[] = [];
  const halos: THREE.Sprite[] = [];
  const extras: Animatronic['extras'] = {};

  // Shared eye builder (returns glowing iris + pupil + eyelid + halo)
  const buildEyes = (yOff: number, zOff: number, spread: number, skipLeft = false, rectPupil = false) => {
    [-spread, spread].forEach((ex, idx) => {
      if (skipLeft && idx === 0) {
        // Dark hollow damaged socket
        addMesh(head, new THREE.SphereGeometry(0.125, 14, 12), darkEndo, ex, yOff, zOff - 0.04);
        addMesh(head, new THREE.TorusGeometry(0.11, 0.022, 8, 18), darkEndo, ex, yOff, zOff + 0.03);
        return;
      }
      // Deep socket rim
      addMesh(head, new THREE.SphereGeometry(0.125, 14, 12), darkEndo, ex, yOff, zOff - 0.03);
      addMesh(head, new THREE.TorusGeometry(0.105, 0.018, 8, 18), darkEndo, ex, yOff, zOff + 0.02);
      // Sclera
      const sclera = addMesh(
        head,
        new THREE.SphereGeometry(0.096, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xf0ece0, emissive: 0x333028, roughness: 0.25 }),
        ex,
        yOff,
        zOff + 0.01,
      );
      eyes.push(sclera);
      // Glowing iris
      const iris = addMesh(head, new THREE.SphereGeometry(0.062, 12, 10), eyeShader, ex, yOff, zOff + 0.062);
      eyes.push(iris);
      // Pupil
      if (rectPupil) {
        const rp = addMesh(head, new THREE.BoxGeometry(0.062, 0.024, 0.03), darkEndo, ex, yOff, zOff + 0.11);
        eyes.push(rp);
      } else {
        const pu = addMesh(head, new THREE.SphereGeometry(0.03, 10, 8), darkEndo, ex, yOff, zOff + 0.105);
        eyes.push(pu);
      }
      // Specular glint
      const glint = addMesh(
        head,
        new THREE.SphereGeometry(0.013, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        ex + 0.02,
        yOff + 0.022,
        zOff + 0.122,
      );
      eyes.push(glint);

      // Articulated eyelid
      const lid = addMesh(
        head,
        new THREE.SphereGeometry(0.108, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
        shellMat,
        ex,
        yOff + 0.005,
        zOff + 0.01,
      );
      lid.rotation.x = 0.55;
      eyelids.push(lid);

      // Brow ridge
      const brow = addMesh(head, new THREE.BoxGeometry(0.18, 0.042, 0.07), darkEndo, ex, yOff + 0.13, zOff + 0.04);
      brow.rotation.z = (idx === 0 ? -1 : 1) * (kind === 'r' ? 0.34 : 0.18);

      // Additive glow halo
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mats.glowSprite,
          color: eyeColor,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      );
      halo.scale.set(0.55, 0.55, 1);
      halo.position.set(ex, yOff, zOff + 0.18);
      head.add(halo);
      halos.push(halo);
    });
  };

  // --- SPECIES-SPECIFIC HEAD & BODY SCULPTING ---
  if (kind === 'P') {
    // PIP THE PLATYPUS
    // Cranium + puffy cheeks
    addMesh(head, new THREE.SphereGeometry(0.35, 28, 20), shellMat, 0, 0.04, 0).scale.set(1.05, 0.96, 1.0);
    [-0.22, 0.22].forEach((cx) => {
      addMesh(head, new THREE.SphereGeometry(0.14, 16, 12), shellMat, cx, -0.08, 0.18);
    });
    buildEyes(0.08, 0.28, 0.145);

    // Sculpted wide curved duck bill (upper) + hinged lower bill (jaw)
    const billMat = new THREE.MeshStandardMaterial({ color: 0xc26e2c, roughness: 0.48, metalness: 0.08 });
    const upperBill = addMesh(head, new THREE.SphereGeometry(0.21, 22, 14), billMat, 0, -0.05, 0.42);
    upperBill.scale.set(1.08, 0.3, 1.38);
    // Nostril slits
    [-0.075, 0.075].forEach((nx) => {
      addMesh(head, new THREE.SphereGeometry(0.02, 8, 6), darkEndo, nx, 0.0, 0.63);
    });
    // Lower bill on jaw
    const lowerBill = addMesh(jaw, new THREE.SphereGeometry(0.185, 20, 12), billMat, 0, -0.02, 0.36);
    lowerBill.scale.set(1.02, 0.22, 1.25);
    // Inner mechanical teeth inside bill
    for (let t = -3; t <= 3; t++) {
      addMesh(jaw, new THREE.ConeGeometry(0.016, 0.045, 5), endoMetal, t * 0.04, 0.03, 0.42);
    }

    // Playful tilted conductor/detective cap
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.72 });
    const cap = new THREE.Group();
    cap.position.set(0.04, 0.36, 0.02);
    cap.rotation.z = -0.12;
    head.add(cap);
    addMesh(cap, new THREE.CylinderGeometry(0.24, 0.28, 0.14, 20), capMat, 0, 0, 0);
    addMesh(cap, new THREE.CylinderGeometry(0.245, 0.245, 0.035, 20), brassMat, 0, -0.04, 0);
    addMesh(cap, new THREE.BoxGeometry(0.32, 0.025, 0.22), darkEndo, 0, -0.05, 0.22);

    // Waistcoat vest + bow tie + brass buttons
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x9b895a, roughness: 0.85, side: THREE.DoubleSide });
    addMesh(upperBody, new THREE.CylinderGeometry(0.455, 0.51, 0.72, 24, 1, true, -1.0, 2.0), vestMat, 0, 0.46, 0.02).scale.set(1.06, 1, 0.82);
    const bowMat = new THREE.MeshStandardMaterial({ color: 0xb82428, roughness: 0.45 });
    addMesh(upperBody, new THREE.BoxGeometry(0.1, 0.09, 0.05), bowMat, 0, 0.98, 0.36);
    [-0.1, 0.1].forEach((bx) => {
      const wing = addMesh(upperBody, new THREE.ConeGeometry(0.075, 0.13, 4), bowMat, bx, 0.98, 0.36);
      wing.rotation.z = bx < 0 ? -Math.PI / 2 : Math.PI / 2;
    });
    [0.72, 0.54, 0.36].forEach((by) => {
      addMesh(upperBody, new THREE.SphereGeometry(0.032, 10, 8), brassMat, 0, by, 0.41);
    });

    // Cross-hatched flat beaver-platypus paddle tail on pelvis
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.04, -0.26);
    pelvis.add(tailGroup);
    extras.tail = tailGroup;
    addMesh(tailGroup, new THREE.CylinderGeometry(0.045, 0.045, 0.25, 8), endoMetal, 0, 0, -0.1).rotation.x = Math.PI / 2;
    const paddleMat = new THREE.MeshStandardMaterial({
      map: makePaddleTailTexture(),
      roughness: 0.72,
    });
    const paddle = addMesh(tailGroup, new THREE.SphereGeometry(0.28, 18, 12), paddleMat, 0, -0.12, -0.45);
    paddle.scale.set(0.62, 0.14, 1.48);
    paddle.rotation.x = 0.28;
  } else if (kind === 'T') {
    // TUTOR-BOT (Retro 1980s CRT Educational Robot)
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x56626a, metalness: 0.45, roughness: 0.4 });
    // CRT Chassis Head
    addMesh(head, new THREE.BoxGeometry(0.76, 0.62, 0.62), shellMat, 0, 0.08, 0);
    addMesh(head, new THREE.BoxGeometry(0.8, 0.66, 0.14), bezelMat, 0, 0.08, 0.26);

    // Recessed glowing CRT screen with live dynamic canvas
    const [crtTex, crtCtx] = makeCRTTexture();
    extras.crtTex = crtTex;
    extras.crtCtx = crtCtx;
    drawTutorFace(crtCtx, crtTex, 0, false, false);
    const crtPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.48),
      new THREE.MeshBasicMaterial({ map: crtTex }),
    );
    crtPlane.position.set(0, 0.08, 0.34);
    head.add(crtPlane);

    // Side tuning dials & speaker grilles
    [-0.41, 0.41].forEach((dx) => {
      addMesh(head, new THREE.CylinderGeometry(0.08, 0.08, 0.08, 14), brassMat, dx, 0.08, 0.05).rotation.z = Math.PI / 2;
      addMesh(head, new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), darkEndo, dx, 0.22, 0.05).rotation.z = Math.PI / 2;
    });

    // Dual spring antennas with glowing red beacon
    const ant = new THREE.Group();
    ant.position.set(0, 0.42, 0);
    head.add(ant);
    extras.antenna = ant;
    addMesh(ant, new THREE.CylinderGeometry(0.022, 0.028, 0.38, 10), endoMetal, 0, 0.18, 0);
    const bulb = addMesh(
      ant,
      new THREE.SphereGeometry(0.068, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff2218, emissiveIntensity: 1.5, roughness: 0.2 }),
      0,
      0.4,
      0,
    );
    eyes.push(bulb);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mats.glowSprite,
        color: 0xff3030,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    halo.scale.set(0.65, 0.65, 1);
    halo.position.set(0, 0.4, 0);
    ant.add(halo);
    halos.push(halo);

    // Chalkboard Chest Plate
    addMesh(upperBody, new THREE.BoxGeometry(0.64, 0.5, 0.06), new THREE.MeshStandardMaterial({ color: 0x6b4523, roughness: 0.7 }), 0, 0.56, 0.38);
    const { tex: chalkTex, ctx: chalkCtx } = makeChalkboardTexture(initialBundle);
    extras.chalkTex = chalkTex;
    extras.chalkCtx = chalkCtx;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(0.54, 0.4),
      new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.85 }),
    );
    board.position.set(0, 0.56, 0.415);
    upperBody.add(board);

    // Brass school bell mounted on right forearm
    const bell = addMesh(arms[1].lower, new THREE.ConeGeometry(0.085, 0.15, 14), brassMat, 0.09, -0.35, 0.06);
    bell.rotation.z = -0.35;
  } else if (kind === 'G') {
    // GIDEON THE GOAT
    addMesh(head, new THREE.SphereGeometry(0.32, 24, 18), shellMat, 0, 0.05, 0).scale.set(0.94, 1.0, 1.04);
    // Elongated goat snout + articulated jaw + goatee beard
    const snout = addMesh(head, new THREE.BoxGeometry(0.24, 0.2, 0.36), shellMat, 0, -0.05, 0.32);
    snout.scale.set(1, 0.9, 1);
    addMesh(head, new THREE.SphereGeometry(0.05, 10, 8), darkEndo, 0, -0.01, 0.5);
    // Rectangular horizontal goat pupils!
    buildEyes(0.1, 0.25, 0.145, false, true);

    addMesh(jaw, new THREE.BoxGeometry(0.2, 0.075, 0.3), shellMat, 0, -0.02, 0.24);
    for (let t = -2; t <= 2; t++) {
      addMesh(jaw, new THREE.BoxGeometry(0.032, 0.048, 0.02), ivoryMat, t * 0.042, 0.035, 0.36);
    }
    // Goatee beard tuft
    const beard = addMesh(jaw, new THREE.ConeGeometry(0.08, 0.24, 6), darkShellMat, 0, -0.15, 0.32);
    beard.rotation.x = Math.PI;

    // Curved segmented ram/goat horns + floppy side ears
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x5c4b37, roughness: 0.65 });
    [-1, 1].forEach((side) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.14, 0.3, 0.04),
        new THREE.Vector3(side * 0.26, 0.5, -0.08),
        new THREE.Vector3(side * 0.34, 0.44, -0.28),
        new THREE.Vector3(side * 0.28, 0.26, -0.34),
      ]);
      addMesh(head, new THREE.TubeGeometry(curve, 14, 0.055, 8, false), hornMat);
      // Ear
      const ear = addMesh(head, new THREE.SphereGeometry(0.14, 14, 10), shellMat, side * 0.38, 0.12, -0.02);
      ear.scale.set(1.25, 0.24, 0.62);
      ear.rotation.z = side * 0.42;
    });

    // Tattered green & tan farm overalls over torso
    const overallMat = new THREE.MeshStandardMaterial({ color: 0x456338, roughness: 0.88, side: THREE.DoubleSide });
    addMesh(upperBody, new THREE.CylinderGeometry(0.45, 0.51, 0.62, 24, 1, true, -1.05, 2.1), overallMat, 0, 0.34, 0.02).scale.set(1.06, 1, 0.83);
    [-0.18, 0.18].forEach((sx) => {
      addMesh(upperBody, new THREE.BoxGeometry(0.1, 0.45, 0.04), overallMat, sx, 0.78, 0.36);
      addMesh(upperBody, new THREE.SphereGeometry(0.032, 8, 8), brassMat, sx, 0.62, 0.39);
    });
  } else if (kind === 'B') {
    // BEATRICE THE BEAVER
    addMesh(head, new THREE.SphereGeometry(0.35, 24, 18), shellMat, 0, 0.04, 0).scale.set(1.08, 0.96, 1.0);
    // Tan cheeks & whisker snout
    const muzMat = new THREE.MeshStandardMaterial({ color: 0xc99c6b, roughness: 0.76 });
    const muz = addMesh(head, new THREE.SphereGeometry(0.17, 16, 12), muzMat, 0, -0.05, 0.3);
    muz.scale.set(1.28, 0.78, 0.95);
    addMesh(head, new THREE.SphereGeometry(0.052, 10, 8), darkEndo, 0, 0.0, 0.45);
    // Iconic prominent buck teeth
    [-0.035, 0.035].forEach((tx) => {
      addMesh(head, new THREE.BoxGeometry(0.055, 0.1, 0.03), ivoryMat, tx, -0.14, 0.42);
    });
    buildEyes(0.1, 0.27, 0.145);

    // Lower jaw
    addMesh(jaw, new THREE.BoxGeometry(0.24, 0.07, 0.26), muzMat, 0, -0.02, 0.22);

    // Round notched ears
    [-0.28, 0.28].forEach((ex) => {
      addMesh(head, new THREE.SphereGeometry(0.11, 12, 10), shellMat, ex, 0.3, -0.02).scale.set(1, 1, 0.45);
      addMesh(head, new THREE.SphereGeometry(0.065, 10, 8), muzMat, ex, 0.3, 0.02).scale.set(1, 1, 0.3);
    });

    // Craft apron with A/B/C stitched patches
    const apronMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.68),
      new THREE.MeshStandardMaterial({ map: makeApronTexture(), roughness: 0.85, side: THREE.DoubleSide }),
    );
    apronMesh.position.set(0, 0.46, 0.4);
    upperBody.add(apronMesh);

    // Wide cross-hatched beaver paddle tail
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.04, -0.26);
    pelvis.add(tailGroup);
    extras.tail = tailGroup;
    const paddleMat = new THREE.MeshStandardMaterial({ map: makePaddleTailTexture(), roughness: 0.72 });
    const tail = addMesh(tailGroup, new THREE.SphereGeometry(0.32, 18, 12), paddleMat, 0, -0.12, -0.44);
    tail.scale.set(0.82, 0.15, 1.38);
    tail.rotation.x = 0.34;
  } else {
    // RUINED PIP (Withered golden-ochre prototype with exposed endo ribcage & single fiery eye)
    addMesh(head, new THREE.SphereGeometry(0.35, 22, 16), shellMat, 0, 0.04, 0).scale.set(1.04, 0.96, 1.0);
    // Cracked inner skull visible
    addMesh(head, new THREE.SphereGeometry(0.28, 16, 12), endoMetal, -0.06, 0.04, -0.02);
    // Missing left eye socket, blazing amber right eye
    buildEyes(0.09, 0.28, 0.145, true);

    // Cracked broken bill
    const brokenBillMat = new THREE.MeshStandardMaterial({ color: 0x9b5a22, roughness: 0.7 });
    const ub = addMesh(head, new THREE.SphereGeometry(0.19, 16, 10), brokenBillMat, 0.02, -0.05, 0.4);
    ub.scale.set(0.95, 0.28, 1.3);
    // Exposed sharp endo teeth on upper & lower jaw
    for (let t = -3; t <= 3; t++) {
      const ut = addMesh(head, new THREE.ConeGeometry(0.017, 0.06, 5), endoMetal, t * 0.042, -0.11, 0.45);
      ut.rotation.x = Math.PI;
    }
    const lb = addMesh(jaw, new THREE.SphereGeometry(0.17, 14, 10), endoMetal, 0, -0.03, 0.34);
    lb.scale.set(0.92, 0.22, 1.2);
    for (let t = -3; t <= 3; t++) {
      addMesh(jaw, new THREE.ConeGeometry(0.018, 0.065, 5), ivoryMat, t * 0.042, 0.03, 0.42);
    }

    // Exposed steel ribcage on chest + glowing core wire
    addMesh(upperBody, new THREE.CylinderGeometry(0.045, 0.045, 0.75, 10), endoMetal, 0, 0.5, 0.36);
    for (let r = 0; r < 4; r++) {
      [-1, 1].forEach((side) => {
        const rib = addMesh(upperBody, new THREE.TorusGeometry(0.22, 0.018, 6, 12, Math.PI * 0.65), endoMetal, side * 0.06, 0.32 + r * 0.13, 0.28);
        rib.rotation.x = Math.PI / 2;
        rib.rotation.z = side > 0 ? -0.3 : 2.3;
      });
    }

    // Dangling frayed copper/red wires
    const wireColors = [0xc4352b, 0x2f6fb3, 0xe8a21b, 0x1a1a1a];
    const wires: THREE.Mesh[] = [];
    for (let w = 0; w < 6; w++) {
      const wm = addMesh(
        upperBody,
        new THREE.CylinderGeometry(0.012, 0.01, 0.42 + (w % 3) * 0.12, 6),
        new THREE.MeshStandardMaterial({ color: wireColors[w % 4], roughness: 0.6 }),
        (w - 2.5) * 0.085,
        0.48,
        0.39,
      );
      wm.rotation.x = 0.2 + (w % 2) * 0.15;
      wm.rotation.z = (w - 2.5) * 0.08;
      wires.push(wm);
    }
    extras.wires = wires;

    // Skeletal paddle tail
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.04, -0.26);
    pelvis.add(tailGroup);
    extras.tail = tailGroup;
    addMesh(tailGroup, new THREE.BoxGeometry(0.24, 0.04, 0.55), endoMetal, 0, -0.08, -0.35).rotation.x = 0.3;
  }

  if (kind === 'C') {
    // CLANCY THE CROCODILE (Playful scaly swamp gator with toothed snout & dorsal scutes)
    addMesh(head, new THREE.BoxGeometry(0.62, 0.42, 0.56), shellMat, 0, 0.05, -0.02);
    // Raised gator eye ridges
    [-0.16, 0.16].forEach((rx) => {
      addMesh(head, new THREE.SphereGeometry(0.12, 12, 10), shellMat, rx, 0.24, 0.16);
    });
    buildEyes(0.18, 0.22, 0.16);

    // Long broad crocodile upper snout + nostrils
    addMesh(head, new THREE.BoxGeometry(0.42, 0.15, 0.56), shellMat, 0, -0.02, 0.44);
    [-0.11, 0.11].forEach((nx) => {
      addMesh(head, new THREE.SphereGeometry(0.032, 8, 6), darkShellMat, nx, 0.07, 0.66);
    });
    // Jagged upper & lower crocodile teeth
    for (let t = -3; t <= 3; t++) {
      const ut = addMesh(head, new THREE.ConeGeometry(0.022, 0.065, 5), ivoryMat, t * 0.055, -0.11, 0.62 - Math.abs(t) * 0.04);
      ut.rotation.x = Math.PI;
      addMesh(jaw, new THREE.ConeGeometry(0.022, 0.065, 5), ivoryMat, t * 0.055, 0.03, 0.55 - Math.abs(t) * 0.04);
    }
    addMesh(jaw, new THREE.BoxGeometry(0.38, 0.09, 0.52), darkShellMat, 0, -0.03, 0.4);

    // Party hat & red bow tie
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xb82820, roughness: 0.6 });
    addMesh(head, new THREE.ConeGeometry(0.17, 0.36, 14), hatMat, 0, 0.44, -0.04);
    addMesh(head, new THREE.SphereGeometry(0.05, 10, 8), brassMat, 0, 0.63, -0.04);
    addMesh(upperBody, new THREE.BoxGeometry(0.12, 0.09, 0.05), hatMat, 0, 0.98, 0.37);

    // Ribbed yellow-green belly plates
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xb6c46a, roughness: 0.72 });
    for (let b = 0; b < 5; b++) {
      addMesh(upperBody, new THREE.BoxGeometry(0.46, 0.13, 0.06), bellyMat, 0, 0.18 + b * 0.16, 0.36);
    }

    // Long segmented crocodile tail with dorsal spikes
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.02, -0.28);
    pelvis.add(tailGroup);
    extras.tail = tailGroup;
    for (let s = 0; s < 5; s++) {
      const r = 0.18 - s * 0.028;
      addMesh(tailGroup, new THREE.BoxGeometry(r * 1.4, r * 1.1, 0.26), shellMat, 0, -0.06 - s * 0.04, -0.18 - s * 0.22);
      addMesh(tailGroup, new THREE.ConeGeometry(0.045, 0.12, 5), darkShellMat, 0, 0.06 - s * 0.04, -0.18 - s * 0.22);
    }
  } else if (kind === 'O') {
    // OONA THE OWL (Storybook nocturnal owl with tufted ear horns, feathered facial disc & hooked beak)
    addMesh(head, new THREE.SphereGeometry(0.37, 24, 18), shellMat, 0, 0.06, 0).scale.set(1.06, 0.94, 0.95);
    // Heart-shaped bright cream facial disc
    const discMat = new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.8 });
    [-0.14, 0.14].forEach((dx) => {
      const d = addMesh(head, new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16), discMat, dx, 0.08, 0.26);
      d.rotation.x = Math.PI / 2;
    });
    buildEyes(0.09, 0.27, 0.145);

    // Feathered ear tufts
    [-0.24, 0.24].forEach((ex) => {
      const tuft = addMesh(head, new THREE.ConeGeometry(0.08, 0.28, 6), darkShellMat, ex, 0.38, 0.04);
      tuft.rotation.z = ex < 0 ? 0.38 : -0.38;
    });

    // Hooked golden beak
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xe09f24, roughness: 0.4, metalness: 0.2 });
    const beak = addMesh(head, new THREE.ConeGeometry(0.09, 0.22, 8), beakMat, 0, -0.02, 0.39);
    beak.rotation.x = Math.PI / 2 + 0.35;
    addMesh(jaw, new THREE.ConeGeometry(0.065, 0.14, 6), beakMat, 0, -0.01, 0.32).rotation.x = Math.PI / 2;

    // Cream feathered chest & crescent moon emblem
    addMesh(upperBody, new THREE.CylinderGeometry(0.42, 0.48, 0.65, 20, 1, true, -0.9, 1.8), discMat, 0, 0.48, 0.04).scale.set(1.04, 1, 0.82);
    const crescent = addMesh(upperBody, new THREE.TorusGeometry(0.12, 0.026, 8, 16, Math.PI * 1.25), brassMat, 0, 0.84, 0.38);
    crescent.rotation.z = -Math.PI * 0.65;
  }

  return {
    id,
    kind,
    root,
    upperBody,
    head,
    jaw,
    arms,
    legs,
    eyes,
    eyelids,
    halos,
    extras,
    home: [hx, 0, hz],
    tp: [hx, 0, hz],
    i: 0,
    side: 'L',
    lvl,
    dt: 0,
    hp: 3,
    stun: 0,
    off: 0,
    lie: 0,
    fall: null,
    rise: 0,
    scare: 0,
    fled: false,
    flank: false,
    chase: 0,
    hitT: 0,
    ph: Math.random() * 6,
    nb: 2 + Math.random() * 3,
    fy: null,
    ty0: null,
    vx: 0,
    vz: 0,
    tilt: 0,
    tv: 0,
    lp: null,
    ls: 0,
    fx: 0,
  };
}

export function animateAnimatronic(
  a: Animatronic,
  dt: number,
  time: number,
  onSparks: (pos: THREE.Vector3) => void,
  onSmoke: (pos: THREE.Vector3) => void,
) {
  const mv = Math.hypot(a.tp[0] - a.root.position.x, a.tp[2] - a.root.position.z);
  const w = Math.min(1, mv * 1.25);
  const stunned = a.stun > 0;
  const down = a.off > 0 || a.lie > 0;

  a.ph += dt * (2.6 + w * 6.2);
  const sw = Math.sin(a.ph);

  // Arms swing with damped spring
  a.arms.forEach((arm, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const goal =
      dir * sw * 0.55 * w +
      Math.sin(time * 1.4 + idx * 2.1) * 0.07 +
      (stunned ? -0.55 : 0) +
      (a.kind === 'r' ? -0.35 : 0);
    const h = Math.min(dt, 0.05);
    arm.vel += ((goal - arm.pivot.rotation.x) * 58 - arm.vel * 6.5) * h;
    arm.pivot.rotation.x += arm.vel * h;
    arm.lower.rotation.x = -(
      0.22 +
      0.52 * Math.max(0, Math.sin(a.ph + idx * Math.PI)) * w +
      (stunned ? 0.5 : 0) +
      (down ? 0.7 : 0) +
      Math.min(1, a.scare) * 1.0
    );
  });

  // Legs stride
  a.legs.forEach((leg, idx) => {
    const dir = idx === 0 ? 1 : -1;
    leg.pivot.rotation.x = dir * sw * 0.58 * w;
    leg.lower.rotation.x =
      0.08 + 0.85 * Math.max(0, Math.sin(a.ph + idx * Math.PI + 1.1)) * w + (down ? 0.65 : 0);
  });

  const onStage =
    Math.abs(a.home[0]) < 5.5 &&
    Math.abs(a.root.position.x - a.home[0]) < 1.1 &&
    a.root.position.z < -24.2;
  const stageLift = onStage ? 0.6 : 0;
  a.root.position.y = stageLift + Math.abs(sw) * 0.055 * w;
  a.root.rotation.x = 0.11 * w + Math.sin(time * 1.6) * 0.02 + (stunned ? 0.3 : 0);
  a.root.rotation.z =
    a.tilt + Math.sin(time * 1.1) * 0.025 + (stunned ? Math.sin(time * 42) * 0.07 : 0);

  // Head creepy twitch / tilt
  a.head.rotation.z =
    (a.kind === 'r' ? 0.22 : 0) +
    Math.sin(time * 0.9 + a.id) * 0.07 +
    (stunned ? Math.sin(time * 34) * 0.16 : 0);
  a.head.rotation.y = Math.sin(time * 0.7 + a.id * 1.7) * 0.14;

  // Tail & antenna idle sway
  if (a.extras.tail) {
    a.extras.tail.rotation.y = Math.sin(time * 2.5 + a.id) * 0.25;
  }
  if (a.extras.antenna) {
    a.extras.antenna.rotation.z = Math.sin(time * 4.5) * 0.12;
  }
  if (a.extras.wires) {
    a.extras.wires.forEach((wm, idx) => {
      wm.rotation.z = (idx - 2.5) * 0.08 + Math.sin(time * 3 + idx) * 0.08;
    });
  }

  // Update Tutor-Bot CRT face
  if (a.extras.crtCtx && a.extras.crtTex) {
    drawTutorFace(a.extras.crtCtx, a.extras.crtTex, time, a.chase > 0 || a.i >= 3 || stunned, a.off > 0);
  }

  // Blinking eyelids
  a.nb -= dt;
  if (a.nb < -0.14) a.nb = 1.6 + Math.random() * 4.2;
  const blinkClosed = a.nb < 0;
  a.eyelids.forEach((lid) => {
    lid.rotation.x = blinkClosed ? 1.5 : a.scare > 0.3 ? 0.25 : 0.55;
  });

  // Flinch from light
  const sc = Math.min(1, a.scare);
  if (sc > 0.28) {
    a.arms.forEach((arm) => {
      arm.pivot.rotation.x = -1.65 * sc;
    });
    a.root.rotation.x += -0.32 * sc;
    a.root.rotation.z += Math.sin(time * 48) * 0.08 * sc;
  }

  // Hit recoil
  if (a.hitT > 0) {
    a.hitT -= dt;
    const q = Math.max(0, a.hitT / 0.45);
    a.root.rotation.x += -0.58 * q;
    a.root.rotation.z += Math.sin(time * 60) * 0.12 * q;
    a.arms.forEach((arm) => {
      arm.pivot.rotation.x += -1.1 * q;
    });
  }

  // Lie / offline fall & spark loop
  if (a.lie > 0) {
    a.lie -= dt;
    if (a.lie <= 0) {
      a.fall = null;
      a.rise = 0.9;
      a.lie = 0;
    }
  }

  if (down) {
    const fallT = (a.fall === null ? 9 : a.fall) + dt;
    a.fall = fallT;
    const fp = Math.min(1, fallT / 0.85);
    const ez = 1 - Math.pow(1 - fp, 3);
    const bn = Math.sin(fp * Math.PI * 2.5) * 0.14 * (1 - fp);
    a.root.rotation.x = -1.45 * ez + bn;
    a.root.rotation.z = Math.sin(fallT * 9) * 0.15 * (1 - fp);
    a.root.position.y = stageLift + 0.28 * ez + Math.abs(bn) * 0.55;
    a.arms.forEach((arm, idx) => {
      arm.pivot.rotation.x = 0.3 * ez + Math.sin(fallT * 22 + idx * 2) * (1 - fp) * 1.2;
    });
    a.legs.forEach((leg, idx) => {
      leg.pivot.rotation.x = Math.sin(fallT * 16 + idx * 3) * 0.5 * (1 - fp) + 0.2 * fp;
    });
    a.fx -= dt;
    if (a.fx <= 0) {
      a.fx = 0.28 + Math.random() * 0.4;
      onSparks(
        new THREE.Vector3(
          a.root.position.x + (Math.random() - 0.5) * 0.6,
          a.root.position.y + 0.4 + Math.random() * 0.5,
          a.root.position.z + (Math.random() - 0.5) * 0.6,
        ),
      );
      if (Math.random() < 0.5) onSmoke(a.root.position);
    }
  }

  if (a.rise > 0) {
    a.rise -= dt;
    const q = Math.max(0, a.rise / 0.9);
    a.root.rotation.x += -1.45 * q;
    a.root.rotation.z += Math.sin(time * 40) * 0.1 * q;
    a.root.position.y += 0.25 * q;
  }

  const eyesOn = a.off <= 0 && !(stunned && Math.random() < 0.35);
  a.eyes.forEach((e) => {
    e.visible = eyesOn;
  });
  a.halos.forEach((h) => {
    h.visible = a.off <= 0;
    (h.material as THREE.SpriteMaterial).opacity = Math.max(
      0.16,
      0.56 + 0.24 * Math.sin(time * 4 + a.lvl) + (stunned ? Math.random() * 0.45 - 0.2 : 0),
    );
  });

  // Jaw articulation
  a.jaw.rotation.x =
    a.off > 0
      ? 0.55
      : Math.pow(Math.max(0, Math.sin(time * 1.15 + a.ph * 0.2)), 6) * 0.38 +
        (stunned ? 0.42 : 0) +
        w * 0.12;
}
