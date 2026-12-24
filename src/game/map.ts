import * as THREE from 'three';
import { createMaterialSet, drawSignTexture, type MaterialSet, type SurfaceKind } from './textures';
import type { TranslationBundle } from '../i18n/translations';

export const HOME_Z = 60;
export const OUTSIDE_Z = 120;

export interface DoorObj {
  mesh: THREE.Mesh;
  bars: THREE.Mesh[];
  closed: boolean;
  btnGroup: THREE.Group;
  btnCap: THREE.Mesh;
  btnHits: THREE.Object3D[];
}

export interface ChoreObj {
  type: 'trash' | 'table' | 'svc' | 'gen' | 'doorL' | 'doorR';
  x: number;
  z: number;
  baseY: number;
  obj: THREE.Object3D | null;
  marker: THREE.Mesh;
  done: boolean;
  rep?: boolean;
  maxed?: boolean;
}

export interface PickupObj {
  mesh: THREE.Mesh;
  baseY: number;
}

export interface CctvCamera extends THREE.PerspectiveCamera {
  camNameKey: keyof TranslationBundle;
  baseYaw: number;
  basePitch: number;
}

export interface HumanRig extends THREE.Group {
  head: THREE.Group;
  arms: THREE.Group[];
  legs: THREE.Group[];
}

export interface WorldRefs {
  mats: MaterialSet;
  doors: Record<'L' | 'R', DoorObj>;
  doorLevels: Record<'L' | 'R', number>;
  hallLights: Record<'L' | 'R', THREE.PointLight>;
  officeLamp: THREE.PointLight;
  diningLight: THREE.PointLight;
  stageLight: THREE.PointLight;
  playLight: THREE.PointLight;
  sunLight: THREE.DirectionalLight;
  fan: THREE.Group;
  carousel: THREE.Group;
  carouselHorses: { group: THREE.Group; baseY: number; phase: number }[];
  clockHand: THREE.Mesh;
  genBar: THREE.Mesh;
  floaterBalls: THREE.Mesh[];
  movingBlocks: THREE.Mesh[];
  chores: ChoreObj[];
  pickups: PickupObj[];
  cams: CctvCamera[];
  lucas: HumanRig;
  lucasTip: THREE.Mesh;
  kids: HumanRig[];
  dayVisitors: HumanRig[];
  entryDoors: { left: THREE.Group; right: THREE.Group };
  signUpdaters: ((t: TranslationBundle) => void)[];
  walk: (x: number, z: number) => boolean;
  applyDoorLevel: (side: 'L' | 'R') => void;
}

function buildHuman(shirt: number, pants: number, hair: number, skinIdx: number): HumanRig {
  const g = new THREE.Group() as HumanRig;
  const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 });
  const skinColors = [0xf1c7a3, 0xc68d67, 0x8d5a3c];
  const skin = skinColors[skinIdx % 3];

  const addPart = (
    geo: THREE.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = g,
  ) => {
    const o = new THREE.Mesh(geo, mat(c));
    o.position.set(x, y, z);
    o.castShadow = true;
    parent.add(o);
    return o;
  };

  g.legs = [-0.11, 0.11].map((lx) => {
    const L = new THREE.Group();
    L.position.set(lx, 0.8, 0);
    g.add(L);
    addPart(new THREE.CylinderGeometry(0.09, 0.07, 0.75, 12), pants, 0, -0.38, 0, L);
    addPart(new THREE.BoxGeometry(0.14, 0.09, 0.27), 0x2b211c, 0, -0.76, -0.05, L);
    return L;
  });

  addPart(new THREE.CylinderGeometry(0.21, 0.17, 0.6, 12), shirt, 0, 1.1, 0).scale.z = 0.65;

  g.arms = [-0.27, 0.27].map((ax) => {
    const A = new THREE.Group();
    A.position.set(ax, 1.34, 0);
    g.add(A);
    addPart(new THREE.CylinderGeometry(0.07, 0.055, 0.3, 10), shirt, 0, -0.14, 0, A);
    addPart(new THREE.CylinderGeometry(0.048, 0.038, 0.3, 10), skin, 0, -0.42, 0, A);
    addPart(new THREE.SphereGeometry(0.06, 10, 8), skin, 0, -0.6, 0, A).scale.set(0.8, 1.2, 0.55);
    return A;
  });

  const H = new THREE.Group();
  H.position.y = 1.62;
  g.head = H;
  g.add(H);
  addPart(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skin, 0, -0.17, 0, H);
  addPart(new THREE.SphereGeometry(0.16, 16, 12), skin, 0, 0, 0, H).scale.y = 1.15;
  addPart(new THREE.SphereGeometry(0.168, 16, 12), hair, 0, 0.04, 0.025, H).scale.set(1, 1.05, 0.98);
  [-0.055, 0.055].forEach((ex) => {
    addPart(new THREE.SphereGeometry(0.025, 8, 8), 0xffffff, ex, 0.015, -0.145, H);
    addPart(new THREE.SphereGeometry(0.013, 6, 6), 0x2a1a10, ex, 0.015, -0.168, H);
  });
  addPart(new THREE.SphereGeometry(0.026, 8, 6), skin, 0, -0.035, -0.16, H);
  addPart(new THREE.BoxGeometry(0.07, 0.012, 0.01), 0x8a3a34, 0, -0.085, -0.148, H);

  return g;
}

export function buildKindergartenWorld(
  scene: THREE.Scene,
  ET: { value: number },
  initialBundle: TranslationBundle,
): WorldRefs {
  const mats = createMaterialSet();
  const signUpdaters: ((t: TranslationBundle) => void)[] = [];

  const getMat = (c: number | SurfaceKind | THREE.Material): THREE.Material => {
    if (typeof c === 'object') return c;
    if (typeof c === 'string') return mats[c];
    return new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 });
  };

  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    matSpec: number | SurfaceKind | THREE.Material,
    castShadow = true,
  ) => {
    const gm = new THREE.BoxGeometry(w, h, d);
    if (typeof matSpec === 'string') {
      const uv = gm.attributes.uv;
      const sz: [number, number][] = [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
      ];
      for (let f = 0; f < 6; f++) {
        for (let i = 0; i < 4; i++) {
          const j = f * 4 + i;
          uv.setXY(j, (uv.getX(j) * sz[f][0]) / 3.0, (uv.getY(j) * sz[f][1]) / 3.0);
        }
      }
    }
    const m = new THREE.Mesh(gm, getMat(matSpec));
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  // Lights
  const officeLamp = new THREE.PointLight(0xffd9a0, 1.4, 12, 1.5);
  officeLamp.position.set(0, 2.7, 0);
  scene.add(officeLamp);

  const diningLight = new THREE.PointLight(0xcfe0ff, 1.1, 32, 1.3);
  diningLight.position.set(0, 3.65, -19.5);
  scene.add(diningLight);

  const stageLight = new THREE.PointLight(0xc878ff, 1.15, 14, 1.4);
  stageLight.position.set(0, 3.4, -24.5);
  scene.add(stageLight);

  const playLight = new THREE.PointLight(0xffb0e0, 0.9, 14, 1.4);
  playLight.position.set(0, 3.3, -18.5);
  scene.add(playLight);

  const kitchenLight = new THREE.PointLight(0xdff2ff, 1.0, 20, 1.4);
  kitchenLight.position.set(23, 3.55, -20);
  const partsLight = new THREE.PointLight(0xffcb82, 0.85, 18, 1.4);
  partsLight.position.set(-23, 3.55, -20);
  const slideRoomLight = new THREE.PointLight(0x9fd6ff, 0.95, 20, 1.4);
  slideRoomLight.position.set(38, 3.55, -20);
  const napRoomLight = new THREE.PointLight(0xffa8d8, 0.9, 20, 1.4);
  napRoomLight.position.set(-38, 3.55, -20);
  scene.add(kitchenLight, partsLight, slideRoomLight, napRoomLight);

  // =========================================================
  // 1. SECURITY OFFICE & WEST/EAST HALLWAYS
  // =========================================================
  box(6, 0.1, 6, 0, -0.05, 0, 'checkerTile', false);
  box(6, 0.1, 6, 0, 3.05, 0, 0x1a1a1e, false);
  box(6, 3, 0.2, 0, 1.5, 3, 'officeWall');

  // Front office wall with wide armored glass observation window
  box(1.5, 3, 0.2, -2.25, 1.5, -3, 'officeWall');
  box(1.5, 3, 0.2, 2.25, 1.5, -3, 'officeWall');
  box(3, 1.0, 0.2, 0, 0.5, -3, 'officeWall');
  box(3, 0.6, 0.2, 0, 2.7, -3, 'officeWall');
  // Mullions & tinted observation glass
  box(0.08, 1.4, 0.14, 0, 1.7, -3, 0x1e2024);
  const obsGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 1.38),
    new THREE.MeshPhysicalMaterial({
      color: 0x9ec5c8,
      transparent: true,
      opacity: 0.18,
      roughness: 0.1,
      metalness: 0.2,
    }),
  );
  obsGlass.position.set(0, 1.7, -3);
  scene.add(obsGlass);

  // Baseboards in office
  box(6, 0.16, 0.06, 0, 0.08, 2.88, 0x1b1612);
  box(6, 0.16, 0.06, 0, 0.08, -2.88, 0x1b1612);

  // North corridor entry room (between office & dining hall)
  box(14, 0.1, 9.4, 0, -0.05, -7.7, 'checkerTile', false);
  box(14, 0.1, 9.4, 0, 3.05, -7.7, 'concrete', false);
  box(3, 1, 1, 0, 0.5, -6, 'wood');
  [-4.5, 4.5].forEach((bx) => box(0.8, 0.5, 3, bx, 0.25, -8, 0x7a3b2a));

  // Security desk with monitors, fan, mug & desk lamp
  box(2.5, 0.9, 0.85, 0, 0.45, -1.5, 'wood');
  box(2.6, 0.06, 0.95, 0, 0.92, -1.5, 0x45301f);
  // Desk fan
  const fan = new THREE.Group();
  fan.position.set(0.75, 1.14, -1.45);
  scene.add(fan);
  const fanStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.2, 10), getMat(0x282c32));
  fanStem.position.set(0, -0.1, 0);
  fan.add(fanStem);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.09), getMat(0x9ca4b0));
    blade.rotation.y = (i * Math.PI * 2) / 3;
    fan.add(blade);
  }
  // Dual glowing CRT monitors on desk
  const crtFrag =
    'uniform float t;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){float n=h(floor(v*vec2(60.,34.))+floor(t*12.));float l=.38+.15*sin(v.y*110.-t*7.)+n*.18;gl_FragColor=vec4(vec3(.12,.82,.38)*l,1.);}';
  const crtMat = new THREE.ShaderMaterial({
    uniforms: { t: ET },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: crtFrag,
  });
  box(0.76, 0.52, 0.34, -0.52, 1.2, -1.6, 0x202428);
  const mon1 = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.42), crtMat);
  mon1.position.set(-0.52, 1.2, -1.42);
  scene.add(mon1);
  box(0.56, 0.42, 0.3, 0.2, 1.15, -1.62, 0x202428).rotation.y = -0.22;
  const mon2 = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), crtMat);
  mon2.position.set(0.16, 1.15, -1.47);
  mon2.rotation.y = -0.22;
  scene.add(mon2);

  // Coffee mug on desk
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 12), getMat(0xd9423a));
  mug.position.set(-1.02, 1.0, -1.35);
  scene.add(mug);

  // Office ceiling fixture
  const officeFix = box(1.3, 0.08, 0.32, 0, 2.95, 0, 0x111111, false);
  officeFix.material = new THREE.MeshBasicMaterial({ color: 0xffe9b8 });

  // Localized "PIP'S KINDERGARTEN" poster on back office wall
  const posterTex = drawSignTexture(null, 280, 340, '#ccb37b', '#3a1c10', [
    { text: initialBundle.signKindergarten, font: 'bold 26px serif', y: 105 },
    { text: '★ 1989 ★', font: 'bold 24px serif', y: 175 },
    { text: initialBundle.signPosterRules, font: 'bold 18px monospace', y: 245 },
  ], '#4a2c1a');
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 1.55),
    new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.75 }),
  );
  poster.position.set(0, 1.82, 2.88);
  poster.rotation.y = Math.PI;
  scene.add(poster);
  signUpdaters.push((t) => {
    drawSignTexture(posterTex, 280, 340, '#ccb37b', '#3a1c10', [
      { text: t.signKindergarten, font: 'bold 24px serif', y: 105 },
      { text: '★ 1989 ★', font: 'bold 24px serif', y: 175 },
      { text: t.signPosterRules, font: 'bold 18px monospace', y: 245 },
    ], '#4a2c1a');
  });

  // Children's drawings pinned on front office wall
  const drawCols = [0xd9423a, 0x2f6fb3, 0x3a8f4e, 0xe8a21b];
  [
    [-0.8, 1.9],
    [0.1, 1.72],
    [0.9, 1.95],
  ].forEach(([qx, qy], i) => {
    const sheet = box(0.7, 0.55, 0.02, qx, qy, -2.88, 0xf3ead2, false);
    sheet.rotation.z = (i - 1) * 0.08;
    const head = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 14),
      new THREE.MeshBasicMaterial({ color: drawCols[(i + 3) % 4] }),
    );
    head.position.set(qx - 0.1, qy + 0.08, -2.86);
    scene.add(head);
  });

  // Backup Generator in back-right office corner
  box(0.95, 1.25, 0.75, 2.3, 0.62, 2.4, 0x3f434a);
  box(0.54, 0.1, 0.54, 2.3, 1.28, 2.4, 0x27292e);
  box(0.76, 0.18, 0.02, 2.3, 1.0, 2.02, 0x111111, false);
  const genBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.12, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x3ddc6a }),
  );
  genBar.geometry.translate(0.35, 0, 0);
  genBar.position.set(1.95, 1.0, 2.0);
  scene.add(genBar);

  // Floating dust motes in office air
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 5.6;
    dustPos[i * 3 + 1] = Math.random() * 2.9;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 5.6;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  scene.add(
    new THREE.Points(
      dustGeo,
      new THREE.ShaderMaterial({
        uniforms: { t: ET },
        transparent: true,
        depthWrite: false,
        vertexShader:
          'uniform float t;void main(){vec3 p=position;p.y=mod(p.y+t*.05,3.);p.x+=sin(t*.3+position.z*3.)*.2;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=13./-m.z;gl_Position=projectionMatrix*m;}',
        fragmentShader:
          'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.95,.8,smoothstep(.5,0.,d)*.32);}',
      }),
    ),
  );

  // Blast Doors + Corridors + Interactive Wall Buttons
  const doors = {} as Record<'L' | 'R', DoorObj>;
  const doorLevels: Record<'L' | 'R', number> = { L: 1, R: 1 };
  const hallLights = {} as Record<'L' | 'R', THREE.PointLight>;

  ([-1, 1] as const).forEach((s) => {
    const k = s < 0 ? 'L' : 'R';
    // Door jamb walls
    box(0.24, 3, 2, s * 3, 1.5, -2, 'officeWall');
    box(0.24, 3, 2, s * 3, 1.5, 2, 'officeWall');
    box(0.24, 0.6, 2, s * 3, 2.7, 0, 'officeWall');
    // Corridor floor & ceiling
    box(5, 0.1, 2.2, s * 5.5, -0.05, 0, 'concrete', false);
    box(2.2, 0.1, 14, s * 8, -0.05, -6, 'concrete', false);
    box(5, 0.1, 2.2, s * 5.5, 3.05, 0, 'concrete', false);
    box(2.2, 0.1, 14, s * 8, 3.05, -6, 'concrete', false);
    // Corridor walls
    box(6, 3, 0.2, s * 6, 1.5, 1, 'officeWall');
    box(4, 3, 0.2, s * 5, 1.5, -1, 'officeWall');
    box(0.2, 3, 14, s * 9, 1.5, -6, 'officeWall');
    box(0.2, 3, 12, s * 7, 1.5, -7, 'officeWall');

    // Blast door mesh with steel material + reinforcement bars
    const doorMesh = box(0.16, 2.7, 2.0, s * 3, 1.35, 0, 'steel');
    const bars = [0, 1, 2, 3, 4].map((bi) => {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.12, 2.08),
        new THREE.MeshStandardMaterial({ color: 0xd9a21b, roughness: 0.45, metalness: 0.45 }),
      );
      b.position.set(0, -1 + bi * 0.5, 0);
      b.visible = false;
      doorMesh.add(b);
      return b;
    });

    // Wall Door Control Panel inside office
    const btnGroup = new THREE.Group();
    btnGroup.position.set(s * 2.78, 1.3, 1.35);
    btnGroup.rotation.y = (-s * Math.PI) / 2;
    scene.add(btnGroup);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.56, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd49d1b, roughness: 0.48, metalness: 0.3 }),
    );
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.1, 24),
      new THREE.MeshStandardMaterial({ color: 0x2e8b34, roughness: 0.4, emissive: 0x104018 }),
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, 0.07, 0.08);

    const signKey = k === 'L' ? 'signDoorQ' : 'signDoorE';
    const dTex = drawSignTexture(null, 256, 80, '#111114', '#ffffff', [
      { text: initialBundle[signKey], font: 'bold 34px monospace', y: 52 },
    ]);
    const lab = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.1),
      new THREE.MeshBasicMaterial({ map: dTex }),
    );
    lab.position.set(0, -0.18, 0.042);
    signUpdaters.push((t) => {
      drawSignTexture(dTex, 256, 80, '#111114', '#ffffff', [
        { text: t[signKey], font: 'bold 34px monospace', y: 52 },
      ]);
    });

    plate.userData.doorSide = k;
    cap.userData.doorSide = k;
    lab.userData.doorSide = k;
    btnGroup.add(plate, cap, lab);

    const hl = new THREE.PointLight(0xdfe8ff, 0, 12, 1.5);
    hl.position.set(s * 5.5, 2.6, -0.2);
    scene.add(hl);
    hallLights[k] = hl;

    doors[k] = {
      mesh: doorMesh,
      bars,
      closed: false,
      btnGroup,
      btnCap: cap,
      btnHits: [plate, cap, lab],
    };
  });

  const applyDoorLevel = (side: 'L' | 'R') => {
    const lvl = doorLevels[side];
    const d = doors[side];
    d.mesh.scale.x = 1 + lvl * 0.45;
    d.bars.forEach((b, idx) => {
      b.visible = lvl > idx;
    });
  };
  applyDoorLevel('L');
  applyDoorLevel('R');

  // =========================================================
  // 2. MAIN HALL, ENTRY DOOR, SHOW STAGE, CAROUSEL, BALL PIT & DECORATIONS
  // =========================================================
  box(30, 0.1, 16, 0, -0.05, -20, 'kidsTile', false);
  box(30, 0.1, 16, 0, 4.05, -20, 'concrete', false);
  // North wall split cleanly around the Double Glass Entry Door at x = 10 (8.6..11.4)
  box(23.6, 4, 0.2, -3.2, 2, -28, 'kidsWall');
  box(3.6, 4, 0.2, 13.2, 2, -28, 'kidsWall');
  box(2.8, 1.3, 0.2, 10, 3.35, -28, 'kidsWall');

  // Architectural Aluminum & Glass Double Entry Doors (x = 8.6..11.4, z = -28)
  const buildEntryDoorLeaf = (hingeX: number, dir: 1 | -1) => {
    const grp = new THREE.Group();
    grp.position.set(hingeX, 0, -28);
    scene.add(grp);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.72, roughness: 0.25 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaad4eb,
      transparent: true,
      opacity: 0.34,
      roughness: 0.08,
      metalness: 0.15,
    });
    const addLeafPart = (geo: THREE.BufferGeometry, mat: THREE.Material, lx: number, ly: number, lz: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(lx, ly, lz);
      grp.add(m);
    };
    const w = 1.34;
    const cx = dir * (w / 2);
    // Top/bottom rails + side stiles + glass pane + push bar
    addLeafPart(new THREE.BoxGeometry(w, 0.22, 0.07), frameMat, cx, 0.11, 0);
    addLeafPart(new THREE.BoxGeometry(w, 0.16, 0.07), frameMat, cx, 2.62, 0);
    addLeafPart(new THREE.BoxGeometry(0.1, 2.7, 0.07), frameMat, dir * 0.05, 1.35, 0);
    addLeafPart(new THREE.BoxGeometry(0.1, 2.7, 0.07), frameMat, dir * (w - 0.05), 1.35, 0);
    addLeafPart(new THREE.PlaneGeometry(w - 0.2, 2.25), glassMat, cx, 1.38, 0);
    addLeafPart(new THREE.CylinderGeometry(0.025, 0.025, w - 0.3, 8), new THREE.MeshStandardMaterial({ color: 0xe6c670, metalness: 0.85, roughness: 0.25 }), cx, 1.1, 0.08);
    grp.children[grp.children.length - 1].rotation.z = Math.PI / 2;
    return grp;
  };
  const entryDoors = {
    left: buildEntryDoorLeaf(8.64, 1),
    right: buildEntryDoorLeaf(11.36, -1),
  };

  // Covered Entry Porch exterior vestibule behind glass doors
  box(4.8, 0.12, 3.6, 10, -0.04, -29.8, 'concrete', false);
  box(4.8, 0.25, 3.6, 10, 3.9, -29.8, 0x2b3648);
  box(0.24, 3.9, 0.24, 7.8, 1.95, -31.3, 0xd8d2c4);
  box(0.24, 3.9, 0.24, 12.2, 1.95, -31.3, 0xd8d2c4);
  // Welcome Floor Mat & Entrance Sign
  box(2.6, 0.02, 1.3, 10, 0.015, -26.9, 0xa82822, false);
  const entTex = drawSignTexture(null, 512, 96, '#143824', '#bbf7d0', [
    { text: initialBundle.signEntrance, font: 'bold 42px monospace', y: 62 },
  ]);
  const entSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.48),
    new THREE.MeshBasicMaterial({ map: entTex }),
  );
  entSign.position.set(10, 3.15, -27.86);
  scene.add(entSign);
  signUpdaters.push((t) => {
    drawSignTexture(entTex, 512, 96, '#143824', '#bbf7d0', [
      { text: t.signEntrance, font: 'bold 42px monospace', y: 62 },
    ]);
  });

  // Welcome Reception Check-In Desk near Entry Door
  box(2.1, 1.0, 0.72, 7.2, 0.5, -26.5, 'wood');
  box(2.2, 0.06, 0.82, 7.2, 1.02, -26.5, 0xf3ead2);
  box(0.36, 0.04, 0.48, 7.4, 1.06, -26.45, 0x234c6e); // Guest sign-in clipboard
  const welTex = drawSignTexture(null, 384, 72, '#2d5742', '#fff4d4', [
    { text: initialBundle.signWelcome, font: 'bold 30px serif', y: 46 },
  ]);
  const welMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.38),
    new THREE.MeshBasicMaterial({ map: welTex }),
  );
  welMesh.position.set(7.2, 0.68, -26.12);
  scene.add(welMesh);
  signUpdaters.push((t) => {
    drawSignTexture(welTex, 384, 72, '#2d5742', '#fff4d4', [
      { text: t.signWelcome, font: 'bold 30px serif', y: 46 },
    ]);
  });

  // Carnival tent roof canopy + string fairy lights
  const tent = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 4, 1, true),
    new THREE.MeshStandardMaterial({ map: mats.circusTent, side: THREE.BackSide, roughness: 0.9 }),
  );
  tent.scale.set(21.2, 6, 11.3);
  tent.position.set(0, 7, -20);
  tent.rotation.y = Math.PI / 4;
  scene.add(tent);

  const fairyColors = [0xffd23f, 0xff4f8b, 0x3fd0ff, 0x7dff6a];
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 36; i++) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 8, 6),
        new THREE.MeshBasicMaterial({ color: fairyColors[i % 4] }),
      );
      bulb.position.set(-14 + i * 0.8, 3.76 - Math.abs(Math.sin(i * 0.6)) * 0.14, r ? -27.4 : -12.6);
      scene.add(bulb);
    }
  }

  // Ceiling steel beams & fluorescent fixtures
  for (let j = 0; j < 4; j++) box(30, 0.18, 0.3, 0, 3.9, -14 - j * 4.2, 0x1c1a18, false);
  for (let j = 0; j < 3; j++) {
    for (let i = -1; i <= 1; i++) {
      const fx = box(2.4, 0.05, 0.4, i * 8, 3.95, -16 - j * 4.5, 0x111111, false);
      fx.material = new THREE.MeshBasicMaterial({ color: 0xffe6b0 });
    }
  }

  // Red carpet runner + Alphabet A-Z banner + Working wall clock
  box(3.2, 0.02, 14, 0, 0.01, -19, 0x6a1f2a, false);
  const abcCanvas = document.createElement('canvas');
  abcCanvas.width = 2048;
  abcCanvas.height = 64;
  const ax = abcCanvas.getContext('2d')!;
  const abcCols = ['#d9423a', '#e8a21b', '#3a8f4e', '#2f6fb3', '#8a4fb0'];
  ax.fillStyle = '#f3ead2';
  ax.fillRect(0, 0, 2048, 64);
  ax.font = 'bold 50px sans-serif';
  ax.textAlign = 'center';
  for (let i = 0; i < 26; i++) {
    ax.fillStyle = abcCols[i % 5];
    ax.fillText(String.fromCharCode(65 + i), 39 + i * 78.5, 50);
  }
  const abcTex = new THREE.CanvasTexture(abcCanvas);
  abcTex.colorSpace = THREE.SRGBColorSpace;
  const abcBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 0.9),
    new THREE.MeshStandardMaterial({ map: abcTex, roughness: 0.8 }),
  );
  abcBanner.position.set(0, 2.55, -27.88);
  scene.add(abcBanner);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0xf3ead2 }),
  );
  clockFace.position.set(0, 3.4, -27.87);
  scene.add(clockFace);
  const clockHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.4, 0.01),
    new THREE.MeshBasicMaterial({ color: 0x111111 }),
  );
  clockHand.geometry.translate(0, 0.2, 0);
  clockHand.position.set(0, 3.4, -27.84);
  scene.add(clockHand);

  // Show Stage with Proscenium Arch, Velvet Pleated Curtains, Stars & Marquee
  box(10.2, 0.6, 3.6, 0, 0.3, -26, 'stageWood');
  box(0.8, 3.6, 0.55, -5.4, 1.8, -27.3, 0x2f6b5a);
  box(0.8, 3.6, 0.55, 5.4, 1.8, -27.3, 0x2f6b5a);
  box(11.6, 0.72, 0.55, 0, 3.55, -27.3, 0xd9a21b);
  box(10.2, 3.0, 0.1, 0, 1.9, -27.65, 0x161836);
  // Velvet pleated side curtains
  [-4.7, 4.7].forEach((cx) => {
    for (let p = 0; p < 5; p++) {
      const pleat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 3.3, 10),
        new THREE.MeshStandardMaterial({ color: 0x8c1b22, roughness: 0.88 }),
      );
      pleat.position.set(cx + (cx < 0 ? p * 0.24 : -p * 0.24), 1.95, -27.35);
      scene.add(pleat);
    }
  });
  for (let i = 0; i < 18; i++) {
    const star = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff2a0 }),
    );
    star.position.set((Math.random() - 0.5) * 9.4, 1.2 + Math.random() * 1.9, -27.58);
    scene.add(star);
  }
  const stageTex = drawSignTexture(null, 512, 64, '#d9a21b', '#2b1a12', [
    { text: initialBundle.signPipsPlayhouse, font: 'bold 42px serif', y: 47 },
  ]);
  const stageSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 0.7),
    new THREE.MeshStandardMaterial({ map: stageTex }),
  );
  stageSign.position.set(0, 3.55, -27.01);
  scene.add(stageSign);
  signUpdaters.push((t) => {
    drawSignTexture(stageTex, 512, 64, '#d9a21b', '#2b1a12', [
      { text: t.signPipsPlayhouse, font: 'bold 42px serif', y: 47 },
    ]);
  });

  // Animated Carousel in Main Hall (0, 0, -18.5)
  const carousel = new THREE.Group();
  carousel.position.set(0, 0, -18.5);
  scene.add(carousel);
  const carouselHorses: WorldRefs['carouselHorses'] = [];
  {
    const addC = (g: THREE.BufferGeometry, c: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
      m.position.set(x, y, z);
      m.castShadow = true;
      carousel.add(m);
      return m;
    };
    addC(new THREE.CylinderGeometry(2.3, 2.45, 0.3, 28), 0x2f6b5a, 0, 0.15, 0);
    addC(new THREE.CylinderGeometry(0.2, 0.22, 3.05, 12), 0xd9a21b, 0, 1.7, 0);
    addC(new THREE.ConeGeometry(2.65, 0.95, 14), 0xb82c24, 0, 3.3, 0);
    addC(new THREE.SphereGeometry(0.22, 10, 8), 0xe8b93a, 0, 3.85, 0);
    const horseCols = [0xd9423a, 0x2f6fb3, 0x3a8f4e, 0xe8a21b, 0x8a4fb0, 0xff8aa8];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const hx = Math.cos(ang) * 1.65;
      const hz = Math.sin(ang) * 1.65;
      addC(new THREE.CylinderGeometry(0.04, 0.04, 2.65, 8), 0xd9a21b, hx, 1.6, hz);
      const hg = new THREE.Group();
      hg.position.set(hx, 1.05, hz);
      hg.rotation.y = -ang;
      carousel.add(hg);
      const hMat = new THREE.MeshStandardMaterial({ color: horseCols[i], roughness: 0.45 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.85), hMat);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.4, 0.24), hMat);
      neck.position.set(0, 0.26, 0.3);
      neck.rotation.x = 0.25;
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.36), hMat);
      hd.position.set(0, 0.46, 0.42);
      hg.add(body, neck, hd);
      carouselHorses.push({ group: hg, baseY: 1.05, phase: i * 1.05 });
    }
  }
  [3.4, 2.9].forEach((r, i) => {
    const rg = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 0.012, 32),
      new THREE.MeshStandardMaterial({ color: [0xe8a21b, 0x2f6fb3][i], roughness: 0.9 }),
    );
    rg.position.set(0, 0.03 + i * 0.004, -18.5);
    scene.add(rg);
  });

  // Ball Pit (12.2, -13.8)
  box(4.4, 0.6, 2.6, 12.2, 0.3, -13.8, 0xb83028);
  {
    const ballInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.2, 8, 6),
      new THREE.MeshStandardMaterial({ roughness: 0.35 }),
      130,
    );
    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();
    for (let i = 0; i < 130; i++) {
      dummy.position.set(
        12.2 + (Math.random() - 0.5) * 4.0,
        0.65 + Math.random() * 0.12,
        -13.8 + (Math.random() - 0.5) * 2.2,
      );
      dummy.updateMatrix();
      ballInst.setMatrixAt(i, dummy.matrix);
      ballInst.setColorAt(i, tmpCol.setHex(fairyColors[i % 4]));
    }
    ballInst.instanceMatrix.needsUpdate = true;
    if (ballInst.instanceColor) ballInst.instanceColor.needsUpdate = true;
    scene.add(ballInst);
  }

  // Pillars + Arcade Cabinets + Story Time Sign + Floating Toy Spheres
  const pillars: [number, number][] = [
    [-5.5, -13.5],
    [5.5, -13.5],
    [-13, -14],
    [13, -14],
    [-6.5, -24],
    [6.5, -24],
    [-1.2, -18.5],
    [0, -18.5],
    [1.2, -18.5],
    [11.2, -13.8],
    [13.2, -13.8],
  ];
  pillars.slice(0, 6).forEach(([px, pz]) => {
    const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 4, 14), getMat('officeWall'));
    colMesh.position.set(px, 2, pz);
    colMesh.castShadow = true;
    scene.add(colMesh);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.04, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xffc21b }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, 1.2, pz);
    scene.add(ring);
  });

  // 4 Arcade Cabinets on West Wall
  [-14, -16.2, -18.4, -20.6].forEach((az, i) => {
    box(0.9, 2.1, 1.1, -14.4, 1.05, az, 0x1a2a55);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.6),
      new THREE.ShaderMaterial({
        uniforms: { t: ET, k: { value: i } },
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'uniform float t,k;varying vec2 v;void main(){float b=step(.5,fract(sin(floor(v.x*8.+t*2.)*12.9+k+floor(v.y*8.))*43758.5));gl_FragColor=vec4(mix(vec3(.1,.2,.8),vec3(1.,.3,.7),b)*(.6+.2*sin(t*5.+k)),1.);}',
      }),
    );
    scr.position.set(-13.93, 1.4, az);
    scr.rotation.y = Math.PI / 2;
    scene.add(scr);
  });

  // Story Time Sign
  const storySignTex = drawSignTexture(null, 512, 96, '#c4562a', '#ffe38a', [
    { text: initialBundle.signStoryTime, font: 'bold 48px serif', y: 65 },
  ]);
  const storySignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 1.7),
    new THREE.MeshStandardMaterial({ map: storySignTex }),
  );
  storySignMesh.position.set(14.85, 3.3, -19);
  storySignMesh.rotation.y = -Math.PI / 2;
  scene.add(storySignMesh);
  signUpdaters.push((t) => {
    drawSignTexture(storySignTex, 512, 96, '#c4562a', '#ffe38a', [
      { text: t.signStoryTime, font: 'bold 48px serif', y: 65 },
    ]);
  });

  // 9 Floating toy balloons / spheres
  const floaterBalls: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 10),
      new THREE.MeshStandardMaterial({
        color: fairyColors[i % 4],
        emissive: fairyColors[i % 4],
        emissiveIntensity: 0.16,
        roughness: 0.3,
      }),
    );
    b.position.set(8.8 + Math.sin(i * 2.3) * 1.2, 2.4 + Math.sin(i * 2) * 0.4, -19 + Math.cos(i * 2.3) * 1.2);
    b.userData.baseY = b.position.y;
    scene.add(b);
    floaterBalls.push(b);
  }

  // Conveyor-belt toy blocks on left/right display tables
  const conveyorBoxes: [number, number, number, number][] = [
    [6.2, 7.8, -22.4, -15],
    [-7.8, -6.2, -22.4, -15],
  ];
  const movingBlocks: THREE.Mesh[] = [];
  [-7, 7].forEach((bx, ci) => {
    box(1.6, 0.55, 7.4, bx, 0.275, -18.7, 0x2a2d33);
    const belt = box(1.5, 0.04, 7.3, bx, 0.57, -18.7, 0x111111, false);
    belt.material = new THREE.ShaderMaterial({
      uniforms: { t: ET },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float t;varying vec2 v;void main(){float s=step(.5,fract(v.y*16.+t*1.5));gl_FragColor=vec4((.5+.5*cos(6.28*(v.x*1.5+vec3(0.,.33,.67))))*(.75+.15*s),1.);}',
    });
    for (let i = 0; i < 5; i++) {
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.3, 0.3),
        new THREE.MeshStandardMaterial({
          color: [0xd9a21b, 0x2f6fb3, 0xb3262a, 0x3a8f4e, 0x6a3fa0][i],
          roughness: 0.5,
        }),
      );
      blk.userData = { o: i * 1.5, s: ci ? -1 : 1 };
      blk.position.set(bx, 0.74, -18.7);
      scene.add(blk);
      movingBlocks.push(blk);
    }
  });

  // Tables (Classroom Nook & Snack Corner)
  const tableLocs: [number, number][] = [
    [-10.5, -15.5],
    [-10.5, -20.5],
    [10.5, -17],
    [10.5, -22.5],
    [-4.8, -14.3],
  ];
  const tableGroups: THREE.Group[] = [];
  tableLocs.forEach(([tx, tz], n) => {
    const T = new THREE.Group();
    T.position.set(tx, 0, tz);
    T.rotation.y = n % 2 ? Math.PI / 2 : 0;
    T.scale.set(0.85, 0.72, 0.85);
    scene.add(T);
    tableGroups.push(T);

    const clothColor = drawCols[n % 4];
    const addT = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.castShadow = true;
      T.add(o);
      return o;
    };
    addT(new THREE.BoxGeometry(2.4, 0.07, 1.2), mats.wood, 0, 0.88, 0);
    // Child runner cloth (index 1, emissive highlights on chore finish)
    addT(
      new THREE.BoxGeometry(2.4, 0.02, 0.5),
      new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.7 }),
      0,
      0.92,
      0,
    );
    [
      [-1.05, -0.5],
      [1.05, -0.5],
      [-1.05, 0.5],
      [1.05, 0.5],
    ].forEach(([lx, lz]) => {
      addT(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 10), getMat(0x3a2a1a), lx, 0.42, lz);
    });
    for (let i = 0; i < 4; i++) {
      const px = -0.8 + i * 0.53;
      const side = i % 2 ? 1 : -1;
      addT(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 12), getMat(0xeeeeee), px, 0.94, 0.38 * side);
      addT(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10), getMat(clothColor), px + 0.15, 0.98, -0.3 * side);
    }
    [
      [-0.6, 0.95],
      [0.6, 0.95],
      [-0.6, -0.95],
      [0.6, -0.95],
    ].forEach(([qx, qz]) => {
      const s = qz > 0 ? 1 : -1;
      addT(new THREE.BoxGeometry(0.45, 0.05, 0.45), getMat(0x7a3b2a), qx, 0.5, qz);
      addT(new THREE.BoxGeometry(0.45, 0.5, 0.05), getMat(0x7a3b2a), qx, 0.78, qz + s * 0.2);
      addT(new THREE.BoxGeometry(0.05, 0.5, 0.05), getMat(0x2a2a2a), qx - 0.18, 0.25, qz - 0.18);
      addT(new THREE.BoxGeometry(0.05, 0.5, 0.05), getMat(0x2a2a2a), qx + 0.18, 0.25, qz + 0.18);
    });
  });

  // Normal Interior Kindergarten Decorations (plants, coat cubbies & backpacks, bookshelves, easels, pennants)
  const addPottedPlant = (px: number, pz: number, scale = 1) => {
    const p = new THREE.Group();
    p.position.set(px, 0, pz);
    p.scale.setScalar(scale);
    scene.add(p);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12),
      getMat(0x9b5434),
    );
    pot.position.y = 0.21;
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 10), getMat(0x2a1c12));
    soil.position.y = 0.41;
    p.add(pot, soil);
    const leafMat = getMat(0x3b7a38);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.03), leafMat);
      frond.position.set(Math.cos(ang) * 0.12, 0.65, Math.sin(ang) * 0.12);
      frond.rotation.y = -ang;
      frond.rotation.z = -0.35;
      p.add(frond);
    }
  };
  [
    [12.1, -27.2],
    [8.2, -27.2],
    [-14.1, -27.2],
    [14.1, -13.1],
    [-2.1, 2.2],
    [-42.8, -13.2],
  ].forEach(([px, pz]) => addPottedPlant(px, pz));

  // Kids' Coat Cubbies & Colorful Backpacks along Main Hall West Wall (x = -14.6)
  box(0.55, 1.55, 3.6, -14.6, 0.78, -17.5, 'wood');
  for (let c = 0; c < 4; c++) {
    const bz = -18.8 + c * 0.85;
    box(0.05, 1.4, 0.05, -14.32, 0.78, bz - 0.35, 0x5c3c22);
    box(0.22, 0.34, 0.28, -14.42, 0.42, bz, [0xd9423a, 0x2f6fb3, 0xe8a21b, 0x3a8f4e][c], false);
  }

  // Storybook Bookshelves along South / Classroom Walls
  const addBookshelf = (bx: number, bz: number, rotY = 0) => {
    const sh = new THREE.Group();
    sh.position.set(bx, 0, bz);
    sh.rotation.y = rotY;
    scene.add(sh);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.6, 0.42), mats.wood);
    frame.position.y = 0.8;
    sh.add(frame);
    const bCols = [0xd9423a, 0x2f6fb3, 0x3a8f4e, 0xe8a21b, 0x8a4fb0];
    for (let row = 0; row < 2; row++) {
      for (let b = 0; b < 7; b++) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.34, 0.26),
          getMat(bCols[(row * 3 + b) % 5]),
        );
        bk.position.set(-0.66 + b * 0.21, 0.56 + row * 0.55, 0.16);
        sh.add(bk);
      }
    }
  };
  addBookshelf(-11.8, -12.45, 0);
  addBookshelf(3.4, -12.45, Math.PI);
  addBookshelf(34.5, -27.4, 0);

  // Kids Painting Easels in Main Hall
  [
    [13.4, -17.6, -0.4],
    [13.4, -20.2, -0.2],
  ].forEach(([ex, ez, er], i) => {
    const es = new THREE.Group();
    es.position.set(ex, 0, ez);
    es.rotation.y = er;
    scene.add(es);
    const legA = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, 0.06), mats.wood);
    legA.position.set(-0.28, 0.7, 0.12);
    legA.rotation.x = -0.15;
    const legB = legA.clone();
    legB.position.x = 0.28;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.05), mats.wood);
    board.position.set(0, 1.05, 0);
    const canvasMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.58),
      getMat(0xf7f2e4),
    );
    canvasMesh.position.set(0, 1.05, 0.032);
    const artDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 12),
      getMat(i === 0 ? 0xf59e0b : 0x3b82f6),
    );
    artDot.position.set(-0.08, 1.12, 0.036);
    es.add(legA, legB, board, canvasMesh, artDot);
  });

  // Overhead Birthday / Welcome Triangle Pennant Strings in Main Hall
  for (let p = 0; p < 16; p++) {
    const pen = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.34, 3),
      getMat(fairyColors[p % 4]),
    );
    pen.rotation.x = Math.PI;
    pen.position.set(-11 + p * 1.45, 3.38 - Math.sin((p / 15) * Math.PI) * 0.24, -16.8);
    scene.add(pen);
  }

  // =========================================================
  // 3. OUTER WINGS: KITCHEN, PARTS & SERVICE, PLAY AREA, NAP ROOM
  // =========================================================
  const sideWallBounds: [number, number, number, number][] = [
    [16, 30, -27.7, -26.6],
    [20, 26, -21, -19],
    [17, 25.2, -13.4, -12.3],
    [28.3, 29.7, -13.4, -12.3],
    [-30, -16, -27.7, -26.6],
    [-25, -23, -19.5, -17.5],
    [-19.7, -18.3, -23.7, -22.3],
    [-28.8, -27.2, -15.8, -14.2],
    [32.9, 43.1, -27.7, -26.8],
    [36.5, 39.5, -20.5, -17.5],
    [41, 43, -16, -14],
    [-37, -35, -25, -23],
    [-42, -40, -25, -23],
    [-39.5, -37.5, -17, -15],
    [-1.6, 1.6, -6.6, -5.4],
    [-4.9, -4.1, -9.6, -6.4],
    [4.1, 4.9, -9.6, -6.4],
  ];

  // Partition walls between Main Hall and Kitchen / Parts & Service
  box(0.2, 4, 1, -15, 2, -27.5, 'kidsWall');
  box(0.2, 4, 10, -15, 2, -17, 'kidsWall');
  box(0.2, 0.6, 5, -15, 3.7, -24.5, 'kidsWall');
  box(0.2, 4, 5, 15, 2, -25.5, 'kidsWall');
  box(0.2, 4, 5, 15, 2, -14.5, 'kidsWall');
  box(0.2, 0.6, 6, 15, 3.7, -20, 'kidsWall');

  // East Wing 1: Snack Kitchen (15..31)
  box(16, 0.1, 16, 23, -0.05, -20, 'checkerTile', false);
  box(16, 0.1, 16, 23, 4.05, -20, 'concrete', false);
  box(16, 4, 0.2, 23, 2, -28, 'kidsWall');
  box(16, 4, 0.2, 23, 2, -12, 'kidsWall');
  box(0.2, 4, 5, 31, 2, -25.5, 'kidsWall');
  box(0.2, 4, 5, 31, 2, -14.5, 'kidsWall');
  box(0.2, 0.6, 6, 31, 3.7, -20, 'kidsWall');
  box(14, 0.9, 1.3, 23, 0.45, -27.3, 0xe8a21b);
  box(14, 0.06, 1.4, 23, 0.92, -27.3, 0xf3ead2);
  box(6, 0.9, 2, 23, 0.45, -20, 0x2f6fb3);
  box(6, 0.06, 2.1, 23, 0.92, -20, 0xf3ead2);
  [18, 21, 24].forEach((x, i) => box(1.6, 1.6, 1.1, x, 0.8, -12.7, [0xd9423a, 0x3a8f4e, 0x8a4fb0][i]));
  box(1.4, 2.2, 1.2, 29, 1.1, -12.8, 0xbfe3d4);

  // West Wing 1: Parts & Service (-31..-15)
  box(16, 0.1, 16, -23, -0.05, -20, 'concrete', false);
  box(16, 0.1, 16, -23, 4.05, -20, 'concrete', false);
  box(16, 4, 0.2, -23, 2, -28, 'officeWall');
  box(16, 4, 0.2, -23, 2, -12, 'officeWall');
  box(0.2, 4, 5, -31, 2, -25.5, 'officeWall');
  box(0.2, 4, 5, -31, 2, -14.5, 'officeWall');
  box(0.2, 0.6, 6, -31, 3.7, -20, 'officeWall');
  box(14, 2.2, 0.6, -23, 1.1, -27.3, 'wood');
  box(2, 1.2, 2, -24, 0.6, -18.5, 'wood');
  box(1.4, 1, 1.4, -19, 0.5, -23, 'wood');
  box(1.6, 1.6, 1.6, -28, 0.8, -15, 'wood');
  // Spare endoskeleton skull prop on Parts & Service table
  const spareHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x626870, metalness: 0.85, roughness: 0.35 }),
  );
  spareHead.position.set(-24, 1.45, -18.5);
  scene.add(spareHead);

  // East Wing 2: Play Area & Slide (31..45)
  box(14, 0.1, 16, 38, -0.05, -20, 'kidsTile', false);
  box(14, 0.1, 16, 38, 4.05, -20, 'concrete', false);
  box(14, 4, 0.2, 38, 2, -28, 'kidsWall');
  box(14, 4, 0.2, 38, 2, -12, 'kidsWall');
  box(0.2, 4, 16, 45, 2, -20, 'kidsWall');
  [
    [34, 0xd9423a],
    [38, 0x2f6fb3],
    [42, 0x3a8f4e],
  ].forEach(([px, col]) => {
    box(2.2, 2.2, 0.8, px, 1.1, -27.3, col);
    box(2.2, 0.08, 0.9, px, 2.2, -27.3, 0xf3ead2);
  });
  box(3, 1.2, 3, 38, 0.6, -19, 0xf0d27a);
  box(2, 2.4, 2, 42, 1.2, -15, 0x9ad0e8);
  const slideRamp = box(1, 0.08, 3.4, 42, 1.15, -24.4, 0xd9423a);
  slideRamp.rotation.x = 0.55;
  box(1.3, 0.1, 1.3, 42, 1.95, -26.2, 0xe8a21b);

  // West Wing 2: Nap Room (-45..-31)
  box(14, 0.1, 16, -38, -0.05, -20, 'wood', false);
  box(14, 0.1, 16, -38, 4.05, -20, 'concrete', false);
  box(14, 4, 0.2, -38, 2, -28, 'kidsWall');
  box(14, 4, 0.2, -38, 2, -12, 'kidsWall');
  box(0.2, 4, 16, -45, 2, -20, 'kidsWall');
  [
    [-36, -24, 0xd9423a],
    [-41, -24, 0x2f6fb3],
    [-38.5, -16, 0x3a8f4e],
  ].forEach(([tx, tz, col]) => {
    const teepee = new THREE.Mesh(
      new THREE.ConeGeometry(1.2, 2.6, 12),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 }),
    );
    teepee.position.set(tx, 1.3, tz);
    teepee.castShadow = true;
    scene.add(teepee);
    const lantern = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe38a }),
    );
    lantern.position.set(tx, 0.9, tz + 0.82);
    scene.add(lantern);
  });

  // Localized 3D Room / Doorway Plaques above key doorways
  const doorwayPlaques: {
    key: keyof TranslationBundle;
    x: number;
    y: number;
    z: number;
    ry: number;
    bg: string;
    fg: string;
    border: string;
  }[] = [
    { key: 'camOffice', x: 0, y: 2.7, z: -3.12, ry: Math.PI, bg: '#1e242b', fg: '#f6e7b0', border: '#d9a21b' },
    { key: 'camKitchen', x: 14.88, y: 3.68, z: -20, ry: -Math.PI / 2, bg: '#1f3b2c', fg: '#ffe38a', border: '#d9a21b' },
    { key: 'camPartsService', x: -14.88, y: 3.68, z: -24.5, ry: Math.PI / 2, bg: '#2c1e16', fg: '#ffd28a', border: '#c4562a' },
    { key: 'roomPlayArea', x: 30.88, y: 3.68, z: -20, ry: -Math.PI / 2, bg: '#1d3557', fg: '#ffe38a', border: '#f4a261' },
    { key: 'camNapRoom', x: -30.88, y: 3.68, z: -20, ry: Math.PI / 2, bg: '#3b2448', fg: '#fde2ff', border: '#c084fc' },
  ];
  doorwayPlaques.forEach((p) => {
    const tex = drawSignTexture(null, 384, 80, p.bg, p.fg, [
      { text: String(initialBundle[p.key]), font: 'bold 30px sans-serif', y: 50 },
    ], p.border);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 0.5),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }),
    );
    mesh.position.set(p.x, p.y, p.z);
    mesh.rotation.y = p.ry;
    scene.add(mesh);
    signUpdaters.push((t) => {
      drawSignTexture(tex, 384, 80, p.bg, p.fg, [
        { text: String(t[p.key]), font: 'bold 30px sans-serif', y: 50 },
      ], p.border);
    });
  });
  // 4. LUCAS'S HOME BEDROOM (z = HOME_Z)
  // =========================================================
  box(8, 0.1, 8, 0, -0.05, HOME_Z, 'wood', false);
  box(8, 3, 0.2, 0, 1.5, HOME_Z - 4, 0xd8cbb4);
  box(8, 3, 0.2, 0, 1.5, HOME_Z + 4, 0xd8cbb4);
  box(0.2, 3, 8, -4, 1.5, HOME_Z, 0xcbbda4);
  box(0.2, 3, 8, 4, 1.5, HOME_Z, 0xcbbda4);
  box(8, 0.1, 8, 0, 3.05, HOME_Z, 0xeee8dc, false);
  // Bed, blanket, pillows, desk, laptop, window, rug
  box(1.8, 0.45, 2.6, -2.8, 0.25, HOME_Z - 2.4, 'wood');
  box(1.7, 0.2, 2.5, -2.8, 0.56, HOME_Z - 2.4, 0x3d5a80);
  box(1.2, 0.16, 0.55, -2.8, 0.74, HOME_Z - 3.3, 0xf4f1ea);
  box(1.6, 0.08, 0.8, 2.6, 0.8, HOME_Z - 3.3, 'wood');
  box(0.6, 0.4, 0.05, 2.6, 1.15, HOME_Z - 3.5, 0x111111);
  box(1.5, 1.1, 0.04, 0, 1.8, HOME_Z - 3.88, 0x9fc4e8);
  box(2.4, 0.02, 1.8, 0, 0.01, HOME_Z, 0x8a3b3b, false);
  const homeLamp = new THREE.PointLight(0xffe2b8, 1.1, 14);
  homeLamp.position.set(0, 2.6, HOME_Z);
  scene.add(homeLamp);

  // =========================================================
  // 5. OUTSIDE: KINDERGARTEN EXTERIOR + CORNER SHOP & STREET (z = OUTSIDE_Z)
  // =========================================================
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 0);
  sunLight.position.set(12, 22, OUTSIDE_Z + 12);
  sunLight.target.position.set(0, 0, OUTSIDE_Z);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 60 });
  scene.add(sunLight, sunLight.target);

  box(64, 0.1, 48, 0, -0.1, OUTSIDE_Z, 'grass', false);
  box(44, 0.1, 5.2, 0, -0.02, OUTSIDE_Z + 1.2, 'asphalt', false);
  box(36, 0.14, 2.6, 0, 0.0, OUTSIDE_Z - 2.6, 'concrete', false);
  for (let rx = -18; rx <= 18; rx += 3.2) {
    box(1.5, 0.02, 0.12, rx, 0.04, OUTSIDE_Z + 1.2, 0xf2e9b0, false);
  }

  // Pip's Kindergarten Street Exterior + Double Glass Entry Door (x = -7.5)
  box(11, 4.3, 3.4, -7.5, 2.15, OUTSIDE_Z - 6, 'brick');
  box(11.6, 0.45, 3.8, -7.5, 4.45, OUTSIDE_Z - 6, 0x2f6b5a);
  box(
    2.4,
    2.5,
    0.1,
    -7.5,
    1.25,
    OUTSIDE_Z - 4.26,
    new THREE.MeshStandardMaterial({ color: 0x9ecbe0, metalness: 0.72, roughness: 0.12 }),
  );
  box(0.08, 2.5, 0.12, -7.5, 1.25, OUTSIDE_Z - 4.22, 0xc8cfd8);
  box(2.8, 0.08, 1.1, -7.5, 2.7, OUTSIDE_Z - 3.8, 0xb82c24);
  const outPipTex = drawSignTexture(null, 512, 96, '#261a14', '#ffe38a', [
    { text: initialBundle.signKindergarten, font: 'bold 42px serif', y: 62 },
  ]);
  const outPipSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 0.9),
    new THREE.MeshBasicMaterial({ map: outPipTex }),
  );
  outPipSign.position.set(-7.5, 3.6, OUTSIDE_Z - 4.24);
  scene.add(outPipSign);
  signUpdaters.push((t) => {
    drawSignTexture(outPipTex, 512, 96, '#261a14', '#ffe38a', [
      { text: t.signKindergarten, font: 'bold 42px serif', y: 62 },
    ]);
  });

  // Corner Shop building (x = 5.5) + glass window + door + striped awning
  box(10, 4, 3.2, 5.5, 2, OUTSIDE_Z - 6, 'brick');
  box(10.5, 0.42, 3.6, 5.5, 4.2, OUTSIDE_Z - 6, 0x3b2f2a);
  box(
    5,
    1.6,
    0.06,
    4.0,
    1.6,
    OUTSIDE_Z - 4.38,
    new THREE.MeshStandardMaterial({ color: 0x9ecbe0, metalness: 0.72, roughness: 0.1 }),
  );
  box(1.3, 2.5, 0.08, 8.5, 1.25, OUTSIDE_Z - 4.38, 0x4a2f1c);
  for (let i = 0; i < 10; i++) {
    const aw = box(0.62, 0.08, 1.1, 1.5 + i * 0.62, 2.75, OUTSIDE_Z - 3.9, i % 2 ? 0xf2f0ea : 0xb3362e);
    aw.rotation.x = 0.3;
  }
  const shopTex = drawSignTexture(null, 512, 96, '#1f3b2c', '#f6e7b0', [
    { text: initialBundle.signCornerShop, font: 'bold 52px serif', y: 66 },
  ]);
  const shopSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 0.85),
    new THREE.MeshBasicMaterial({ map: shopTex }),
  );
  shopSign.position.set(5.5, 3.52, OUTSIDE_Z - 4.36);
  scene.add(shopSign);
  signUpdaters.push((t) => {
    drawSignTexture(shopTex, 512, 96, '#1f3b2c', '#f6e7b0', [
      { text: t.signCornerShop, font: 'bold 52px serif', y: 66 },
    ]);
  });

  // Outdoor Normal Street Decorations: Wooden Benches, Flower Planters, Trash Bin & Parked Sedan
  [-1.2, 11.4].forEach((bx) => {
    box(1.6, 0.1, 0.55, bx, 0.45, OUTSIDE_Z - 2.3, 'wood');
    box(1.6, 0.45, 0.08, bx, 0.72, OUTSIDE_Z - 2.55, 'wood');
    box(0.1, 0.45, 0.5, bx - 0.65, 0.22, OUTSIDE_Z - 2.3, 0x26292e);
    box(0.1, 0.45, 0.5, bx + 0.65, 0.22, OUTSIDE_Z - 2.3, 0x26292e);
  });
  // Flower planter boxes outside kindergarten
  [-10.4, -4.6].forEach((fx) => {
    box(1.1, 0.42, 0.6, fx, 0.21, OUTSIDE_Z - 3.2, 0x6b4528);
    for (let k = 0; k < 4; k++) {
      box(0.16, 0.18, 0.16, fx - 0.34 + k * 0.22, 0.5, OUTSIDE_Z - 3.2, fairyColors[k % 4], false);
    }
  });
  // Parked family sedan on street
  box(3.6, 0.6, 1.6, -12.5, 0.48, OUTSIDE_Z + 1.4, 0x2d4e78);
  box(1.9, 0.52, 1.48, -12.4, 1.0, OUTSIDE_Z + 1.4, 0x244062);

  // Perimeter trees & streetlamps
  [-15, -1, 13, 15].forEach((tx, i) => {
    const tz = i % 2 ? OUTSIDE_Z - 4.2 : OUTSIDE_Z + 6.5;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 10), getMat(0x5b3f29));
    trunk.position.set(tx, 1.2, tz);
    trunk.castShadow = true;
    scene.add(trunk);
    for (let j = 0; j < 7; j++) {
      const leaf = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.85, 1),
        getMat([0x3f6b2a, 0x4d7f31, 0x356023][j % 3]),
      );
      leaf.position.set(tx + Math.sin(j * 2.4), 2.8 + (j % 3) * 0.45, tz + Math.cos(j * 2.4));
      leaf.castShadow = true;
      scene.add(leaf);
    }
  });
  [-4, 9].forEach((lx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.6, 10), getMat(0x25282c));
    post.position.set(lx, 1.8, OUTSIDE_Z - 1.8);
    scene.add(post);
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff2c0 }),
    );
    globe.position.set(lx, 3.7, OUTSIDE_Z - 1.8);
    scene.add(globe);
  });
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(65, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x9cc8ee, side: THREE.BackSide, fog: false }),
  );
  skyDome.position.set(0, 0, OUTSIDE_Z);
  scene.add(skyDome);

  // =========================================================
  // 6. CHORES, PICKUPS, LUCAS, KIDS, CAMERAS
  // =========================================================
  const chores: ChoreObj[] = [];
  const addChore = (
    type: ChoreObj['type'],
    x: number,
    z: number,
    y: number,
    obj: THREE.Object3D | null,
    rep = false,
  ) => {
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18),
      new THREE.MeshBasicMaterial({ color: 0xffe14a }),
    );
    marker.position.set(x, y + 0.9, z);
    marker.visible = false;
    scene.add(marker);
    chores.push({ type, x, z, baseY: y + 0.9, obj, marker, done: false, rep });
  };

  // Trash bags
  [
    [-9, -14],
    [2, -13.5],
    [12, -18.5],
    [-12, -25],
    [0, -23],
    [20, -16],
    [27, -17],
    [-26, -23],
    [-18, -14],
    [36, -24],
    [40, -16],
    [-36, -24],
    [-40, -13.5],
    [0, -9],
  ].forEach(([tx, tz]) => {
    const bag = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.4 }),
    );
    bag.scale.y = 1.2;
    bag.position.set(tx, 0.3, tz);
    bag.visible = false;
    scene.add(bag);
    addChore('trash', tx, tz, 0, bag);
  });

  // Tables
  tableLocs.forEach(([tx, tz], i) => addChore('table', tx, tz, 1.1, tableGroups[i]));

  // Animatronics servicing spots
  [
    [-4.05, -24.2],
    [-1.35, -24.2],
    [1.35, -24.2],
    [-12, -24.4],
  ].forEach(([sx, sz]) => addChore('svc', sx, sz, 1.5, null));

  // Generator & Door Reinforce stations
  addChore('gen', 2.3, 2.4, 0.6, null, true);
  addChore('doorL', -2.2, 0, 1.0, null, true);
  addChore('doorR', 2.2, 0, 1.0, null, true);

  // 9mm Ammo Pickups
  const pickups: PickupObj[] = [
    [0, 0.98, -1.5],
    [-12, 0.15, -13.5],
    [13, 0.15, -25],
    [-8, 0.15, -8],
    [8, 0.15, -3],
    [24, 0.15, -14],
    [-24, 0.15, -26],
    [38, 0.15, -25],
    [-38, 0.15, -14],
  ].map(([px, py, pz]) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x9a8a2a, roughness: 0.55, emissive: 0x352e08 }),
    );
    m.position.set(px, py, pz);
    scene.add(m);
    return { mesh: m, baseY: py };
  });

  // Lucas player body (visible both when looking down in 1st-person and on CCTV cameras)
  const lucas = buildHuman(0x2c4a6e, 0x23262e, 0x2a1a10, 0);
  scene.add(lucas);
  const badgeGoldMat = new THREE.MeshStandardMaterial({ color: 0xe6b83a, roughness: 0.25, metalness: 0.85 });
  const beltLeatherMat = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.7 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.8 });

  // Shirt tie, belt & gold security guard badge (facing -Z forward)
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.02), tieMat);
  tie.position.set(0, 1.18, -0.13);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.015, 6), badgeGoldMat);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(-0.11, 1.25, -0.132);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.182, 0.065, 14), beltLeatherMat);
  belt.scale.z = 0.68;
  belt.position.set(0, 0.83, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.058, 0.022), badgeGoldMat);
  buckle.position.set(0, 0.83, -0.125);
  const radioPouch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.05), beltLeatherMat);
  radioPouch.position.set(-0.19, 0.83, -0.02);
  lucas.add(tie, badge, belt, buckle, radioPouch);

  // Wristwatch on left forearm
  const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.03, 10), beltLeatherMat);
  watchBand.position.set(0, -0.5, 0);
  const watchFace = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.028, 0.015),
    new THREE.MeshBasicMaterial({ color: 0x60a5fa }),
  );
  watchFace.position.set(0, -0.5, -0.04);
  lucas.arms[0].add(watchBand, watchFace);

  const capMat = new THREE.MeshStandardMaterial({ color: 0x1b2a44, roughness: 0.8 });
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 16), capMat);
  capCrown.position.y = 0.18;
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.16), capMat);
  capBrim.position.set(0, 0.13, -0.18);
  const capEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.015), badgeGoldMat);
  capEmblem.position.set(0, 0.18, -0.155);
  lucas.head.add(capCrown, capBrim, capEmblem);

  const lucasTorch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.035, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0x14161c }),
  );
  lucasTorch.position.set(0, -0.62, -0.1);
  lucasTorch.rotation.x = Math.PI / 2;
  const lucasTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.04, 0.03, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff2c0 }),
  );
  lucasTip.position.set(0, -0.62, -0.23);
  lucasTip.rotation.x = Math.PI / 2;
  lucas.arms[1].add(lucasTorch, lucasTip);

  // Daytime Kids playing around the carousel
  const kids = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
    const k = buildHuman(
      [0xd9423a, 0x2f6fb3, 0x3a8f4e, 0xe8a21b][i % 4],
      0x39465e,
      [0x2a1a10, 0x6b3f1d, 0xc99a45][(i + 1) % 3],
      i,
    );
    k.scale.setScalar(0.68);
    k.head.scale.setScalar(1.25);
    k.visible = false;
    scene.add(k);
    return k;
  });

  // Daytime Adult Visitors / Parents walking in through the Entry Door
  const dayVisitors = [0, 1, 2, 3, 4, 5].map((i) => {
    const v = buildHuman(
      [0x486284, 0x8b4852, 0x3b6e56, 0x7c6244, 0x5c4a78, 0x35586c][i],
      [0x242830, 0x38322e, 0x1e2a38][i % 3],
      [0x2b1d12, 0x6a4424, 0xb88f46, 0x1e1e24][i % 4],
      i,
    );
    v.visible = false;
    scene.add(v);
    return v;
  });

  // 6 CCTV Cameras
  const camDefs: [number, number, number, number, number, number, keyof TranslationBundle][] = [
    [2.1, 2.55, -21.4, -1.6, 1.68, -26.0, 'camStage'],
    [11.5, 3.7, -20.5, -3, 0.8, -18, 'camDining'],
    [-5.8, 2.7, 0.5, -8, 0.8, -10, 'camWestHall'],
    [5.8, 2.7, 0.5, 8, 0.8, -10, 'camEastHall'],
    [-33, 3.4, -13, -40, 0.8, -23, 'camNapRoom'],
    [-17, 3.4, -13, -26, 0.8, -23, 'camPartsService'],
  ];
  const cams: CctvCamera[] = camDefs.map(([px, py, pz, lx, ly, lz, nameKey]) => {
    const k = new THREE.PerspectiveCamera(65, 1, 0.1, 90) as CctvCamera;
    k.rotation.order = 'YXZ';
    k.position.set(px, py, pz);
    k.lookAt(lx, ly, lz);
    k.camNameKey = nameKey;
    k.baseYaw = k.rotation.y;
    k.basePitch = k.rotation.x;
    return k;
  });

  // Collision Check (walkable space)
  const inRect = (x: number, z: number, a: number, b: number, c: number, d: number) =>
    x >= a && x <= b && z >= c && z <= d;

  const walk = (x: number, z: number): boolean => {
    const ax = Math.abs(x);
    const side: 'L' | 'R' = x < 0 ? 'L' : 'R';
    // Desk & generator in office
    if (inRect(x, z, -1.45, 1.45, -2.1, -0.9)) return false;
    if (inRect(x, z, 1.7, 2.9, 1.9, 2.9)) return false;
    // Security office floor
    if (inRect(x, z, -2.7, 2.7, -2.7, 2.7)) return true;
    // Doorways
    if (ax >= 2.6 && ax <= 3.4 && Math.abs(z) <= 0.7) return !doors[side].closed;
    // Side & north halls
    if (ax >= 3.3 && ax <= 8.7 && Math.abs(z) <= 0.7) return true;
    if (ax >= 7.3 && ax <= 8.7 && z >= -12.8 && z <= 0.7) return true;
    // Main Entry Door vestibule (x: 8.8..11.2, z: -28.6..-27.6)
    if (inRect(x, z, 8.8, 11.2, -28.6, -27.4)) return true;
    // Main hall
    if (inRect(x, z, -14.7, 14.7, -27.7, -12.3)) {
      if (z < -24.5 && ax < 5.1) return false;
      if (inRect(x, z, 6.0, 8.4, -27.1, -25.9)) return false; // Reception desk
      if (x < -13.1 && z > -22.2 && z < -13) return false;
      if (
        pillars.some((p) => Math.hypot(x - p[0], z - p[1]) < 0.9) ||
        conveyorBoxes.some((r) => inRect(x, z, r[0], r[1], r[2], r[3]))
      ) {
        return false;
      }
      return !tableLocs.some((t) => Math.hypot(x - t[0], z - t[1]) < 1.35);
    }
    // Outer rooms & North corridor
    if (
      inRect(x, z, 15.4, 30.7, -27.7, -12.3) ||
      inRect(x, z, 14.6, 15.4, -22.6, -17.4) ||
      inRect(x, z, -30.7, -15.4, -27.7, -12.3) ||
      inRect(x, z, -15.4, -14.6, -26.6, -22.4) ||
      inRect(x, z, 31.4, 44.7, -27.7, -12.3) ||
      inRect(x, z, 30.6, 31.4, -22.6, -17.4) ||
      inRect(x, z, -44.7, -31.4, -27.7, -12.3) ||
      inRect(x, z, -31.4, -30.6, -22.6, -17.4) ||
      inRect(x, z, -6.7, 6.7, -12.3, -3.3)
    ) {
      return !sideWallBounds.some((r) => inRect(x, z, r[0], r[1], r[2], r[3]));
    }
    return false;
  };

  // =========================================================
  // 7. ADDITIONAL KINDERGARTEN & FACILITY DECORATIONS
  // =========================================================
  const decoBrass = new THREE.MeshStandardMaterial({ color: 0xd6ae4a, roughness: 0.28, metalness: 0.85 });
  const decoSteel = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.3, metalness: 0.82 });
  const decoRed = new THREE.MeshStandardMaterial({ color: 0xb92b24, roughness: 0.48 });
  const decoGlass = new THREE.MeshPhysicalMaterial({ color: 0x8cc2e0, roughness: 0.12, transparent: true, opacity: 0.52 });

  // A. Security Office Decorations (Desk Lamp, Shift Clipboards, Corkboard, First-Aid Cabinet, Filing Cabinet, Fire Extinguisher)
  {
    // Articulated brass desk lamp on right desk corner
    const lampGrp = new THREE.Group();
    lampGrp.position.set(1.06, 0.95, -1.66);
    scene.add(lampGrp);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 14), decoBrass);
    const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.32, 8), decoBrass);
    lArm.position.set(0, 0.16, 0);
    lArm.rotation.z = 0.18;
    const lShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.14, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1d4732, roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide }),
    );
    lShade.position.set(-0.04, 0.31, 0);
    lShade.rotation.z = 0.35;
    const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe49c }));
    lBulb.position.set(-0.05, 0.27, 0);
    lampGrp.add(lBase, lArm, lShade, lBulb);

    // Stacked shift log clipboards on desk
    box(0.24, 0.02, 0.32, 0.45, 0.96, -1.24, 0x6b4528, false).rotation.y = 0.18;
    box(0.21, 0.01, 0.28, 0.45, 0.974, -1.24, 0xf2ece0, false).rotation.y = 0.18;

    // Security Corkboard on back office wall (left of Pip's poster)
    box(1.1, 0.78, 0.04, -1.68, 1.75, 2.88, 0x4a311e, false);
    box(1.0, 0.68, 0.045, -1.68, 1.75, 2.875, 0x9b6d42, false);
    [
      [-1.92, 1.88, 0xfef08a, 0.08],
      [-1.65, 1.78, 0xf8fafc, -0.05],
      [-1.4, 1.62, 0xbae6fd, 0.11],
    ].forEach(([nx, ny, nc, nr]) => {
      const note = box(0.24, 0.28, 0.01, nx, ny, 2.845, nc, false);
      note.rotation.z = nr;
      box(0.024, 0.024, 0.02, nx, ny + 0.11, 2.835, 0xef4444, false);
    });

    // Wall First-Aid Medical Cabinet on back office wall (right of Pip's poster)
    box(0.54, 0.64, 0.14, 1.56, 1.76, 2.84, 0xeef2f6);
    box(0.24, 0.06, 0.02, 1.56, 1.76, 2.76, 0xdc2626, false);
    box(0.06, 0.24, 0.02, 1.56, 1.76, 2.76, 0xdc2626, false);

    // 3-Drawer Steel Filing Cabinet in back-left office corner
    box(0.62, 1.18, 0.56, -2.52, 0.59, 2.52, 0x3b424c);
    [0.24, 0.58, 0.92].forEach((hy) => {
      box(0.22, 0.03, 0.04, -2.52, hy, 2.23, decoSteel, false);
    });
    box(0.32, 0.18, 0.28, -2.52, 1.27, 2.52, 0xc9a87a, false);

    // Wall-mounted Red Fire Extinguisher beside left blast door jamb
    const ext = new THREE.Group();
    ext.position.set(-2.78, 0.72, -2.35);
    scene.add(ext);
    const extBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.52, 12), decoRed);
    const extValve = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 8), decoBrass);
    extValve.position.y = 0.3;
    const extNoz = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 8), getMat(0x181a1f));
    extNoz.position.set(0.08, 0.2, 0);
    extNoz.rotation.z = -1.1;
    ext.add(extBody, extValve, extNoz);
  }

  // B. Hallway & North Corridor Decorations (Framed Artwork, Fire Alarm Pulls, Water Cooler)
  {
    ([-1, 1] as const).forEach((s) => {
      // Framed kids' art posters along West & East Hallways (visible on CCTV cams & walking)
      [-3.5, -7.2, -10.5].forEach((hz, idx) => {
        box(0.04, 0.92, 0.72, s * 8.88, 1.72, hz, 0x3b2616, false);
        box(
          0.045,
          0.78,
          0.58,
          s * 8.86,
          1.72,
          hz,
          [0xfde68a, 0xbfdbfe, 0xfecaca][idx % 3],
          false,
        );
      });
      // Red Fire Alarm Box near corridor doors
      box(0.06, 0.24, 0.18, s * 6.88, 1.35, -4.4, 0xdc2626, false);
      // North corridor framed rules & safety posters
      box(0.04, 0.85, 1.25, s * 6.88, 1.8, -8.2, 0x3e2a1a, false);
      box(0.045, 0.7, 1.1, s * 6.86, 1.8, -8.2, s < 0 ? 0xf3ead2 : 0xd9edf7, false);
    });

    // Water Cooler tucked flush against East North-Corridor bench end (x = 4.5, z = -6.0)
    const cooler = new THREE.Group();
    cooler.position.set(4.5, 0, -5.95);
    scene.add(cooler);
    const cBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.96, 0.46), getMat(0xeef2f6));
    cBody.position.y = 0.48;
    const cJug = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.52, 14), decoGlass);
    cJug.position.y = 1.22;
    const cCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), getMat(0x2563eb));
    cCap.position.y = 1.49;
    cooler.add(cBody, cJug, cCap);
  }

  // C. Main Hall Decorations (Reception Bell & Brochure Stand, Stage Gift Boxes & Balloons, Wooden Abacus, Giant Block Stack, Wall Rainbow Mural)
  {
    // Reception Counter brass desk bell, brochure stand & warm table lamp (at x = 7.2, y = 1.05, z = -26.5)
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), decoBrass);
    bell.position.set(6.75, 1.05, -26.25);
    scene.add(bell);
    box(0.24, 0.28, 0.14, 7.8, 1.19, -26.35, 0x2563eb, false);
    box(0.18, 0.22, 0.03, 7.8, 1.24, -26.27, 0xfef3c7, false);

    // Wrapped Birthday Gift Boxes & Party Balloon Clusters on Show Stage apron corners (y = 0.6)
    ([-4.6, 4.6] as const).forEach((sx, si) => {
      // Stacked gift boxes with cross ribbons
      box(0.56, 0.42, 0.56, sx, 0.81, -24.55, si === 0 ? 0xd9423a : 0x2f6fb3);
      box(0.58, 0.43, 0.08, sx, 0.81, -24.55, 0xfacc15, false);
      box(0.08, 0.43, 0.58, sx, 0.81, -24.55, 0xfacc15, false);
      box(0.36, 0.3, 0.36, sx + (si === 0 ? 0.22 : -0.22), 1.17, -24.58, si === 0 ? 0x3a8f4e : 0xe8a21b);

      // Tethered helium balloon cluster
      const bCols = [0xff4f8b, 0x3fd0ff, 0xffd23f];
      for (let b = 0; b < 3; b++) {
        const bx = sx + (b - 1) * 0.22;
        const by = 1.9 + (b % 2) * 0.24;
        const bz = -24.45 + (b % 2) * 0.12;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, by - 0.6, 6), decoSteel);
        stem.position.set(bx, (by + 0.6) * 0.5, bz);
        const bal = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 12, 10),
          new THREE.MeshPhysicalMaterial({ color: bCols[b], roughness: 0.25, clearcoat: 0.7 }),
        );
        bal.scale.y = 1.18;
        bal.position.set(bx, by, bz);
        scene.add(stem, bal);
      }
    });

    // Giant Wooden Abacus near Classroom Nook (x = -13.6, z = -12.75)
    const abacus = new THREE.Group();
    abacus.position.set(-13.6, 0, -12.75);
    scene.add(abacus);
    const abMat = getMat(0x5a3c22);
    const addAb = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.rotation.z = rz;
      abacus.add(o);
    };
    addAb(new THREE.BoxGeometry(0.08, 1.35, 0.12), abMat, -0.58, 0.68, 0);
    addAb(new THREE.BoxGeometry(0.08, 1.35, 0.12), abMat, 0.58, 0.68, 0);
    addAb(new THREE.BoxGeometry(1.24, 0.08, 0.14), abMat, 0, 1.34, 0);
    addAb(new THREE.BoxGeometry(1.28, 0.09, 0.28), abMat, 0, 0.05, 0);
    const beadCols = [0xd9423a, 0xe8a21b, 0x3a8f4e, 0x2f6fb3];
    for (let row = 0; row < 4; row++) {
      const ry = 0.32 + row * 0.26;
      addAb(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 8), decoSteel, 0, ry, 0, Math.PI / 2);
      for (let bd = 0; bd < 5; bd++) {
        addAb(
          new THREE.SphereGeometry(0.075, 10, 8),
          getMat(beadCols[(row + bd) % 4]),
          -0.38 + bd * 0.19,
          ry,
          0,
        );
      }
    }

    // Giant Stacked Toy ABC Blocks (x = 13.7, z = -12.8)
    box(0.48, 0.48, 0.48, 13.45, 0.24, -12.8, 0xd9423a);
    box(0.48, 0.48, 0.48, 13.98, 0.24, -12.8, 0x2f6fb3);
    box(0.44, 0.44, 0.44, 13.72, 0.7, -12.8, 0xe8a21b).rotation.y = 0.22;

    // Painted Rainbow Wall Arch Mural on Main Hall East Wall (x = 14.88, z = -24.8)
    [
      [1.4, 0xd9423a],
      [1.15, 0xe8a21b],
      [0.9, 0x3a8f4e],
      [0.65, 0x2f6fb3],
    ].forEach(([rad, col], idx) => {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(rad, 0.11, 8, 22, Math.PI),
        getMat(col),
      );
      arc.rotation.y = -Math.PI / 2;
      arc.position.set(14.86 - idx * 0.002, 1.25, -24.8);
      scene.add(arc);
    });
  }

  // D. East Wing 1: Snack Kitchen Decorations (Exhaust Hood, Juice Dispensers, Pizza Boxes, Hanging Pots Rack)
  {
    // Stainless Exhaust Hood above North Kitchen counter
    box(6.4, 0.45, 1.45, 23, 3.1, -27.2, decoSteel);
    box(1.1, 0.85, 0.9, 23, 3.65, -27.2, decoSteel);

    // Dual Juice Dispenser Tanks & Stacked Pizza Boxes on central island (y = 0.95)
    [0xff7a1a, 0x84cc16].forEach((jc, ji) => {
      const jx = 21.3 + ji * 0.7;
      box(0.38, 0.14, 0.38, jx, 1.02, -19.8, decoSteel);
      const tank = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.42, 0.32),
        new THREE.MeshPhysicalMaterial({ color: jc, roughness: 0.18, transparent: true, opacity: 0.78 }),
      );
      tank.position.set(jx, 1.3, -19.8);
      scene.add(tank);
      box(0.34, 0.05, 0.34, jx, 1.53, -19.8, 0x1e2228);
    });
    for (let pz = 0; pz < 4; pz++) {
      box(0.62, 0.075, 0.62, 24.4, 0.99 + pz * 0.08, -20.0, 0xf3ead2).rotation.y = pz * 0.08;
    }

    // Hanging Steel Pan Rack suspended over island (y = 2.95)
    box(4.2, 0.05, 0.65, 23, 2.95, -20, 0x262930, false);
    [-1.4, -0.5, 0.5, 1.4].forEach((ox) => {
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.07, 14), decoSteel);
      pan.rotation.x = Math.PI / 2;
      pan.position.set(23 + ox, 2.66, -20);
      scene.add(pan);
    });
  }

  // E. West Wing 1: Parts & Service Decorations (Wrench Pegboard, Spare Mascot Props, Rolling Red Tool Chest)
  {
    // Tool Pegboard on North Parts & Service Wall
    box(3.4, 1.35, 0.06, -23, 2.1, -26.96, 0x2a2622, false);
    for (let w = 0; w < 6; w++) {
      box(0.06, 0.42 - (w % 3) * 0.06, 0.03, -24.1 + w * 0.42, 2.15, -26.9, decoSteel, false);
    }
    // Red Mechanic Tool Chest on worktable (-19, y = 1.0, z = -23)
    box(0.95, 0.68, 0.6, -19, 1.34, -23, decoRed);
    [1.12, 1.32, 1.52].forEach((dy) => box(0.75, 0.04, 0.03, -19, dy, -22.69, decoSteel, false));
    // Industrial Oil Drum beside back shelf
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 1.1, 16),
      new THREE.MeshStandardMaterial({ color: 0x2a5680, roughness: 0.45, metalness: 0.5 }),
    );
    drum.position.set(-28.0, 1.65 + 0.55, -15.0);
    scene.add(drum);
  }

  // F. East Wing 2: Play Area Decorations (Crawl Tunnel Rings, Foam Blocks, Wall Chalkboard)
  {
    // Colorful Crawl Tunnel Rings on central platform (x = 38, y = 1.2, z = -19)
    [0xd9423a, 0xe8a21b, 0x3a8f4e, 0x2f6fb3].forEach((rc, ri) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.14, 10, 20), getMat(rc));
      ring.position.set(38, 1.88, -19.9 + ri * 0.6);
      scene.add(ring);
    });
    // Wall Chalkboard on Eastmost Play Wall (x = 44.84, y = 1.85, z = -20)
    box(0.06, 1.55, 4.2, 44.86, 1.85, -20, 0x5c3c22, false);
    box(0.07, 1.35, 4.0, 44.84, 1.85, -20, 0x1e3c2b, false);
    [0xfef08a, 0x93c5fd, 0xf9a8d4].forEach((cc, ci) => {
      box(0.08, 0.04, 0.16, 44.8, 1.12, -21 + ci * 0.9, cc, false);
    });
  }

  // G. West Wing 2: Nap Room Decorations (Hanging Moon & Stars Mobile, Cozy Floor Nap Mats)
  {
    // Hanging Ceiling Mobile (x = -38, y = 3.25, z = -20)
    const mob = new THREE.Group();
    mob.position.set(-38, 3.25, -20);
    scene.add(mob);
    const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 8), getMat(0xd9a21b));
    bar1.rotation.z = Math.PI / 2;
    const moon = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.08, 8, 16, Math.PI * 1.3),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    moon.position.set(-0.9, -0.55, 0);
    const starA = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
    starA.position.set(0.9, -0.45, 0);
    const starB = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), new THREE.MeshBasicMaterial({ color: 0xf9a8d4 }));
    starB.position.set(0, -0.75, 0.5);
    mob.add(bar1, moon, starA, starB);
  }

  // H. Outside Courtyard Decorations (Playground Seesaw, Curbside Blue Mailbox, Red Fire Hydrant)
  {
    // Wooden Seesaw on grass outside West Kindergarten edge
    const pivot = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 4), decoSteel);
    pivot.position.set(-12.6, 0.24, OUTSIDE_Z - 3.0);
    const plank = box(2.8, 0.09, 0.34, -12.6, 0.5, OUTSIDE_Z - 3.0, 0xd9a21b);
    plank.rotation.z = 0.14;
    scene.add(pivot);

    // Blue Curbside Mailbox (x = -2.2, z = OUTSIDE_Z - 1.65)
    box(0.46, 0.92, 0.46, -2.2, 0.46, OUTSIDE_Z - 1.65, 0x1d4ed8);
    box(0.5, 0.16, 0.5, -2.2, 0.98, OUTSIDE_Z - 1.65, 0x1e40af);

    // Red Street Fire Hydrant (x = 1.2, z = OUTSIDE_Z - 1.65)
    const hyd = new THREE.Group();
    hyd.position.set(1.2, 0, OUTSIDE_Z - 1.65);
    scene.add(hyd);
    const hPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.62, 12), decoRed);
    hPost.position.y = 0.31;
    const hDome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), decoRed);
    hDome.position.y = 0.62;
    const hSide = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 8), decoSteel);
    hSide.rotation.z = Math.PI / 2;
    hSide.position.y = 0.44;
    hyd.add(hPost, hDome, hSide);

    // Distant Oakridge City Skyline Blocks across Main Street (OUTSIDE_Z + 16..28 & flanks)
    const cityWinMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const cityDarkWinMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const skylineSpecs: [number, number, number, number, number, number][] = [
      [-26, OUTSIDE_Z + 19, 8, 12, 6, 0x3b4252],
      [-15, OUTSIDE_Z + 21, 9, 17, 7, 0x434c5e],
      [-3, OUTSIDE_Z + 18, 7, 10, 6, 0x5c4738],
      [9, OUTSIDE_Z + 22, 10, 21, 7, 0x2e3440],
      [21, OUTSIDE_Z + 19, 8, 14, 6, 0x4c3f3d],
      [30, OUTSIDE_Z + 21, 7, 11, 6, 0x3b4252],
      [-24, OUTSIDE_Z - 15, 7, 9, 6, 0x434c5e],
      [24, OUTSIDE_Z - 15, 7, 10, 6, 0x3b4252],
    ];
    skylineSpecs.forEach(([sx, sz, sw, sh, sd, scol], bi) => {
      box(sw, sh, sd, sx, sh / 2, sz, scol, false);
      const faceZ = sz < OUTSIDE_Z ? sz + sd / 2 + 0.04 : sz - sd / 2 - 0.04;
      const rows = Math.max(2, Math.floor(sh / 3.2));
      const cols = Math.max(2, Math.floor(sw / 2.2));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = (bi + r * 3 + c * 5) % 3 !== 0;
          const wx = sx - sw / 2 + 1.2 + c * ((sw - 2.4) / Math.max(1, cols - 1));
          const wy = 2.4 + r * 2.6;
          const win = new THREE.Mesh(
            new THREE.PlaneGeometry(0.9, 1.2),
            lit ? cityWinMat : cityDarkWinMat,
          );
          win.position.set(wx, wy, faceZ);
          if (sz > OUTSIDE_Z) win.rotation.y = Math.PI;
          scene.add(win);
        }
      }
    });
  }

  return {
    mats,
    doors,
    doorLevels,
    hallLights,
    officeLamp,
    diningLight,
    stageLight,
    playLight,
    sunLight,
    fan,
    carousel,
    carouselHorses,
    clockHand,
    genBar,
    floaterBalls,
    movingBlocks,
    chores,
    pickups,
    cams,
    lucas,
    lucasTip,
    kids,
    dayVisitors,
    entryDoors,
    signUpdaters,
    walk,
    applyDoorLevel,
  };
}
