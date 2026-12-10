import * as THREE from 'three';

export const PBB_EYE_LOGO_PATH =
  '/assets/aistudio/Pinoy_Big_Brother_eye__2025_.svg_e8903a32.png';

export interface ProceduralTextureBank {
  oakColor: THREE.CanvasTexture;
  oakBump: THREE.CanvasTexture;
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
  slatWoodColor: THREE.CanvasTexture;
  slatWoodBump: THREE.CanvasTexture;
  fabricColor: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  denMuralColor: THREE.CanvasTexture;
  corridorMuralColor: THREE.CanvasTexture;
  ivyWallColor: THREE.CanvasTexture;
  ivyWallBump: THREE.CanvasTexture;
  storageRugColor: THREE.CanvasTexture;
  shadeSailColor: THREE.CanvasTexture;
  pegboardColor: THREE.CanvasTexture;
  blueGridWallColor: THREE.CanvasTexture;
  capizScreenColor: THREE.CanvasTexture;
  stripedRugColor: THREE.CanvasTexture;
  herringboneRugColor: THREE.CanvasTexture;
  mintStripeWallColor: THREE.CanvasTexture;
  fiestaValanceColor: THREE.CanvasTexture;
  venetianGreyColor: THREE.CanvasTexture;
  rollUpShutterColor: THREE.CanvasTexture;
  drinkFridgeColor: THREE.CanvasTexture;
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

  // 1. Warm Architectural Oak Wood Planks (Color + Bump)
  const [oakC, oakCtx] = makeCanvas(512, 512);
  const [oakB, oakBCtx] = makeCanvas(512, 512);
  oakCtx.fillStyle = '#c8a67c';
  oakCtx.fillRect(0, 0, 512, 512);
  oakBCtx.fillStyle = '#808080';
  oakBCtx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 140;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const shade = ((row * 17 + col * 31) % 18) - 9;
      oakCtx.fillStyle = `rgb(${198 + shade}, ${160 + shade}, ${118 + shade})`;
      oakCtx.fillRect(x + 1, y + 1, 254, plankH - 2);
      for (let g = 0; g < 16; g++) {
        const gy = y + 3 + ((g * 7 + row * 3) % (plankH - 6));
        oakCtx.fillStyle = g % 2 === 0 ? 'rgba(120,82,48,0.11)' : 'rgba(245,224,195,0.1)';
        oakCtx.fillRect(x + 2, gy, 252, 1.5);
        oakBCtx.fillStyle = g % 2 === 0 ? 'rgba(60,60,60,0.22)' : 'rgba(185,185,185,0.18)';
        oakBCtx.fillRect(x + 2, gy, 252, 1.5);
      }
      oakCtx.strokeStyle = 'rgba(84, 58, 34, 0.45)';
      oakCtx.lineWidth = 2;
      oakCtx.strokeRect(x, y, 256, plankH);
      oakBCtx.strokeStyle = '#181818';
      oakBCtx.lineWidth = 3;
      oakBCtx.strokeRect(x, y, 256, plankH);
    }
  }
  const oakColor = finalizeTexture(oakC, 4, 4, true, aniso);
  const oakBump = finalizeTexture(oakB, 4, 4, false, aniso);
  all.push(oakColor, oakBump);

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

  // 9. Clean Matte Warm-Grey Bedroom Floor (matching Girls' & Boys' bedrooms in video!)
  const [bedFC, bedFCtx] = makeCanvas(256, 256);
  bedFCtx.fillStyle = '#b9b4ab';
  bedFCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    bedFCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,55,50,0.05)';
    bedFCtx.fillRect((i * 47) % 256, (i * 89) % 256, 3, 3);
  }
  bedFCtx.strokeStyle = 'rgba(90, 86, 80, 0.16)';
  bedFCtx.strokeRect(1, 1, 254, 254);
  const bedroomFloorColor = finalizeTexture(bedFC, 5, 6, true, aniso);
  all.push(bedroomFloorColor);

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

  // 11. Woven Fabric Upholstery
  const [fabC, fabCtx] = makeCanvas(128, 128);
  fabCtx.fillStyle = '#ece6dc';
  fabCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    fabCtx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.06)';
    fabCtx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    fabCtx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)';
    fabCtx.fillRect(x, 0, 2, 128);
  }
  const fabricColor = finalizeTexture(fabC, 6, 6, true, aniso);
  all.push(fabricColor);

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

  // 14. Main Corridor Tropical Philippine Mural (matching frames 00:00, 00:01, 00:06!)
  const [cmC, cmCtx] = makeCanvas(1024, 256);
  const corGrad = cmCtx.createLinearGradient(0, 0, 0, 256);
  corGrad.addColorStop(0, '#1359a6');
  corGrad.addColorStop(0.42, '#2d8ec8');
  corGrad.addColorStop(0.7, '#75c4dd');
  corGrad.addColorStop(1, '#98cc26');
  cmCtx.fillStyle = corGrad;
  cmCtx.fillRect(0, 0, 1024, 256);

  // Golden sun + stylized coral/blue mountain hills
  cmCtx.fillStyle = '#facc15';
  cmCtx.beginPath();
  cmCtx.arc(160, 68, 34, 0, Math.PI * 2);
  cmCtx.fill();

  cmCtx.fillStyle = '#1d6ec2';
  cmCtx.beginPath();
  cmCtx.moveTo(220, 196);
  cmCtx.lineTo(360, 88);
  cmCtx.lineTo(500, 196);
  cmCtx.closePath();
  cmCtx.fill();

  cmCtx.fillStyle = '#2680b8';
  cmCtx.beginPath();
  cmCtx.moveTo(640, 196);
  cmCtx.lineTo(790, 96);
  cmCtx.lineTo(940, 196);
  cmCtx.closePath();
  cmCtx.fill();

  // Bright lime green lower corridor dado band (seen clearly in video 00:00–00:06)
  cmCtx.fillStyle = '#97ca24';
  cmCtx.fillRect(0, 182, 1024, 74);
  cmCtx.fillStyle = '#257a3b';
  cmCtx.beginPath();
  cmCtx.ellipse(420, 184, 150, 22, 0, 0, Math.PI * 2);
  cmCtx.ellipse(830, 184, 140, 20, 0, 0, Math.PI * 2);
  cmCtx.fill();

  // Corridor palm trees & Bahay Kubo silhouette
  drawIllustratedPalm(cmCtx, 280, 206, 145, 22, 0.92);
  drawIllustratedPalm(cmCtx, 720, 206, 150, -18, 0.95);
  // Warm golden hut roof peek
  cmCtx.fillStyle = '#c88d3a';
  cmCtx.beginPath();
  cmCtx.moveTo(475, 196);
  cmCtx.lineTo(535, 132);
  cmCtx.lineTo(595, 196);
  cmCtx.closePath();
  cmCtx.fill();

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

  // 20. Living Area North Wall Pale-Birch Perforated Pegboard (video 00:18–00:19)
  const [pegC, pegCtx] = makeCanvas(256, 256);
  pegCtx.fillStyle = '#e7cfa0';
  pegCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    pegCtx.fillStyle = y % 12 === 0 ? 'rgba(175,132,74,0.08)' : 'rgba(255,248,230,0.08)';
    pegCtx.fillRect(0, y, 256, 3);
  }
  for (let y = 16; y < 256; y += 32) {
    for (let x = 16; x < 256; x += 32) {
      pegCtx.fillStyle = '#4e3c28';
      pegCtx.beginPath();
      pegCtx.arc(x, y, 6.2, 0, Math.PI * 2);
      pegCtx.fill();
      pegCtx.fillStyle = '#221a12';
      pegCtx.beginPath();
      pegCtx.arc(x, y + 1, 4.4, 0, Math.PI * 2);
      pegCtx.fill();
    }
  }
  const pegboardColor = finalizeTexture(pegC, 5, 2.6, true, aniso);
  all.push(pegboardColor);

  // 21. Cobalt-Blue Perforated Square Grid Wall (Gym, Living East & South accents, video 00:04–00:10, 00:24)
  const [bgC, bgCtx] = makeCanvas(256, 256);
  bgCtx.fillStyle = '#2352c4';
  bgCtx.fillRect(0, 0, 256, 256);
  for (let y = 8; y < 256; y += 24) {
    for (let x = 8; x < 256; x += 24) {
      bgCtx.fillStyle = '#153282';
      bgCtx.fillRect(x, y, 13, 13);
      bgCtx.fillStyle = 'rgba(165, 198, 255, 0.28)';
      bgCtx.fillRect(x, y, 13, 2);
    }
  }
  const blueGridWallColor = finalizeTexture(bgC, 3, 2.5, true, aniso);
  all.push(blueGridWallColor);

  // 22. Traditional Filipino Capiz-Shell Lattice Screen flanking Elevator Entrance (video 00:15–00:16)
  const [capC, capCtx] = makeCanvas(256, 512);
  capCtx.fillStyle = '#4d321c';
  capCtx.fillRect(0, 0, 256, 512);
  const cell = 32;
  for (let y = 8; y < 504; y += cell) {
    for (let x = 8; x < 248; x += cell) {
      const shimmer = ((x * 7 + y * 13) % 18) - 9;
      capCtx.fillStyle = `rgb(${232 + shimmer}, ${227 + shimmer}, ${214 + shimmer})`;
      capCtx.fillRect(x + 3, y + 3, cell - 6, cell - 6);
      capCtx.fillStyle = 'rgba(255,255,255,0.45)';
      capCtx.fillRect(x + 5, y + 5, (cell - 10) * 0.45, (cell - 10) * 0.45);
    }
  }
  const capizScreenColor = finalizeTexture(capC, 1, 1, true, aniso, true);
  all.push(capizScreenColor);

  // 23. Colorful Multi-Stripe Woven Area Rug (Blue Lounge & Living Area, video 00:05, 00:18, 00:25)
  const [srC, srCtx] = makeCanvas(512, 256);
  const stripeColors = [
    '#e8e4da',
    '#e63946',
    '#f4d35e',
    '#2a9d8f',
    '#f8f5ee',
    '#1d4ed8',
    '#f97316',
    '#52b788',
    '#e8e4da',
    '#e76f51',
    '#0ea5e9',
    '#facc15',
    '#15803d',
    '#f8f5ee',
    '#dc2626',
    '#2563eb',
  ];
  const sh = 256 / stripeColors.length;
  stripeColors.forEach((col, i) => {
    srCtx.fillStyle = col;
    srCtx.fillRect(0, i * sh, 512, sh + 1);
  });
  for (let x = 0; x < 512; x += 6) {
    srCtx.fillStyle = x % 12 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
    srCtx.fillRect(x, 0, 2, 256);
  }
  const stripedRugColor = finalizeTexture(srC, 1, 1, true, aniso, true);
  all.push(stripedRugColor);

  // 24. Light Grey Geometric Herringbone Welcome Rug at Elevator Entrance (video 00:04, 00:16)
  const [hrC, hrCtx] = makeCanvas(256, 256);
  hrCtx.fillStyle = '#dde2e7';
  hrCtx.fillRect(0, 0, 256, 256);
  hrCtx.strokeStyle = '#9aa6b4';
  hrCtx.lineWidth = 4;
  for (let y = -128; y < 384; y += 22) {
    hrCtx.beginPath();
    hrCtx.moveTo(0, y + 64);
    hrCtx.lineTo(128, y);
    hrCtx.lineTo(256, y + 64);
    hrCtx.stroke();
  }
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

  // 27. Moody Sage-Grey Venetian Concrete Plaster (Laundry & Bathrooms, video 00:20–00:23)
  const [vgC, vgCtx] = makeCanvas(256, 256);
  vgCtx.fillStyle = '#6f8280';
  vgCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const r = 18 + (i % 34);
    vgCtx.fillStyle =
      i % 2 === 0 ? 'rgba(142, 162, 160, 0.16)' : 'rgba(66, 82, 82, 0.15)';
    vgCtx.beginPath();
    vgCtx.ellipse(x, y, r, r * 0.6, (i % 5) * 0.5, 0, Math.PI * 2);
    vgCtx.fill();
  }
  const venetianGreyColor = finalizeTexture(vgC, 3, 2, true, aniso);
  all.push(venetianGreyColor);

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

  return {
    oakColor,
    oakBump,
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
    slatWoodColor,
    slatWoodBump,
    fabricColor,
    plasterBump,
    denMuralColor,
    corridorMuralColor,
    ivyWallColor,
    ivyWallBump,
    storageRugColor,
    shadeSailColor,
    pegboardColor,
    blueGridWallColor,
    capizScreenColor,
    stripedRugColor,
    herringboneRugColor,
    mintStripeWallColor,
    fiestaValanceColor,
    venetianGreyColor,
    rollUpShutterColor,
    drinkFridgeColor,
    pbbEyeTexture,
    tvCanvas,
    tvTexture,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
