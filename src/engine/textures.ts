import * as THREE from 'three';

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
  slatWoodColor: THREE.CanvasTexture;
  slatWoodBump: THREE.CanvasTexture;
  fabricColor: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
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
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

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

  // Rich broadcast dark studio gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (channel === 'house_eye') {
    grad.addColorStop(0, '#0c2348');
    grad.addColorStop(0.5, '#133a75');
    grad.addColorStop(1, '#091832');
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
    // Iconic architectural house eye rings (yellow / blue / red)
    const cx = w * 0.5;
    const cy = h * 0.48;
    const rings = [
      { r: 112, c: '#facc15', lw: 10 },
      { r: 84, c: '#38bdf8', lw: 12 },
      { r: 54, c: '#ef4444', lw: 10 },
    ];
    for (const ring of rings) {
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
      ctx.strokeStyle = ring.c;
      ctx.lineWidth = ring.lw;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOUSE BROADCAST LIVE', cx, h - 38);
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
      '08:00  Morning Wake-Up & Gym Session',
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
      // Wood grain streaks
      for (let g = 0; g < 16; g++) {
        const gy = y + 3 + ((g * 7 + row * 3) % (plankH - 6));
        oakCtx.fillStyle = g % 2 === 0 ? 'rgba(120,82,48,0.11)' : 'rgba(245,224,195,0.1)';
        oakCtx.fillRect(x + 2, gy, 252, 1.5);
        oakBCtx.fillStyle = g % 2 === 0 ? 'rgba(60,60,60,0.22)' : 'rgba(185,185,185,0.18)';
        oakBCtx.fillRect(x + 2, gy, 252, 1.5);
      }
      // Plank seam groove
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

  // Subtle terrazzo mineral flecks
  const fleckColors = ['#c4cbd2', '#eef2f5', '#aeb8c2', '#d2c8ba', '#98a6b5'];
  for (let i = 0; i < 650; i++) {
    const fx = (i * 73) % 512;
    const fy = (i * 139 + (i % 7) * 19) % 512;
    const r = 1.5 + (i % 4);
    terCtx.fillStyle = fleckColors[i % fleckColors.length];
    terCtx.fillRect(fx, fy, r, r * 0.8);
  }
  // Large format tile grout lines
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

  // 3. Outdoor Cedar Composite Decking (External Den)
  const [deckC, deckCtx] = makeCanvas(512, 512);
  const [deckB, deckBCtx] = makeCanvas(512, 512);
  deckCtx.fillStyle = '#8b684a';
  deckCtx.fillRect(0, 0, 512, 512);
  deckBCtx.fillStyle = '#909090';
  deckBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12; i++) {
    const x = i * (512 / 12);
    const tone = (i % 3) * 7 - 7;
    deckCtx.fillStyle = `rgb(${144 + tone}, ${106 + tone}, ${76 + tone})`;
    deckCtx.fillRect(x + 2, 0, 512 / 12 - 4, 512);
    deckCtx.fillStyle = '#402c1d';
    deckCtx.fillRect(x, 0, 3, 512);
    deckBCtx.fillStyle = '#121212';
    deckBCtx.fillRect(x, 0, 4, 512);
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

  // 6. Activity Area Sport Court Floor
  const [arC, arCtx] = makeCanvas(512, 512);
  arCtx.fillStyle = '#2c5282';
  arCtx.fillRect(0, 0, 512, 512);
  // Inner sport court rectangle + center circle
  arCtx.fillStyle = '#335f96';
  arCtx.fillRect(38, 38, 436, 436);
  arCtx.strokeStyle = '#f8fafc';
  arCtx.lineWidth = 6;
  arCtx.strokeRect(38, 38, 436, 436);
  arCtx.beginPath();
  arCtx.moveTo(256, 38);
  arCtx.lineTo(256, 474);
  arCtx.stroke();
  arCtx.beginPath();
  arCtx.arc(256, 256, 74, 0, Math.PI * 2);
  arCtx.stroke();
  // Yellow outer safety border
  arCtx.strokeStyle = '#facc15';
  arCtx.lineWidth = 5;
  arCtx.strokeRect(14, 14, 484, 484);
  const arenaColor = finalizeTexture(arC, 1, 1, true, aniso);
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

  // 9. Acoustic Fluted Wood Slats (Confession Room & Feature Walls)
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

  // 10. Woven Fabric Upholstery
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

  // 11. Subtle Architectural Plaster Micro-Bump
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

  // 12. Dynamic 85" Living Area TV Screen Texture
  const [tvCanvas] = makeCanvas(512, 288);
  paintHouseTvCanvas(tvCanvas, 'house_eye');
  const tvTexture = new THREE.CanvasTexture(tvCanvas);
  tvTexture.colorSpace = THREE.SRGBColorSpace;
  tvTexture.anisotropy = aniso;
  all.push(tvTexture);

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
    slatWoodColor,
    slatWoodBump,
    fabricColor,
    plasterBump,
    tvCanvas,
    tvTexture,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
