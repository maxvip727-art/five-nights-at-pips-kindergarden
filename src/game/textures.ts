import * as THREE from 'three';

const TEX_SIZE = 256;

function makeCanvas(w = TEX_SIZE, h = TEX_SIZE): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function addGrain(ctx: CanvasRenderingContext2D, amount: number, w = TEX_SIZE, h = TEX_SIZE) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function addGrime(ctx: CanvasRenderingContext2D, count: number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * TEX_SIZE;
    const y = Math.random() * TEX_SIZE;
    const r = 10 + Math.random() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(12,8,4,${alpha})`);
    g.addColorStop(1, 'rgba(12,8,4,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function createNormalFromCanvas(srcCtx: CanvasRenderingContext2D, strength = 1.2): THREE.CanvasTexture {
  const [nc, nx] = makeCanvas();
  const s = srcCtx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data;
  const o = nx.createImageData(TEX_SIZE, TEX_SIZE);
  const h = (i: number, j: number) => s[(((j + TEX_SIZE) % TEX_SIZE) * TEX_SIZE + ((i + TEX_SIZE) % TEX_SIZE)) * 4 + 1];

  for (let j = 0; j < TEX_SIZE; j++) {
    for (let i = 0; i < TEX_SIZE; i++) {
      const p = (j * TEX_SIZE + i) * 4;
      o.data[p] = 128 + (h(i - 1, j) - h(i + 1, j)) * strength;
      o.data[p + 1] = 128 + (h(i, j - 1) - h(i, j + 1)) * strength;
      o.data[p + 2] = 225;
      o.data[p + 3] = 255;
    }
  }
  nx.putImageData(o, 0, 0);
  const tex = new THREE.CanvasTexture(nc);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export type SurfaceKind =
  | 'kidsTile'
  | 'checkerTile'
  | 'kidsWall'
  | 'officeWall'
  | 'concrete'
  | 'wood'
  | 'stageWood'
  | 'steel'
  | 'brick'
  | 'grass'
  | 'asphalt';

export interface MaterialSet {
  kidsTile: THREE.MeshStandardMaterial;
  checkerTile: THREE.MeshStandardMaterial;
  kidsWall: THREE.MeshStandardMaterial;
  officeWall: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  stageWood: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  furBump: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  circusTent: THREE.CanvasTexture;
}

function buildSurfaceMaterial(
  draw: (ctx: CanvasRenderingContext2D) => void,
  opts: { roughness: number; metalness?: number; grime?: number; grain?: number; normalStrength?: number },
): THREE.MeshStandardMaterial {
  const [c, x] = makeCanvas();
  draw(x);
  if (opts.grime) addGrime(x, opts.grime, 0.28);
  if (opts.grain) addGrain(x, opts.grain);

  const colorTex = new THREE.CanvasTexture(c);
  colorTex.wrapS = colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 12;

  const normalMap = createNormalFromCanvas(x, opts.normalStrength ?? 1.1);

  return new THREE.MeshStandardMaterial({
    map: colorTex,
    normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: opts.roughness,
    metalness: opts.metalness ?? 0.04,
  });
}

export function createMaterialSet(): MaterialSet {
  // Alphabet colorful kindergarten linoleum tiles
  const kidsTile = buildSurfaceMaterial(
    (x) => {
      const cols = ['#b8433b', '#c68d26', '#357748', '#2c6196'];
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          x.fillStyle = cols[(i + j * 2) % 4];
          x.fillRect(i * 64, j * 64, 64, 64);
          x.strokeStyle = 'rgba(18,16,14,0.45)';
          x.lineWidth = 3;
          x.strokeRect(i * 64 + 1, j * 64 + 1, 62, 62);
          x.fillStyle = 'rgba(255,248,230,0.42)';
          x.font = 'bold 34px sans-serif';
          x.textAlign = 'center';
          x.fillText(String.fromCharCode(65 + (i + j * 4)), i * 64 + 32, j * 64 + 44);
        }
      }
    },
    { roughness: 0.42, grime: 10, grain: 22 },
  );

  // Classic retro diner / security hall checkerboard tiles
  const checkerTile = buildSurfaceMaterial(
    (x) => {
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
          x.fillStyle = (i + j) % 2 ? '#cbc3b0' : '#26272b';
          x.fillRect(i * 32, j * 32, 32, 32);
        }
      }
      x.strokeStyle = '#18181b';
      x.lineWidth = 2;
      for (let i = 0; i <= TEX_SIZE; i += 32) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i, TEX_SIZE);
        x.moveTo(0, i);
        x.lineTo(TEX_SIZE, i);
        x.stroke();
      }
    },
    { roughness: 0.36, grime: 12, grain: 20 },
  );

  // Kindergarten walls: mint upper + warm wainscot + crayon scribbles + red stripe
  const kidsWall = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#7ba89b';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      x.fillStyle = '#c8af6e';
      x.fillRect(0, TEX_SIZE * 0.62, TEX_SIZE, TEX_SIZE * 0.38);
      x.fillStyle = '#a8342d';
      x.fillRect(0, TEX_SIZE * 0.59, TEX_SIZE, 7);
      // Crayon doodles
      const cr = ['#c4352b', '#2f6fb3', '#3a8f4e', '#8a4fb0', '#d99a1b'];
      x.lineWidth = 2.5;
      for (let i = 0; i < 12; i++) {
        x.strokeStyle = cr[i % cr.length];
        x.beginPath();
        let px = Math.random() * TEX_SIZE;
        let py = Math.random() * (TEX_SIZE * 0.52);
        x.moveTo(px, py);
        for (let s = 0; s < 5; s++) {
          px += Math.random() * 28 - 14;
          py += Math.random() * 18 - 9;
          x.lineTo(px, py);
        }
        x.stroke();
      }
      // Subtle vertical wainscot grooves
      x.fillStyle = 'rgba(40,28,15,0.22)';
      for (let px = 0; px < TEX_SIZE; px += 16) {
        x.fillRect(px, TEX_SIZE * 0.63, 2, TEX_SIZE * 0.37);
      }
    },
    { roughness: 0.82, grime: 14, grain: 24 },
  );

  // Security / hallway industrial ribbed paneling with hazard trim
  const officeWall = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#385754';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      for (let i = 0; i < TEX_SIZE; i += 16) {
        x.fillStyle = '#294340';
        x.fillRect(i, 0, 7, TEX_SIZE);
        x.fillStyle = '#4f7671';
        x.fillRect(i + 7, 0, 2, TEX_SIZE);
      }
      x.fillStyle = '#1b2625';
      for (let r = 0; r < TEX_SIZE; r += 64) {
        for (let c = 8; c < TEX_SIZE; c += 64) {
          x.beginPath();
          x.arc(c, r + 6, 2.5, 0, Math.PI * 2);
          x.fill();
        }
      }
      x.fillStyle = '#c8911a';
      x.fillRect(0, TEX_SIZE - 18, TEX_SIZE, 6);
    },
    { roughness: 0.72, metalness: 0.12, grime: 12, grain: 26 },
  );

  // Concrete / basement stone
  const concrete = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#5c5954';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      x.strokeStyle = '#363430';
      x.lineWidth = 2;
      for (let r = 0; r < TEX_SIZE; r += 32) {
        x.beginPath();
        x.moveTo(0, r);
        x.lineTo(TEX_SIZE, r);
        x.stroke();
        for (let c = ((r / 32) % 2) * 32; c < TEX_SIZE; c += 64) {
          x.beginPath();
          x.moveTo(c, r);
          x.lineTo(c, r + 32);
          x.stroke();
        }
      }
    },
    { roughness: 0.9, grime: 14, grain: 38 },
  );

  // Warm wood planks
  const wood = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#7b5330';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      for (let j = 0; j < 8; j++) {
        x.fillStyle = `hsl(28,${34 + (j % 3) * 7}%,${27 + (j % 4) * 3}%)`;
        x.fillRect(0, j * 32 + 2, TEX_SIZE, 29);
        x.fillStyle = 'rgba(25,12,4,0.28)';
        for (let k = 0; k < 12; k++) {
          x.fillRect(0, j * 32 + 4 + Math.random() * 24, TEX_SIZE, 1);
        }
      }
    },
    { roughness: 0.65, grime: 8, grain: 18 },
  );

  // Dark purple-mahogany show stage wood
  const stageWood = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#3c2638';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      for (let j = 0; j < 8; j++) {
        x.fillStyle = j % 2 ? '#452b40' : '#331e30';
        x.fillRect(0, j * 32 + 2, TEX_SIZE, 29);
      }
      x.fillStyle = '#d9a21b';
      x.fillRect(0, 0, TEX_SIZE, 5);
    },
    { roughness: 0.52, grime: 6, grain: 16 },
  );

  // Brushed blast-door steel with diagonal hazard band
  const steel = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#4c5158';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      x.strokeStyle = '#626872';
      x.lineWidth = 2;
      for (let i = -TEX_SIZE; i < TEX_SIZE * 2; i += 14) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i + 44, TEX_SIZE);
        x.stroke();
      }
      x.strokeStyle = '#202226';
      x.lineWidth = 4;
      x.strokeRect(2, 2, TEX_SIZE - 4, TEX_SIZE - 4);
      x.fillStyle = '#d49d1b';
      for (let i = 0; i < TEX_SIZE; i += 28) {
        x.beginPath();
        x.moveTo(i, TEX_SIZE - 22);
        x.lineTo(i + 14, TEX_SIZE - 22);
        x.lineTo(i + 28, TEX_SIZE);
        x.lineTo(i + 14, TEX_SIZE);
        x.fill();
      }
    },
    { roughness: 0.42, metalness: 0.72, grime: 10, grain: 22, normalStrength: 0.9 },
  );

  // Exterior corner shop brick
  const brick = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#8b4232';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      x.fillStyle = '#cbbba5';
      for (let r = 0; r < 8; r++) {
        x.fillRect(0, r * 32, TEX_SIZE, 4);
        for (let c = 0; c < 4; c++) {
          x.fillRect(c * 64 + (r % 2) * 32, r * 32, 4, 32);
        }
      }
    },
    { roughness: 0.88, grime: 8, grain: 30 },
  );

  const grass = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#466f2c';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
      for (let i = 0; i < 600; i++) {
        x.fillStyle = i % 2 ? '#548436' : '#385c22';
        x.fillRect(Math.random() * TEX_SIZE, Math.random() * TEX_SIZE, 3, 6);
      }
    },
    { roughness: 0.95, grain: 26 },
  );

  const asphalt = buildSurfaceMaterial(
    (x) => {
      x.fillStyle = '#313337';
      x.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    },
    { roughness: 0.9, grime: 6, grain: 44 },
  );

  // Plush felt bump texture for animatronics
  const [fc, fx] = makeCanvas(128, 128);
  const fimg = fx.createImageData(128, 128);
  for (let i = 0; i < fimg.data.length; i += 4) {
    const v = 212 + Math.random() * 43;
    fimg.data[i] = v;
    fimg.data[i + 1] = v;
    fimg.data[i + 2] = v;
    fimg.data[i + 3] = 255;
  }
  fx.putImageData(fimg, 0, 0);
  const furBump = new THREE.CanvasTexture(fc);
  furBump.wrapS = furBump.wrapT = THREE.RepeatWrapping;
  furBump.repeat.set(3, 3);
  furBump.colorSpace = THREE.NoColorSpace;

  // Radial eye glow sprite
  const [gc, gx] = makeCanvas(64, 64);
  const grad = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  gx.fillStyle = grad;
  gx.fillRect(0, 0, 64, 64);
  const glowSprite = new THREE.CanvasTexture(gc);
  glowSprite.colorSpace = THREE.SRGBColorSpace;

  // Striped carnival canopy roof
  const [tc, tx] = makeCanvas(64, 8);
  tx.fillStyle = '#9e2334';
  tx.fillRect(0, 0, 32, 8);
  tx.fillStyle = '#e5d8bc';
  tx.fillRect(32, 0, 32, 8);
  const circusTent = new THREE.CanvasTexture(tc);
  circusTent.wrapS = circusTent.wrapT = THREE.RepeatWrapping;
  circusTent.repeat.set(22, 1);
  circusTent.colorSpace = THREE.SRGBColorSpace;

  return {
    kidsTile,
    checkerTile,
    kidsWall,
    officeWall,
    concrete,
    wood,
    stageWood,
    steel,
    brick,
    grass,
    asphalt,
    furBump,
    glowSprite,
    circusTent,
  };
}

export function drawSignTexture(
  existingTex: THREE.CanvasTexture | null,
  w: number,
  h: number,
  bgColor: string,
  fgColor: string,
  lines: { text: string; font: string; y: number }[],
  borderColor?: string,
): THREE.CanvasTexture {
  const c = (existingTex?.image as HTMLCanvasElement) || document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.fillStyle = bgColor;
  x.fillRect(0, 0, w, h);
  if (borderColor) {
    x.strokeStyle = borderColor;
    x.lineWidth = Math.max(4, Math.round(h * 0.06));
    x.strokeRect(4, 4, w - 8, h - 8);
  }
  x.fillStyle = fgColor;
  x.textAlign = 'center';
  for (const line of lines) {
    x.font = line.font;
    x.fillText(line.text, w / 2, line.y, w - 24);
  }
  if (existingTex) {
    existingTex.needsUpdate = true;
    return existingTex;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
