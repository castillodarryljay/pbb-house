import * as THREE from 'three';

export const PBB_EYE_LOGO_PATH =
  '/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png';

export const PBB_SWATCH_URLS = {
  woodPlanks: '/textures/pbb/living_area__floor_wood_planks.jpg',
  capizLattice: '/textures/pbb/elevator_entrance__capiz_lattice_side_panel.jpg',
  grayConcrete: '/textures/pbb/laundry__wall_gray_concrete.jpg',
  artificialGrass: '/textures/pbb/external_den__floor_artificial_grass.jpg',
  grayWoodFloor: '/textures/pbb/girls_bedroom__floor_gray_wood.jpg',
  storageRug: '/textures/pbb/storage_room__rug_green_white_stripes.jpg',
  wovenRattan: '/textures/pbb/confession_room__wall_woven_rattan_panels.jpg',
} as const;

export interface ProceduralTextureBank {
  oakColor: THREE.CanvasTexture;
  oakBump: THREE.CanvasTexture;
  oakRoughness: THREE.CanvasTexture;
  terrazzoColor: THREE.CanvasTexture;
  terrazzoBump: THREE.CanvasTexture;
  deckColor: THREE.CanvasTexture;
  deckBump: THREE.CanvasTexture;
  saunaColor: THREE.CanvasTexture;
  gymColor: THREE.CanvasTexture;
  arenaColor: THREE.CanvasTexture;
  controlTileColor: THREE.CanvasTexture;
  bathTileColor: THREE.CanvasTexture;
  bedroomFloorColor: THREE.CanvasTexture;
  bedroomFloorBump: THREE.CanvasTexture;
  slatWoodColor: THREE.CanvasTexture;
  slatWoodBump: THREE.CanvasTexture;
  fabricColor: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  denMuralColor: THREE.CanvasTexture;
  corridorMuralColor: THREE.CanvasTexture;
  ivyWallColor: THREE.CanvasTexture;
  ivyWallBump: THREE.CanvasTexture;
  storageRugColor: THREE.CanvasTexture;
  shadeSailColor: THREE.CanvasTexture;
  pegboardColor: THREE.CanvasTexture;
  pegboardBump: THREE.CanvasTexture;
  blueGridWallColor: THREE.CanvasTexture;
  capizScreenColor: THREE.CanvasTexture;
  stripedRugColor: THREE.CanvasTexture;
  herringboneRugColor: THREE.CanvasTexture;
  mintStripeWallColor: THREE.CanvasTexture;
  fiestaValanceColor: THREE.CanvasTexture;
  venetianGreyColor: THREE.CanvasTexture;
  venetianBump: THREE.CanvasTexture;
  rollUpShutterColor: THREE.CanvasTexture;
  drinkFridgeColor: THREE.CanvasTexture;
  rattanWeaveColor: THREE.CanvasTexture;
  rattanWeaveBump: THREE.CanvasTexture;
  activityWallColor: THREE.CanvasTexture;
  pilipinasSignColor: THREE.CanvasTexture;
  laundryArtColor: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  pbbEyeTexture: THREE.Texture;
  tvCanvas: HTMLCanvasElement;
  tvTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy: number,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Hybrid Photorealistic Swatch Compositor:
 * Renders a crisp high-res procedural PBR base immediately (0ms offline-safe),
 * then blends the real staged PBB photo swatch on top using a clean center-crop
 * and optional 2x2 seamless mirror tiling to preserve real surface grain & color
 * without video-crop seams or perspective distortion.
 */
function blendUploadedSwatch(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  url: string,
  options: {
    alpha: number;
    mirrorTile?: boolean;
    cropInset?: number;
    destRect?: [number, number, number, number];
    postDraw?: () => void;
  },
): void {
  if (typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const inset = options.cropInset ?? 0.08;
    const sx = Math.floor(img.naturalWidth * inset);
    const sy = Math.floor(img.naturalHeight * inset);
    const sw = Math.max(1, Math.floor(img.naturalWidth * (1 - inset * 2)));
    const sh = Math.max(1, Math.floor(img.naturalHeight * (1 - inset * 2)));
    const [dx, dy, dw, dh] = options.destRect ?? [0, 0, canvas.width, canvas.height];

    ctx.save();
    ctx.globalAlpha = options.alpha;
    if (options.mirrorTile) {
      const hw = dw * 0.5;
      const hh = dh * 0.5;
      const tiles: Array<[number, number, number, number]> = [
        [dx, dy, 1, 1],
        [dx + dw, dy, -1, 1],
        [dx, dy + dh, 1, -1],
        [dx + dw, dy + dh, -1, -1],
      ];
      for (const [tx, ty, scaleX, scaleY] of tiles) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.scale(scaleX, scaleY);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, hw, hh);
        ctx.restore();
      }
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    }
    ctx.restore();
    options.postDraw?.();
    tex.needsUpdate = true;
  };
  img.onerror = () => {
    // Keep high-res procedural PBR base seamlessly if offline before cache warm
  };
  img.src = url;
}

// Cached loaded 2025 PBB Eye image for painting onto the 85" Living Area Broadcast TV
let cachedPbbEyeImg: HTMLImageElement | null = null;

/**
 * Draw dynamic content onto the 85" Living Area House TV canvas.
 */
export function paintHouseTvCanvas(
  canvas: HTMLCanvasElement,
  channel: 'house_eye' | 'blueprint' | 'schedule' | 'off',
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = canvas;

  if (channel === 'off') {
    ctx.fillStyle = '#0c1016';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (channel === 'house_eye') {
    grad.addColorStop(0, '#0a214a');
    grad.addColorStop(0.5, '#123a78');
    grad.addColorStop(1, '#261224');
  } else if (channel === 'blueprint') {
    grad.addColorStop(0, '#0d3f85');
    grad.addColorStop(1, '#0a2d62');
  } else {
    grad.addColorStop(0, '#161b26');
    grad.addColorStop(1, '#0d111a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (channel === 'house_eye') {
    const cx = w * 0.5;
    const cy = h * 0.45;
    if (cachedPbbEyeImg && cachedPbbEyeImg.complete && cachedPbbEyeImg.naturalWidth > 0) {
      const targetH = 152;
      const aspect = cachedPbbEyeImg.naturalWidth / cachedPbbEyeImg.naturalHeight;
      const targetW = targetH * aspect;
      ctx.drawImage(cachedPbbEyeImg, cx - targetW * 0.5, cy - targetH * 0.5, targetW, targetH);
    } else {
      // Fallback vector eye before image finishes decoding
      const rings = [
        { r: 84, c: '#2563eb', lw: 14 },
        { r: 64, c: '#dc2626', lw: 10 },
        { r: 42, c: '#facc15', lw: 16 },
      ];
      for (const ring of rings) {
        ctx.beginPath();
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = ring.c;
        ctx.lineWidth = ring.lw;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BAHAY NI KUYA — LIVE', cx, h - 28);
  } else if (channel === 'blueprint') {
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 36, w - 96, h - 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FLOOR PLAN 1:1 — 14 CAMERAS ONLINE', w * 0.5, h * 0.5);
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('DAILY HOUSE SCHEDULE', 36, 56);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '18px sans-serif';
    const items = [
      '08:00  Morning Wake-Up & External Den',
      '11:00  Kitchen Prep & Dining',
      '14:00  Activity Area Weekly Task',
      '18:00  Confession Room Sessions',
      '22:00  Lights Out — Control Room Night Mode',
    ];
    items.forEach((line, i) => {
      ctx.fillText(line, 36, 112 + i * 42);
    });
  }
}

/**
 * Helper to draw a stylized illustrated coconut palm tree on mural canvases.
 */
function drawIllustratedPalm(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  trunkH: number,
  leanX: number,
  frondScale = 1,
) {
  const topX = baseX + leanX;
  const topY = baseY - trunkH;

  // Curved trunk
  ctx.strokeStyle = '#73502f';
  ctx.lineWidth = 16 * frondScale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.quadraticCurveTo(baseX + leanX * 0.35, baseY - trunkH * 0.5, topX, topY);
  ctx.stroke();

  // Subtle trunk bands
  ctx.strokeStyle = '#56391f';
  ctx.lineWidth = 2.5;
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const tx = baseX + leanX * t * t;
    const ty = baseY - trunkH * t;
    ctx.beginPath();
    ctx.moveTo(tx - 6 * frondScale, ty);
    ctx.lineTo(tx + 6 * frondScale, ty + 2);
    ctx.stroke();
  }

  // Lush palm fronds
  const frondAngles = [-2.75, -2.25, -1.65, -0.95, -0.35, 0.2, 0.72];
  frondAngles.forEach((ang, i) => {
    const len = (66 + (i % 2) * 18) * frondScale;
    const endX = topX + Math.cos(ang) * len;
    const endY = topY + Math.sin(ang) * len + 16 * frondScale;
    const ctrlX = topX + Math.cos(ang) * len * 0.55;
    const ctrlY = topY + Math.sin(ang) * len * 0.55 - 16 * frondScale;

    ctx.fillStyle = i % 2 === 0 ? '#2f8236' : '#4fa844';
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(ctrlX, ctrlY - 12 * frondScale, endX, endY);
    ctx.quadraticCurveTo(ctrlX, ctrlY + 12 * frondScale, topX, topY);
    ctx.fill();
  });
}

export function createProceduralTextureBank(
  renderer: THREE.WebGLRenderer,
): ProceduralTextureBank {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const all: THREE.Texture[] = [];

  // 1. Rich Warm Honey-Amber Oak Wood Planks (Color + Bump + Roughness, blended with living_area__floor_wood_planks.jpg!)
  const [oakC, oakCtx] = makeCanvas(512, 512);
  const [oakB, oakBCtx] = makeCanvas(512, 512);
  const [oakR, oakRCtx] = makeCanvas(512, 512);
  oakCtx.fillStyle = '#c48d48';
  oakCtx.fillRect(0, 0, 512, 512);
  oakBCtx.fillStyle = '#808080';
  oakBCtx.fillRect(0, 0, 512, 512);
  oakRCtx.fillStyle = '#707070'; // Satin finish baseline
  oakRCtx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  const drawOakJoints = (alpha = 0.45) => {
    oakCtx.strokeStyle = `rgba(88, 52, 22, ${alpha})`;
    oakCtx.lineWidth = 2;
    for (let row = 0; row < 8; row++) {
      const y = row * plankH;
      const offset = (row % 2) * 140;
      for (let col = -1; col < 3; col++) {
        const x = col * 256 + offset;
        oakCtx.strokeRect(x, y, 256, plankH);
      }
    }
  };
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 140;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const shade = ((row * 17 + col * 31) % 24) - 12;
      oakCtx.fillStyle = `rgb(${198 + shade}, ${144 + Math.round(shade * 0.85)}, ${78 + Math.round(shade * 0.65)})`;
      oakCtx.fillRect(x + 1, y + 1, 254, plankH - 2);
      const roughShade = 102 + ((row * 13 + col * 19) % 28);
      oakRCtx.fillStyle = `rgb(${roughShade}, ${roughShade}, ${roughShade})`;
      oakRCtx.fillRect(x + 1, y + 1, 254, plankH - 2);
      for (let g = 0; g < 18; g++) {
        const gy = y + 3 + ((g * 7 + row * 3) % (plankH - 6));
        oakCtx.fillStyle = g % 2 === 0 ? 'rgba(116,66,24,0.14)' : 'rgba(255,222,168,0.12)';
        oakCtx.fillRect(x + 2, gy, 252, 1.5);
        oakBCtx.fillStyle = g % 2 === 0 ? 'rgba(54,54,54,0.26)' : 'rgba(194,194,194,0.22)';
        oakBCtx.fillRect(x + 2, gy, 252, 1.5);
      }
      oakBCtx.strokeStyle = '#181818';
      oakBCtx.lineWidth = 3;
      oakBCtx.strokeRect(x, y, 256, plankH);
      oakRCtx.strokeStyle = '#dcdcdc'; // Matte seams
      oakRCtx.lineWidth = 3;
      oakRCtx.strokeRect(x, y, 256, plankH);
    }
  }
  drawOakJoints(0.45);
  const oakColor = finalizeTexture(oakC, 4, 4, true, aniso);
  const oakBump = finalizeTexture(oakB, 4, 4, false, aniso);
  const oakRoughness = finalizeTexture(oakR, 4, 4, false, aniso);
  blendUploadedSwatch(oakC, oakCtx, oakColor, PBB_SWATCH_URLS.woodPlanks, {
    alpha: 0.44,
    mirrorTile: true,
    cropInset: 0.06,
    postDraw: () => drawOakJoints(0.32),
  });
  all.push(oakColor, oakBump, oakRoughness);

  // 2. Light Architectural Terrazzo / Polished Concrete Tile
  const [terC, terCtx] = makeCanvas(512, 512);
  const [terB, terBCtx] = makeCanvas(512, 512);
  terCtx.fillStyle = '#dde2e7';
  terCtx.fillRect(0, 0, 512, 512);
  terBCtx.fillStyle = '#8a8a8a';
  terBCtx.fillRect(0, 0, 512, 512);

  const fleckColors = ['#c4cbd2', '#eef2f5', '#aeb8c2', '#d2c8ba', '#98a6b5'];
  for (let i = 0; i < 650; i++) {
    const fx = (i * 73) % 512;
    const fy = (i * 139 + (i % 7) * 19) % 512;
    const r = 1.5 + (i % 4);
    terCtx.fillStyle = fleckColors[i % fleckColors.length];
    terCtx.fillRect(fx, fy, r, r * 0.8);
  }
  terCtx.strokeStyle = 'rgba(120, 130, 142, 0.35)';
  terCtx.lineWidth = 2;
  terBCtx.strokeStyle = '#2c2c2c';
  terBCtx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 256) {
    terCtx.beginPath();
    terCtx.moveTo(p, 0);
    terCtx.lineTo(p, 512);
    terCtx.moveTo(0, p);
    terCtx.lineTo(512, p);
    terCtx.stroke();
    terBCtx.beginPath();
    terBCtx.moveTo(p, 0);
    terBCtx.lineTo(p, 512);
    terBCtx.moveTo(0, p);
    terBCtx.lineTo(512, p);
    terBCtx.stroke();
  }
  const terrazzoColor = finalizeTexture(terC, 3, 3, true, aniso);
  const terrazzoBump = finalizeTexture(terB, 3, 3, false, aniso);
  all.push(terrazzoColor, terrazzoBump);

  // 3. Vibrant Artificial Green Grass Turf (External Den — matching attached photos!)
  const [deckC, deckCtx] = makeCanvas(512, 512);
  const [deckB, deckBCtx] = makeCanvas(512, 512);
  deckCtx.fillStyle = '#3b8c34';
  deckCtx.fillRect(0, 0, 512, 512);
  deckBCtx.fillStyle = '#707070';
  deckBCtx.fillRect(0, 0, 512, 512);
  // Subtle lawn mowing / turf roll alternating sheen bands
  for (let band = 0; band < 4; band++) {
    deckCtx.fillStyle = band % 2 === 0 ? 'rgba(92, 178, 72, 0.16)' : 'rgba(30, 96, 30, 0.14)';
    deckCtx.fillRect(band * 128, 0, 128, 512);
    deckCtx.fillStyle = 'rgba(22, 68, 22, 0.25)';
    deckCtx.fillRect(band * 128, 0, 2, 512);
  }
  // Thousands of fine grass blades
  const grassTones = ['#2d7428', '#3c8e35', '#4ca441', '#5eb54c', '#337d2d'];
  for (let i = 0; i < 6200; i++) {
    const gx = (i * 97 + (i % 13) * 17) % 512;
    const gy = (i * 151 + (i % 19) * 11) % 512;
    deckCtx.fillStyle = grassTones[i % grassTones.length];
    deckCtx.fillRect(gx, gy, 2, 5 + (i % 4));
    deckBCtx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#4a4a4a';
    deckBCtx.fillRect(gx, gy, 2, 4);
  }
  const deckColor = finalizeTexture(deckC, 4, 8, true, aniso);
  const deckBump = finalizeTexture(deckB, 4, 8, false, aniso);
  blendUploadedSwatch(deckC, deckCtx, deckColor, PBB_SWATCH_URLS.artificialGrass, {
    alpha: 0.48,
    mirrorTile: true,
    cropInset: 0.08,
  });
  all.push(deckColor, deckBump);

  // 4. Warm Cedar Sauna Slats
  const [sauC, sauCtx] = makeCanvas(256, 256);
  sauCtx.fillStyle = '#c4864b';
  sauCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    sauCtx.fillStyle = i % 2 === 0 ? '#cc8e52' : '#be8045';
    sauCtx.fillRect(0, y + 2, 256, 28);
    sauCtx.fillStyle = '#6f421f';
    sauCtx.fillRect(0, y, 256, 2);
  }
  const saunaColor = finalizeTexture(sauC, 3, 3, true, aniso);
  all.push(saunaColor);

  // 5. Speckled Rubber Gym Floor
  const [gymC, gymCtx] = makeCanvas(256, 256);
  gymCtx.fillStyle = '#252a32';
  gymCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const gx = (i * 53) % 256;
    const gy = (i * 97) % 256;
    gymCtx.fillStyle = i % 5 === 0 ? '#d9a42e' : i % 3 === 0 ? '#64748b' : '#3a4250';
    gymCtx.fillRect(gx, gy, 2, 2);
  }
  gymCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  gymCtx.strokeRect(1, 1, 254, 254);
  const gymColor = finalizeTexture(gymC, 6, 8, true, aniso);
  all.push(gymColor);

  // 6. Activity Area Clean Light-Grey Studio Arena Floor (matching video 00:16–00:19!)
  const [arC, arCtx] = makeCanvas(512, 512);
  arCtx.fillStyle = '#c2c8cf';
  arCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const ax = (i * 83) % 512;
    const ay = (i * 127) % 512;
    arCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(90,100,112,0.08)';
    arCtx.fillRect(ax, ay, 4, 4);
  }
  arCtx.strokeStyle = 'rgba(110, 120, 132, 0.22)';
  arCtx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    arCtx.beginPath();
    arCtx.moveTo(p, 0);
    arCtx.lineTo(p, 512);
    arCtx.moveTo(0, p);
    arCtx.lineTo(512, p);
    arCtx.stroke();
  }
  const arenaColor = finalizeTexture(arC, 4, 3, true, aniso);
  all.push(arenaColor);

  // 7. Control Room Raised Technical Floor Tile
  const [ctlC, ctlCtx] = makeCanvas(256, 256);
  ctlCtx.fillStyle = '#161c26';
  ctlCtx.fillRect(0, 0, 256, 256);
  ctlCtx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctlCtx.lineWidth = 2;
  ctlCtx.strokeRect(2, 2, 124, 124);
  ctlCtx.strokeRect(130, 2, 124, 124);
  ctlCtx.strokeRect(2, 130, 124, 124);
  ctlCtx.strokeRect(130, 130, 124, 124);
  const controlTileColor = finalizeTexture(ctlC, 5, 5, true, aniso);
  all.push(controlTileColor);

  // 8. Bath Ceramic Tile
  const [bathC, bathCtx] = makeCanvas(256, 256);
  bathCtx.fillStyle = '#e7eef2';
  bathCtx.fillRect(0, 0, 256, 256);
  bathCtx.strokeStyle = '#c1ced6';
  bathCtx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    bathCtx.beginPath();
    bathCtx.moveTo(p, 0);
    bathCtx.lineTo(p, 256);
    bathCtx.moveTo(0, p);
    bathCtx.lineTo(256, p);
    bathCtx.stroke();
  }
  const bathTileColor = finalizeTexture(bathC, 5, 4, true, aniso);
  all.push(bathTileColor);

  // 9. Warm-Gray Wood Plank Bedroom Floor (Girls' & Boys' bedrooms — blended with girls_bedroom__floor_gray_wood.jpg!)
  const [bedFC, bedFCtx] = makeCanvas(512, 512);
  const [bedFB, bedFBCtx] = makeCanvas(512, 512);
  bedFCtx.fillStyle = '#9a948a';
  bedFCtx.fillRect(0, 0, 512, 512);
  bedFBCtx.fillStyle = '#808080';
  bedFBCtx.fillRect(0, 0, 512, 512);
  const bPlankH = 64;
  const drawBedPlankSeams = (alpha = 0.34) => {
    bedFCtx.strokeStyle = `rgba(56, 52, 48, ${alpha})`;
    bedFCtx.lineWidth = 2;
    for (let row = 0; row < 8; row++) {
      const y = row * bPlankH;
      const off = (row % 2) * 128;
      for (let col = -1; col < 3; col++) {
        bedFCtx.strokeRect(col * 256 + off, y, 256, bPlankH);
      }
    }
  };
  for (let row = 0; row < 8; row++) {
    const y = row * bPlankH;
    const off = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + off;
      const sh = ((row * 19 + col * 29) % 18) - 9;
      bedFCtx.fillStyle = `rgb(${156 + sh}, ${150 + sh}, ${141 + sh})`;
      bedFCtx.fillRect(x + 1, y + 1, 254, bPlankH - 2);
      for (let g = 0; g < 14; g++) {
        const gy = y + 4 + ((g * 9 + row * 5) % (bPlankH - 8));
        bedFCtx.fillStyle = g % 2 === 0 ? 'rgba(72,66,58,0.11)' : 'rgba(220,214,205,0.09)';
        bedFCtx.fillRect(x + 2, gy, 252, 1.5);
        bedFBCtx.fillStyle = g % 2 === 0 ? 'rgba(60,60,60,0.22)' : 'rgba(186,186,186,0.18)';
        bedFBCtx.fillRect(x + 2, gy, 252, 1.5);
      }
      bedFBCtx.strokeStyle = '#202020';
      bedFBCtx.lineWidth = 3;
      bedFBCtx.strokeRect(x, y, 256, bPlankH);
    }
  }
  drawBedPlankSeams(0.34);
  const bedroomFloorColor = finalizeTexture(bedFC, 4, 5, true, aniso);
  const bedroomFloorBump = finalizeTexture(bedFB, 4, 5, false, aniso);
  blendUploadedSwatch(bedFC, bedFCtx, bedroomFloorColor, PBB_SWATCH_URLS.grayWoodFloor, {
    alpha: 0.46,
    mirrorTile: true,
    cropInset: 0.08,
    postDraw: () => drawBedPlankSeams(0.28),
  });
  all.push(bedroomFloorColor, bedroomFloorBump);

  // 10. Acoustic Fluted Wood Slats
  const [slatC, slatCtx] = makeCanvas(256, 256);
  const [slatB, slatBCtx] = makeCanvas(256, 256);
  slatCtx.fillStyle = '#201815';
  slatCtx.fillRect(0, 0, 256, 256);
  slatBCtx.fillStyle = '#1a1a1a';
  slatBCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    slatCtx.fillStyle = '#9a6842';
    slatCtx.fillRect(x + 3, 0, 10, 256);
    slatCtx.fillStyle = '#b47d52';
    slatCtx.fillRect(x + 4, 0, 4, 256);
    slatBCtx.fillStyle = '#e0e0e0';
    slatBCtx.fillRect(x + 3, 0, 10, 256);
  }
  const slatWoodColor = finalizeTexture(slatC, 4, 2, true, aniso);
  const slatWoodBump = finalizeTexture(slatB, 4, 2, false, aniso);
  all.push(slatWoodColor, slatWoodBump);

  // 11. Woven Fabric Upholstery (Color + Linen Weave Bump)
  const [fabC, fabCtx] = makeCanvas(128, 128);
  const [fabB, fabBCtx] = makeCanvas(128, 128);
  fabCtx.fillStyle = '#ece6dc';
  fabCtx.fillRect(0, 0, 128, 128);
  fabBCtx.fillStyle = '#808080';
  fabBCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    fabCtx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.065)';
    fabCtx.fillRect(0, y, 128, 2);
    fabBCtx.fillStyle = y % 8 === 0 ? '#606060' : '#a8a8a8';
    fabBCtx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    fabCtx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
    fabCtx.fillRect(x, 0, 2, 128);
    fabBCtx.fillStyle = x % 8 === 0 ? 'rgba(50,50,50,0.45)' : 'rgba(215,215,215,0.45)';
    fabBCtx.fillRect(x, 0, 2, 128);
  }
  const fabricColor = finalizeTexture(fabC, 6, 6, true, aniso);
  const fabricBump = finalizeTexture(fabB, 6, 6, false, aniso);
  all.push(fabricColor, fabricBump);

  // 12. Subtle Architectural Plaster Micro-Bump
  const [plB, plBCtx] = makeCanvas(256, 256);
  plBCtx.fillStyle = '#808080';
  plBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const px = (i * 67) % 256;
    const py = (i * 113) % 256;
    plBCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    plBCtx.fillRect(px, py, 3, 3);
  }
  const plasterBump = finalizeTexture(plB, 3, 3, false, aniso);
  all.push(plasterBump);

  // 13. External Den Full-Length Philippine Bahay Kubo & Chocolate Hills Mural (matching HViQxC0b0AA8XKw_b636882e.webp!)
  const [dmC, dmCtx] = makeCanvas(1024, 256);
  // Warm pale yellow/cream painted wall background
  const skyGrad = dmCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0, '#ebe3a5');
  skyGrad.addColorStop(0.62, '#f2ecbc');
  skyGrad.addColorStop(1, '#dce3a0');
  dmCtx.fillStyle = skyGrad;
  dmCtx.fillRect(0, 0, 1024, 256);

  // Soft stylized white clouds across right half
  dmCtx.fillStyle = 'rgba(255, 253, 240, 0.82)';
  const clouds = [
    [520, 62, 54, 22],
    [555, 50, 38, 22],
    [685, 76, 46, 18],
    [820, 66, 50, 18],
  ];
  for (const [cx, cy, rx, ry] of clouds) {
    dmCtx.beginPath();
    dmCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    dmCtx.fill();
  }

  // Rolling Bohol Chocolate Hills / Green Mountains (center to north end)
  const hills = [
    { x: 480, w: 140, h: 118, col: '#95b75a' },
    { x: 600, w: 155, h: 132, col: '#7ea84c' },
    { x: 730, w: 145, h: 148, col: '#8fb456' },
    { x: 855, w: 150, h: 122, col: '#759f46' },
    { x: 965, w: 120, h: 105, col: '#86ad50' },
  ];
  for (const h of hills) {
    dmCtx.fillStyle = h.col;
    dmCtx.beginPath();
    dmCtx.moveTo(h.x - h.w * 0.6, 224);
    dmCtx.quadraticCurveTo(h.x, 224 - h.h * 1.4, h.x + h.w * 0.6, 224);
    dmCtx.closePath();
    dmCtx.fill();
  }

  // Midground verdant rice paddies & bush treeline
  dmCtx.fillStyle = '#538e3d';
  dmCtx.beginPath();
  dmCtx.moveTo(0, 210);
  for (let x = 0; x <= 1024; x += 32) {
    const wave = Math.sin(x * 0.03) * 10 + Math.cos(x * 0.07) * 6;
    dmCtx.lineTo(x, 196 + wave);
  }
  dmCtx.lineTo(1024, 256);
  dmCtx.lineTo(0, 256);
  dmCtx.closePath();
  dmCtx.fill();

  dmCtx.fillStyle = '#2d6a2d';
  for (let x = 20; x < 1024; x += 44) {
    dmCtx.beginPath();
    dmCtx.arc(x, 226 + (x % 3) * 4, 24 + (x % 14), 0, Math.PI * 2);
    dmCtx.fill();
  }
  // Light sandy path foreground under Bahay Kubo
  dmCtx.fillStyle = '#e7dfb0';
  dmCtx.fillRect(0, 232, 430, 24);
  dmCtx.fillStyle = '#387e34';
  dmCtx.fillRect(430, 228, 594, 28);

  // Iconic Bahay Kubo (Philippine Nipa Hut on stilts) on left/south section
  const hx = 195;
  // Bamboo stilts & cross braces
  dmCtx.strokeStyle = '#8b5a2b';
  dmCtx.lineWidth = 7;
  for (const sx of [hx - 75, hx - 25, hx + 25, hx + 75, hx + 115]) {
    dmCtx.beginPath();
    dmCtx.moveTo(sx, 178);
    dmCtx.lineTo(sx, 242);
    dmCtx.stroke();
  }
  dmCtx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const x0 = hx - 75 + i * 50;
    const x1 = x0 + 50;
    dmCtx.beginPath();
    dmCtx.moveTo(x0, 188);
    dmCtx.lineTo(x1, 238);
    dmCtx.moveTo(x1, 188);
    dmCtx.lineTo(x0, 238);
    dmCtx.stroke();
  }
  // Left bamboo picket fence
  dmCtx.strokeStyle = '#9c6e3b';
  dmCtx.lineWidth = 5;
  for (let fx = 42; fx <= 122; fx += 16) {
    dmCtx.beginPath();
    dmCtx.moveTo(fx, 186);
    dmCtx.lineTo(fx, 240);
    dmCtx.stroke();
  }
  dmCtx.beginPath();
  dmCtx.moveTo(36, 200);
  dmCtx.lineTo(126, 200);
  dmCtx.moveTo(36, 224);
  dmCtx.lineTo(126, 224);
  dmCtx.stroke();

  // Woven sawali hut body
  dmCtx.fillStyle = '#d3b277';
  dmCtx.fillRect(hx - 78, 128, 134, 58);
  dmCtx.fillStyle = '#e8cf9b';
  dmCtx.fillRect(hx + 56, 128, 66, 58);
  // Hut doorway & window
  dmCtx.fillStyle = '#754e29';
  dmCtx.fillRect(hx + 76, 140, 26, 46);
  dmCtx.fillStyle = '#8c6036';
  dmCtx.fillRect(hx - 48, 140, 56, 30);
  dmCtx.strokeStyle = '#f2e0b4';
  dmCtx.lineWidth = 3;
  dmCtx.strokeRect(hx - 48, 140, 56, 30);
  // Steep thatched nipa roof
  dmCtx.fillStyle = '#8a6235';
  dmCtx.beginPath();
  dmCtx.moveTo(hx - 102, 136);
  dmCtx.lineTo(hx - 24, 62);
  dmCtx.lineTo(hx + 84, 54);
  dmCtx.lineTo(hx + 58, 136);
  dmCtx.closePath();
  dmCtx.fill();
  // Gable front triangle
  dmCtx.fillStyle = '#ebd7a2';
  dmCtx.beginPath();
  dmCtx.moveTo(hx + 54, 134);
  dmCtx.lineTo(hx + 88, 54);
  dmCtx.lineTo(hx + 132, 134);
  dmCtx.closePath();
  dmCtx.fill();
  dmCtx.strokeStyle = '#73502b';
  dmCtx.lineWidth = 5;
  dmCtx.stroke();

  // Lush Coconut Palm Trees framing the Bahay Kubo
  drawIllustratedPalm(dmCtx, 42, 242, 130, -14, 0.85);
  drawIllustratedPalm(dmCtx, 132, 242, 198, -18, 1.15);
  drawIllustratedPalm(dmCtx, 366, 238, 152, 16, 0.92);

  const denMuralColor = finalizeTexture(dmC, 1, 1, true, aniso, true);
  all.push(denMuralColor);

  // 14. Main Corridor Tropical Philippine Mural (richer ocean/mountain/sun/palm art matching 15_bedroom_corridor_mural_view1.jpg!)
  const [cmC, cmCtx] = makeCanvas(1024, 256);
  const corGrad = cmCtx.createLinearGradient(0, 0, 0, 256);
  corGrad.addColorStop(0, '#0f4c94');
  corGrad.addColorStop(0.38, '#1e7cc0');
  corGrad.addColorStop(0.68, '#62bddb');
  corGrad.addColorStop(1, '#92c822');
  cmCtx.fillStyle = corGrad;
  cmCtx.fillRect(0, 0, 1024, 256);

  // Stylized sky cloud ribbons
  cmCtx.fillStyle = 'rgba(244, 250, 255, 0.34)';
  cmCtx.beginPath();
  cmCtx.ellipse(420, 50, 110, 18, 0, 0, Math.PI * 2);
  cmCtx.ellipse(860, 44, 96, 15, 0, 0, Math.PI * 2);
  cmCtx.fill();

  // Golden sun with subtle halo
  cmCtx.fillStyle = 'rgba(250, 204, 21, 0.25)';
  cmCtx.beginPath();
  cmCtx.arc(160, 68, 52, 0, Math.PI * 2);
  cmCtx.fill();
  cmCtx.fillStyle = '#facc15';
  cmCtx.beginPath();
  cmCtx.arc(160, 68, 34, 0, Math.PI * 2);
  cmCtx.fill();

  // Layered turquoise/emerald Philippine mountain silhouettes
  cmCtx.fillStyle = '#185ba8';
  cmCtx.beginPath();
  cmCtx.moveTo(190, 196);
  cmCtx.lineTo(360, 76);
  cmCtx.lineTo(525, 196);
  cmCtx.closePath();
  cmCtx.fill();

  cmCtx.fillStyle = '#1f7a8c';
  cmCtx.beginPath();
  cmCtx.moveTo(610, 196);
  cmCtx.lineTo(790, 86);
  cmCtx.lineTo(960, 196);
  cmCtx.closePath();
  cmCtx.fill();

  // Bright lime green lower corridor dado band + tropical foliage hills
  cmCtx.fillStyle = '#97ca24';
  cmCtx.fillRect(0, 180, 1024, 76);
  cmCtx.fillStyle = '#227439';
  cmCtx.beginPath();
  cmCtx.ellipse(420, 182, 155, 24, 0, 0, Math.PI * 2);
  cmCtx.ellipse(830, 182, 145, 22, 0, 0, Math.PI * 2);
  cmCtx.fill();

  // Corridor palm trees & warm Bahay Kubo silhouette
  drawIllustratedPalm(cmCtx, 280, 206, 148, 22, 0.94);
  drawIllustratedPalm(cmCtx, 720, 206, 152, -18, 0.96);
  cmCtx.fillStyle = '#c88d3a';
  cmCtx.beginPath();
  cmCtx.moveTo(472, 196);
  cmCtx.lineTo(535, 128);
  cmCtx.lineTo(598, 196);
  cmCtx.closePath();
  cmCtx.fill();
  cmCtx.fillStyle = '#754e29';
  cmCtx.fillRect(508, 166, 54, 30);

  const corridorMuralColor = finalizeTexture(cmC, 2, 1, true, aniso, false);
  all.push(corridorMuralColor);

  // 15. Dense Lush Green Ivy Foliage Wall Panel (matching External Den photo images__14__8f0a0a89.jpeg!)
  const [ivyC, ivyCtx] = makeCanvas(256, 512);
  const [ivyB, ivyBCtx] = makeCanvas(256, 512);
  ivyCtx.fillStyle = '#183619';
  ivyCtx.fillRect(0, 0, 256, 512);
  ivyBCtx.fillStyle = '#303030';
  ivyBCtx.fillRect(0, 0, 256, 512);
  const leafColors = ['#1f4d20', '#2b6829', '#3d8635', '#529c3e', '#6cb349'];
  for (let i = 0; i < 1900; i++) {
    const lx = (i * 61 + (i % 11) * 19) % 256;
    const ly = (i * 113 + (i % 17) * 13) % 512;
    const rx = 5 + (i % 7);
    const ry = 3 + (i % 5);
    ivyCtx.fillStyle = leafColors[i % leafColors.length];
    ivyCtx.beginPath();
    ivyCtx.ellipse(lx, ly, rx, ry, (i % 6) * 0.5, 0, Math.PI * 2);
    ivyCtx.fill();
    ivyBCtx.fillStyle = i % 3 === 0 ? '#dadada' : '#808080';
    ivyBCtx.beginPath();
    ivyBCtx.ellipse(lx, ly, rx, ry, (i % 6) * 0.5, 0, Math.PI * 2);
    ivyBCtx.fill();
  }
  const ivyWallColor = finalizeTexture(ivyC, 1, 1, true, aniso);
  const ivyWallBump = finalizeTexture(ivyB, 1, 1, false, aniso);
  all.push(ivyWallColor, ivyWallBump);

  // 16. Storage Room Green & White Woven Striped Runner Rug (matching video 00:12–00:14!)
  const [rugC, rugCtx] = makeCanvas(256, 512);
  rugCtx.fillStyle = '#2d7a3f';
  rugCtx.fillRect(0, 0, 256, 512);
  // Crisp white crosswise & side stripes matching the woven Storage Room mat
  rugCtx.fillStyle = '#f2efe6';
  for (let y = 16; y < 512; y += 44) {
    rugCtx.fillRect(10, y, 236, 11);
  }
  rugCtx.fillRect(88, 0, 12, 512);
  rugCtx.fillRect(156, 0, 12, 512);
  // Subtle woven fiber shading
  for (let y = 0; y < 512; y += 6) {
    rugCtx.fillStyle = 'rgba(0,0,0,0.06)';
    rugCtx.fillRect(0, y, 256, 2);
  }
  const storageRugColor = finalizeTexture(rugC, 1, 1, true, aniso, true);
  blendUploadedSwatch(rugC, rugCtx, storageRugColor, PBB_SWATCH_URLS.storageRug, {
    alpha: 0.44,
    cropInset: 0.08,
  });
  all.push(storageRugColor);

  // 17. External Den Overhead White Tensioned Shade Sail Canopy
  const [sailC, sailCtx] = makeCanvas(256, 256);
  sailCtx.fillStyle = '#eef2f6';
  sailCtx.fillRect(0, 0, 256, 256);
  sailCtx.strokeStyle = 'rgba(130, 146, 166, 0.28)';
  sailCtx.lineWidth = 1.5;
  for (let p = 0; p < 256; p += 16) {
    sailCtx.beginPath();
    sailCtx.moveTo(p, 0);
    sailCtx.lineTo(p, 256);
    sailCtx.moveTo(0, p);
    sailCtx.lineTo(256, p);
    sailCtx.stroke();
  }
  sailCtx.strokeStyle = 'rgba(60, 72, 86, 0.35)';
  sailCtx.lineWidth = 3;
  sailCtx.beginPath();
  sailCtx.moveTo(0, 0);
  sailCtx.lineTo(256, 256);
  sailCtx.moveTo(256, 0);
  sailCtx.lineTo(0, 256);
  sailCtx.stroke();
  const shadeSailColor = finalizeTexture(sailC, 2, 4, true, aniso);
  all.push(shadeSailColor);

  // 18. Authentic Attached 2025 Pinoy Big Brother Eye Logo PNG (with offline-proof procedural fallback)
  const [eyeCanvas, eyeCtx] = makeCanvas(512, 328);
  const drawFallbackEye = () => {
    eyeCtx.clearRect(0, 0, 512, 328);
    const cx = 256;
    const cy = 164;
    // Outer blue & red almond arcs
    eyeCtx.beginPath();
    eyeCtx.moveTo(24, cy);
    eyeCtx.quadraticCurveTo(cx, 12, 488, cy);
    eyeCtx.quadraticCurveTo(cx, 316, 24, cy);
    eyeCtx.closePath();
    const eyeGrad = eyeCtx.createLinearGradient(24, cy, 488, cy);
    eyeGrad.addColorStop(0, '#1d4ed8');
    eyeGrad.addColorStop(0.5, '#facc15');
    eyeGrad.addColorStop(1, '#dc2626');
    eyeCtx.fillStyle = eyeGrad;
    eyeCtx.fill();
    // Golden iris & white sunburst pupil
    eyeCtx.beginPath();
    eyeCtx.arc(cx, cy, 74, 0, Math.PI * 2);
    eyeCtx.fillStyle = '#facc15';
    eyeCtx.fill();
    eyeCtx.lineWidth = 8;
    eyeCtx.strokeStyle = '#ffffff';
    eyeCtx.stroke();
    eyeCtx.beginPath();
    eyeCtx.arc(cx, cy, 32, 0, Math.PI * 2);
    eyeCtx.fillStyle = '#ffffff';
    eyeCtx.fill();
  };
  drawFallbackEye();
  const pbbEyeTexture = new THREE.CanvasTexture(eyeCanvas);
  pbbEyeTexture.colorSpace = THREE.SRGBColorSpace;
  pbbEyeTexture.anisotropy = aniso;
  pbbEyeTexture.needsUpdate = true;

  const eyeImg = new Image();
  eyeImg.onload = () => {
    if (eyeImg.naturalWidth > 0) {
      cachedPbbEyeImg = eyeImg;
      eyeCtx.clearRect(0, 0, eyeCanvas.width, eyeCanvas.height);
      const scale = Math.min(
        eyeCanvas.width / eyeImg.naturalWidth,
        eyeCanvas.height / eyeImg.naturalHeight,
      );
      const dw = eyeImg.naturalWidth * scale;
      const dh = eyeImg.naturalHeight * scale;
      eyeCtx.drawImage(
        eyeImg,
        (eyeCanvas.width - dw) * 0.5,
        (eyeCanvas.height - dh) * 0.5,
        dw,
        dh,
      );
      pbbEyeTexture.needsUpdate = true;
      paintHouseTvCanvas(tvCanvas, 'house_eye');
      tvTexture.needsUpdate = true;
    }
  };
  eyeImg.onerror = () => {
    // Retain procedural vector fallback silently if offline before first cache
  };
  eyeImg.src = PBB_EYE_LOGO_PATH;
  all.push(pbbEyeTexture);

  // 19. Dynamic 85" Living Area TV Screen Texture
  const [tvCanvas] = makeCanvas(512, 288);
  paintHouseTvCanvas(tvCanvas, 'house_eye');
  const tvTexture = new THREE.CanvasTexture(tvCanvas);
  tvTexture.colorSpace = THREE.SRGBColorSpace;
  tvTexture.anisotropy = aniso;
  all.push(tvTexture);

  // 20. Living Area North Wall Warm Birch-Honey Perforated Pegboard (Color + Recessed Hole Bump, 06_living_area_yellow_sofa_pegboard_wall_view1.jpg!)
  const [pegC, pegCtx] = makeCanvas(256, 256);
  const [pegB, pegBCtx] = makeCanvas(256, 256);
  pegCtx.fillStyle = '#d3b47e';
  pegCtx.fillRect(0, 0, 256, 256);
  pegBCtx.fillStyle = '#b8b8b8';
  pegBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 5) {
    pegCtx.fillStyle = y % 10 === 0 ? 'rgba(155,108,52,0.1)' : 'rgba(255,244,218,0.09)';
    pegCtx.fillRect(0, y, 256, 2.5);
  }
  for (let y = 16; y < 256; y += 32) {
    for (let x = 16; x < 256; x += 32) {
      // Soft top rim highlight + recessed dark hole
      pegCtx.fillStyle = 'rgba(255,240,210,0.45)';
      pegCtx.beginPath();
      pegCtx.arc(x, y + 1.5, 6.6, 0, Math.PI * 2);
      pegCtx.fill();
      pegCtx.fillStyle = '#4a3520';
      pegCtx.beginPath();
      pegCtx.arc(x, y, 6.2, 0, Math.PI * 2);
      pegCtx.fill();
      pegCtx.fillStyle = '#1e160f';
      pegCtx.beginPath();
      pegCtx.arc(x, y + 1, 4.5, 0, Math.PI * 2);
      pegCtx.fill();

      pegBCtx.fillStyle = '#161616';
      pegBCtx.beginPath();
      pegBCtx.arc(x, y, 6.2, 0, Math.PI * 2);
      pegBCtx.fill();
    }
  }
  const pegboardColor = finalizeTexture(pegC, 5, 2.6, true, aniso);
  const pegboardBump = finalizeTexture(pegB, 5, 2.6, false, aniso);
  all.push(pegboardColor, pegboardBump);

  // 21. Royal-Blue Perforated Panel with Large Crisp WHITE Circular Cutouts (exact match to living_area__wall_blue_pegboard_panel.jpg & 02_living_area_blue_sofa_corner_view1.jpg!)
  const [bgC, bgCtx] = makeCanvas(256, 256);
  bgCtx.fillStyle = '#2042a8';
  bgCtx.fillRect(0, 0, 256, 256);
  // Subtle panel seam sheen
  for (let y = 0; y < 256; y += 64) {
    bgCtx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    bgCtx.fillRect(0, y, 256, 2);
  }
  for (let y = 16; y < 256; y += 32) {
    for (let x = 16; x < 256; x += 32) {
      // Subtle recessed rim shadow
      bgCtx.fillStyle = '#142c78';
      bgCtx.beginPath();
      bgCtx.arc(x, y - 0.8, 9.2, 0, Math.PI * 2);
      bgCtx.fill();
      // Crisp bright white circular cutout
      bgCtx.fillStyle = '#f2f5fa';
      bgCtx.beginPath();
      bgCtx.arc(x, y + 0.5, 8.2, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }
  const blueGridWallColor = finalizeTexture(bgC, 3.2, 2.6, true, aniso);
  all.push(blueGridWallColor);

  // 22. Traditional Filipino Dark-Espresso Capiz-Shell Lattice Screen flanking Elevator Entrance (blended with elevator_entrance__capiz_lattice_side_panel.jpg!)
  const [capC, capCtx] = makeCanvas(256, 512);
  const drawCapizLatticeFrame = () => {
    // Dark espresso outer vertical/horizontal stiles
    capCtx.strokeStyle = '#3a2414';
    capCtx.lineWidth = 10;
    capCtx.strokeRect(5, 5, 246, 502);
    // Solid dark-wood lower dado panel matching real PBB elevator entrance
    capCtx.fillStyle = '#472c18';
    capCtx.fillRect(8, 392, 240, 112);
    capCtx.strokeStyle = '#2e1b0e';
    capCtx.lineWidth = 4;
    capCtx.strokeRect(20, 404, 216, 88);
    // Crisp dark lattice muntins across upper Capiz shell grid
    capCtx.fillStyle = '#3e2716';
    const cell = 32;
    for (let y = 8; y <= 392; y += cell) {
      capCtx.fillRect(8, y - 2, 240, 4);
    }
    for (let x = 8; x <= 248; x += cell) {
      capCtx.fillRect(x - 2, 8, 4, 384);
    }
  };
  capCtx.fillStyle = '#3e2716';
  capCtx.fillRect(0, 0, 256, 512);
  const cell = 32;
  for (let y = 8; y < 392; y += cell) {
    for (let x = 8; x < 248; x += cell) {
      const shimmer = ((x * 7 + y * 13) % 20) - 10;
      capCtx.fillStyle = `rgb(${238 + shimmer}, ${230 + shimmer}, ${210 + shimmer})`;
      capCtx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      capCtx.fillStyle = 'rgba(255,252,240,0.48)';
      capCtx.fillRect(x + 5, y + 5, (cell - 10) * 0.45, (cell - 10) * 0.45);
    }
  }
  drawCapizLatticeFrame();
  const capizScreenColor = finalizeTexture(capC, 1, 1, true, aniso, true);
  blendUploadedSwatch(capC, capCtx, capizScreenColor, PBB_SWATCH_URLS.capizLattice, {
    alpha: 0.34,
    cropInset: 0.08,
    destRect: [8, 8, 240, 384],
    postDraw: drawCapizLatticeFrame,
  });
  all.push(capizScreenColor);

  // 23. Vivid Color-Blocked Interlocking Stripe Rug (exact match to living_area__rug_multicolor_stripes.jpg!)
  const [srC, srCtx] = makeCanvas(512, 256);
  const stripeColors = [
    '#0e7c7b',
    '#34c785',
    '#f8f5ee',
    '#f45d22',
    '#ec388c',
    '#8b95a5',
    '#facc15',
    '#1d4ed8',
    '#e8e4da',
    '#16a34a',
    '#f97316',
    '#38bdf8',
    '#f59e0b',
    '#f8f5ee',
    '#dc2626',
    '#14b8a6',
  ];
  const sh = 256 / stripeColors.length;
  stripeColors.forEach((col, i) => {
    srCtx.fillStyle = col;
    srCtx.fillRect(0, i * sh, 512, sh + 1);
    // Color-blocked horizontal segment shifts matching the real PBB rug
    if (i % 3 === 1) {
      srCtx.fillStyle = stripeColors[(i + 5) % stripeColors.length];
      srCtx.fillRect(280, i * sh, 232, sh + 1);
    } else if (i % 4 === 2) {
      srCtx.fillStyle = stripeColors[(i + 9) % stripeColors.length];
      srCtx.fillRect(0, i * sh, 185, sh + 1);
    }
  });
  // Woven rug loop micro-texture
  for (let x = 0; x < 512; x += 5) {
    srCtx.fillStyle = x % 10 === 0 ? 'rgba(0,0,0,0.065)' : 'rgba(255,255,255,0.055)';
    srCtx.fillRect(x, 0, 2, 256);
  }
  const stripedRugColor = finalizeTexture(srC, 1, 1, true, aniso, true);
  all.push(stripedRugColor);

  // 24. Crisp White & Slate Concentric Geometric Diamond Welcome Rug at Elevator Entrance (02_living_area_blue_sofa_corner_view1.jpg!)
  const [hrC, hrCtx] = makeCanvas(512, 512);
  hrCtx.fillStyle = '#e7ebef';
  hrCtx.fillRect(0, 0, 512, 512);
  hrCtx.strokeStyle = '#738294';
  hrCtx.lineWidth = 7;
  // Concentric diamond lattice pattern
  for (let gx = 0; gx <= 512; gx += 128) {
    for (let gy = 0; gy <= 512; gy += 128) {
      for (const rad of [58, 38, 18]) {
        hrCtx.beginPath();
        hrCtx.moveTo(gx, gy - rad);
        hrCtx.lineTo(gx + rad, gy);
        hrCtx.lineTo(gx, gy + rad);
        hrCtx.lineTo(gx - rad, gy);
        hrCtx.closePath();
        hrCtx.stroke();
      }
    }
  }
  // Crisp outer woven border
  hrCtx.strokeStyle = '#5c6b7d';
  hrCtx.lineWidth = 14;
  hrCtx.strokeRect(10, 10, 492, 492);
  const herringboneRugColor = finalizeTexture(hrC, 1, 1, true, aniso, true);
  all.push(herringboneRugColor);

  // 25. Mint-Green & Warm Cream Vertical Striped Wall (Living -> Dining transition, video 00:08–00:10)
  const [msC, msCtx] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 32) {
    msCtx.fillStyle = (x / 32) % 2 === 0 ? '#9be0b0' : '#f2ede1';
    msCtx.fillRect(x, 0, 32, 256);
  }
  const mintStripeWallColor = finalizeTexture(msC, 4, 1, true, aniso);
  all.push(mintStripeWallColor);

  // 26. Playful Scalloped Yellow & Sky-Blue Fiesta Valance Wall (Dining West wall, video 00:09–00:10, 00:27)
  const [fvC, fvCtx] = makeCanvas(512, 256);
  fvCtx.fillStyle = '#ebe4d0';
  fvCtx.fillRect(0, 0, 512, 256);
  // Subtle cream/aqua lower vertical panels
  for (let x = 0; x < 512; x += 64) {
    fvCtx.fillStyle = (x / 64) % 2 === 0 ? 'rgba(147, 215, 224, 0.25)' : 'rgba(244, 211, 94, 0.16)';
    fvCtx.fillRect(x, 58, 64, 198);
  }
  // Scalloped yellow & sky-blue fiesta canopy valance along top!
  for (let i = 0; i < 8; i++) {
    fvCtx.fillStyle = i % 2 === 0 ? '#f4c430' : '#6ec6e6';
    fvCtx.beginPath();
    fvCtx.moveTo(i * 64, 0);
    fvCtx.lineTo((i + 1) * 64, 0);
    fvCtx.lineTo((i + 1) * 64, 52);
    fvCtx.quadraticCurveTo(i * 64 + 32, 82, i * 64, 52);
    fvCtx.closePath();
    fvCtx.fill();
  }
  const fiestaValanceColor = finalizeTexture(fvC, 1, 1, true, aniso, true);
  all.push(fiestaValanceColor);

  // 27. Satin Sage-Grey Venetian Concrete Plaster (Color + Trowel Bump, blended with laundry__wall_gray_concrete.jpg!)
  const [vgC, vgCtx] = makeCanvas(512, 512);
  const [vgB, vgBCtx] = makeCanvas(512, 512);
  vgCtx.fillStyle = '#6c7f7c';
  vgCtx.fillRect(0, 0, 512, 512);
  vgBCtx.fillStyle = '#808080';
  vgBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const x = (i * 89) % 512;
    const y = (i * 157) % 512;
    const r = 24 + (i % 52);
    vgCtx.fillStyle =
      i % 2 === 0 ? 'rgba(154, 174, 170, 0.16)' : 'rgba(58, 72, 72, 0.15)';
    vgCtx.beginPath();
    vgCtx.ellipse(x, y, r, r * 0.56, (i % 5) * 0.5, 0, Math.PI * 2);
    vgCtx.fill();
    vgBCtx.fillStyle = i % 2 === 0 ? 'rgba(205,205,205,0.14)' : 'rgba(45,45,45,0.14)';
    vgBCtx.beginPath();
    vgBCtx.ellipse(x, y, r * 0.8, r * 0.45, (i % 5) * 0.5, 0, Math.PI * 2);
    vgBCtx.fill();
  }
  const venetianGreyColor = finalizeTexture(vgC, 3, 2, true, aniso);
  const venetianBump = finalizeTexture(vgB, 3, 2, false, aniso);
  blendUploadedSwatch(vgC, vgCtx, venetianGreyColor, PBB_SWATCH_URLS.grayConcrete, {
    alpha: 0.45,
    mirrorTile: true,
    cropInset: 0.08,
  });
  all.push(venetianGreyColor, venetianBump);

  // 28. Grey Corrugated Metal Roll-Up Shutter Door (Storage Room back wall, video 00:50)
  const [shC, shCtx] = makeCanvas(256, 256);
  shCtx.fillStyle = '#a4acb4';
  shCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    shCtx.fillStyle = '#bfc7cf';
    shCtx.fillRect(0, y, 256, 4);
    shCtx.fillStyle = '#7e8790';
    shCtx.fillRect(0, y + 6, 256, 3);
  }
  const rollUpShutterColor = finalizeTexture(shC, 1, 1, true, aniso, true);
  all.push(rollUpShutterColor);

  // 29. Glowing Pink & Lime-Green Beverage Display Refrigerator (Dining Area, video 00:09–00:10, 00:27)
  const [dfC, dfCtx] = makeCanvas(256, 512);
  dfCtx.fillStyle = '#f43f8e';
  dfCtx.fillRect(0, 0, 128, 512);
  dfCtx.fillStyle = '#4ade80';
  dfCtx.fillRect(128, 0, 128, 512);
  // Glass door interiors stocked with bright drinks
  dfCtx.fillStyle = '#fff1f5';
  dfCtx.fillRect(14, 72, 100, 380);
  dfCtx.fillStyle = '#ecfdf5';
  dfCtx.fillRect(142, 72, 100, 380);
  const bottleCols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#ec4899'];
  for (let row = 0; row < 5; row++) {
    const ry = 92 + row * 72;
    dfCtx.fillStyle = '#cbd5e1';
    dfCtx.fillRect(14, ry + 48, 100, 6);
    dfCtx.fillRect(142, ry + 48, 100, 6);
    for (let b = 0; b < 5; b++) {
      dfCtx.fillStyle = bottleCols[(row + b) % bottleCols.length];
      dfCtx.fillRect(20 + b * 18, ry + 12, 12, 34);
      dfCtx.fillStyle = bottleCols[(row + b + 3) % bottleCols.length];
      dfCtx.fillRect(148 + b * 18, ry + 12, 12, 34);
    }
  }
  const drinkFridgeColor = finalizeTexture(dfC, 1, 1, true, aniso, true);
  all.push(drinkFridgeColor);

  // 30. Confession Room Woven Bamboo/Rattan Backdrop Panels (Color + Deep Basketweave Bump, blended with confession_room__wall_woven_rattan_panels.jpg!)
  const [ratC, ratCtx] = makeCanvas(512, 512);
  const [ratB, ratBCtx] = makeCanvas(512, 512);
  ratCtx.fillStyle = '#6c4928';
  ratCtx.fillRect(0, 0, 512, 512);
  ratBCtx.fillStyle = '#282828';
  ratBCtx.fillRect(0, 0, 512, 512);
  const cellW = 64;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const x = c * cellW;
      const y = r * cellW;
      const horizontal = (r + c) % 2 === 0;
      const grad = horizontal
        ? ratCtx.createLinearGradient(x, y, x + cellW, y)
        : ratCtx.createLinearGradient(x, y, x, y + cellW);
      grad.addColorStop(0, '#9c6c3b');
      grad.addColorStop(0.5, '#e8c78e');
      grad.addColorStop(1, '#946536');
      ratCtx.fillStyle = grad;
      ratCtx.fillRect(x + 2, y + 2, cellW - 4, cellW - 4);
      ratBCtx.fillStyle = horizontal ? '#d8d8d8' : '#b4b4b4';
      ratBCtx.fillRect(x + 3, y + 3, cellW - 6, cellW - 6);
      // Bamboo grain lines
      ratCtx.fillStyle = 'rgba(84, 52, 22, 0.16)';
      for (let s = 8; s < cellW - 6; s += 10) {
        if (horizontal) ratCtx.fillRect(x + 2, y + s, cellW - 4, 2);
        else ratCtx.fillRect(x + s, y + 2, 2, cellW - 4);
      }
    }
  }
  const rattanWeaveColor = finalizeTexture(ratC, 2, 2, true, aniso);
  const rattanWeaveBump = finalizeTexture(ratB, 2, 2, false, aniso);
  blendUploadedSwatch(ratC, ratCtx, rattanWeaveColor, PBB_SWATCH_URLS.wovenRattan, {
    alpha: 0.48,
    mirrorTile: true,
    cropInset: 0.08,
  });
  all.push(rattanWeaveColor, rattanWeaveBump);

  // 31. Activity Area Iconic Two-Tone Diagonal Lime-Green over Burnt-Orange Wall (20_activity_area_view2.jpg!)
  const [awC, awCtx] = makeCanvas(1024, 512);
  // Crisp lime-green upper studio wall
  awCtx.fillStyle = '#a5db2a';
  awCtx.fillRect(0, 0, 1024, 512);
  // Dynamic bold burnt-orange lower wall with architectural angled transition sweep
  awCtx.fillStyle = '#d4521c';
  awCtx.beginPath();
  awCtx.moveTo(0, 292);
  awCtx.lineTo(310, 292);
  awCtx.lineTo(430, 246);
  awCtx.lineTo(1024, 246);
  awCtx.lineTo(1024, 512);
  awCtx.lineTo(0, 512);
  awCtx.closePath();
  awCtx.fill();
  // Crisp shadow trim line along two-tone seam
  awCtx.strokeStyle = 'rgba(90, 42, 12, 0.35)';
  awCtx.lineWidth = 6;
  awCtx.beginPath();
  awCtx.moveTo(0, 292);
  awCtx.lineTo(310, 292);
  awCtx.lineTo(430, 246);
  awCtx.lineTo(1024, 246);
  awCtx.stroke();
  // Subtle concrete panel joints
  awCtx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
  awCtx.lineWidth = 2;
  for (let x = 128; x < 1024; x += 128) {
    awCtx.beginPath();
    awCtx.moveTo(x, 0);
    awCtx.lineTo(x, 512);
    awCtx.stroke();
  }
  const activityWallColor = finalizeTexture(awC, 1, 1, true, aniso, true);
  all.push(activityWallColor);

  // 32. Activity Area Iconic Red-on-Lime "PILIPINAS" Wall Sign (20_activity_area_view2.jpg!)
  const [psC, psCtx] = makeCanvas(1024, 256);
  psCtx.clearRect(0, 0, 1024, 256);
  // Sleek white-edged architectural plaque bar
  psCtx.fillStyle = '#b6e635';
  psCtx.fillRect(16, 28, 992, 200);
  psCtx.strokeStyle = '#ffffff';
  psCtx.lineWidth = 10;
  psCtx.strokeRect(20, 32, 984, 192);
  // Bold crimson-red "PILIPINAS" typography with crisp drop shadow
  psCtx.font = '900 132px sans-serif';
  psCtx.textAlign = 'center';
  psCtx.textBaseline = 'middle';
  psCtx.fillStyle = 'rgba(120, 14, 18, 0.32)';
  psCtx.fillText('PILIPINAS', 518, 138);
  psCtx.fillStyle = '#dc1e26';
  psCtx.fillText('PILIPINAS', 512, 132);
  // Subtle blue/yellow accent bar beneath lettering
  psCtx.fillStyle = '#1d4ed8';
  psCtx.fillRect(140, 196, 372, 10);
  psCtx.fillStyle = '#facc15';
  psCtx.fillRect(512, 196, 372, 10);
  const pilipinasSignColor = finalizeTexture(psC, 1, 1, true, aniso, true);
  all.push(pilipinasSignColor);

  // 33. Framed Tropical Palm Botanical Print for Laundry Wall (08_laundry_view1.jpg!)
  const [laC, laCtx] = makeCanvas(256, 384);
  laCtx.fillStyle = '#f4f2eb';
  laCtx.fillRect(0, 0, 256, 384);
  laCtx.fillStyle = '#e7efe9';
  laCtx.fillRect(20, 20, 216, 344);
  drawIllustratedPalm(laCtx, 128, 348, 220, 14, 1.05);
  laCtx.strokeStyle = '#252a30';
  laCtx.lineWidth = 12;
  laCtx.strokeRect(6, 6, 244, 372);
  const laundryArtColor = finalizeTexture(laC, 1, 1, true, aniso, true);
  all.push(laundryArtColor);

  // 34. Soft Radial Ambient-Occlusion Contact Shadow Map for Grounded Furniture Realism
  const [csC, csCtx] = makeCanvas(256, 256);
  csCtx.clearRect(0, 0, 256, 256);
  const csGrad = csCtx.createRadialGradient(128, 128, 18, 128, 128, 124);
  csGrad.addColorStop(0, 'rgba(12, 15, 22, 0.58)');
  csGrad.addColorStop(0.58, 'rgba(12, 15, 22, 0.34)');
  csGrad.addColorStop(0.84, 'rgba(12, 15, 22, 0.1)');
  csGrad.addColorStop(1, 'rgba(12, 15, 22, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 256, 256);
  const contactShadowTex = finalizeTexture(csC, 1, 1, false, 1, true);
  all.push(contactShadowTex);

  return {
    oakColor,
    oakBump,
    oakRoughness,
    terrazzoColor,
    terrazzoBump,
    deckColor,
    deckBump,
    saunaColor,
    gymColor,
    arenaColor,
    controlTileColor,
    bathTileColor,
    bedroomFloorColor,
    bedroomFloorBump,
    slatWoodColor,
    slatWoodBump,
    fabricColor,
    fabricBump,
    plasterBump,
    denMuralColor,
    corridorMuralColor,
    ivyWallColor,
    ivyWallBump,
    storageRugColor,
    shadeSailColor,
    pegboardColor,
    pegboardBump,
    blueGridWallColor,
    capizScreenColor,
    stripedRugColor,
    herringboneRugColor,
    mintStripeWallColor,
    fiestaValanceColor,
    venetianGreyColor,
    venetianBump,
    rollUpShutterColor,
    drinkFridgeColor,
    rattanWeaveColor,
    rattanWeaveBump,
    activityWallColor,
    pilipinasSignColor,
    laundryArtColor,
    contactShadowTex,
    pbbEyeTexture,
    tvCanvas,
    tvTexture,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
