import * as THREE from 'three';
import type { ChibiCharacterConfig, PlayerPosture } from './types';

const BASE_HEIGHT = 1.56;

function createFaceTexture(config: ChibiCharacterConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Seamless skin base matching the 3D head material
  ctx.fillStyle = config.skinColor;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle warm chin & forehead shading so the chibi face reads soft and 3D
  const faceGrad = ctx.createRadialGradient(256, 256, 40, 256, 260, 260);
  faceGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  faceGrad.addColorStop(1, 'rgba(120,60,40,0.10)');
  ctx.fillStyle = faceGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Rosy gradient cheeks (front center of sphere UV is u=0.5 -> x=256, v=0.5 -> y=256)
  if (config.blushIntensity > 0.02) {
    const alpha = Math.min(0.72, config.blushIntensity * 0.65);
    for (const cx of [184, 328]) {
      const blush = ctx.createRadialGradient(cx, 304, 4, cx, 304, 34);
      blush.addColorStop(0, `rgba(255, 102, 142, ${alpha})`);
      blush.addColorStop(1, 'rgba(255, 102, 142, 0)');
      ctx.fillStyle = blush;
      ctx.beginPath();
      ctx.ellipse(cx, 304, 34, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute anime diagonal blush hash marks for shy/starry/happy
      if (config.expression === 'shy' || config.blushIntensity > 0.72) {
        ctx.strokeStyle = `rgba(244, 63, 94, ${alpha * 0.75})`;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(cx + k * 9 - 3, 309);
          ctx.lineTo(cx + k * 9 + 3, 299);
          ctx.stroke();
        }
      }
    }
  }

  const drawAnimeEye = (cx: number, cy: number, side: -1 | 1) => {
    // Wink right eye
    if (config.expression === 'wink' && side === 1) {
      ctx.strokeStyle = '#1b1418';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + 8, 22, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      return;
    }

    // Sleepy closed-ish crescent eyes
    if (config.expression === 'sleepy') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 5, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = config.eyeColor;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 15, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Heavy upper eyelid
      ctx.fillStyle = config.skinColor;
      ctx.fillRect(cx - 26, cy - 22, 52, 24);
      ctx.strokeStyle = '#1b1418';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 23, cy + 2);
      ctx.quadraticCurveTo(cx, cy + 7, cx + 23, cy + 2);
      ctx.stroke();
      return;
    }

    const eyeW = 28;
    const eyeH = config.expression === 'cool' ? 24 : 33;

    // Crisp white sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, eyeW, eyeH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich vertical iris gradient
    const irisGrad = ctx.createLinearGradient(cx, cy - eyeH + 4, cx, cy + eyeH - 4);
    irisGrad.addColorStop(0, '#141118');
    irisGrad.addColorStop(0.35, config.eyeColor);
    irisGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, eyeW * 0.78, eyeH * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep glossy pupil
    ctx.fillStyle = '#141019';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, eyeW * 0.42, eyeH * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Starry sparkle highlight for 'starry' expression
    if (config.expression === 'starry') {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 12.5 : 5;
        const sx = cx + Math.cos(ang) * rad;
        const sy = cy + 2 + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Dual cute anime catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - 9, cy - 10, 8, 9, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 9, cy + 11, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Thick stylized upper eyelash arch
    ctx.strokeStyle = '#191318';
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, eyeW + 2, eyeH, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Tiny cute outer lash flick
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + side * (eyeW + 1), cy - 8);
    ctx.lineTo(cx + side * (eyeW + 9), cy - 15);
    ctx.stroke();
  };

  drawAnimeEye(204, 266, -1);
  drawAnimeEye(308, 266, 1);

  // Expressive eyebrows tinted slightly darker than hair
  ctx.strokeStyle = config.hairColor;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1] as const) {
    const bx = 256 + side * 50;
    ctx.beginPath();
    if (config.expression === 'cool') {
      ctx.moveTo(bx - side * 16, 222);
      ctx.lineTo(bx + side * 16, 215);
    } else if (config.expression === 'shy') {
      ctx.moveTo(bx - side * 16, 216);
      ctx.lineTo(bx + side * 16, 224);
    } else {
      ctx.moveTo(bx - 16, 220);
      ctx.quadraticCurveTo(bx, 211, bx + 16, 220);
    }
    ctx.stroke();
  }

  // Tiny cute nose dot
  ctx.fillStyle = 'rgba(130, 70, 50, 0.35)';
  ctx.beginPath();
  ctx.ellipse(256, 294, 3.4, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Adorable mouth matching expression
  ctx.strokeStyle = '#2b161b';
  ctx.lineWidth = 4.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (config.expression === 'happy' || config.expression === 'starry') {
    // Open cute smile
    ctx.fillStyle = '#e86882';
    ctx.beginPath();
    ctx.arc(256, 314, 14, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (config.expression === 'wink') {
    // Playful ":3" cat smile!
    ctx.beginPath();
    ctx.arc(248, 314, 8, 0.1 * Math.PI, 0.92 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(264, 314, 8, 0.08 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (config.expression === 'cool') {
    // Confident smirk
    ctx.beginPath();
    ctx.moveTo(242, 318);
    ctx.quadraticCurveTo(258, 322, 272, 311);
    ctx.stroke();
  } else if (config.expression === 'shy') {
    // Small wavy shy mouth
    ctx.beginPath();
    ctx.moveTo(244, 318);
    ctx.quadraticCurveTo(250, 312, 256, 318);
    ctx.quadraticCurveTo(262, 324, 268, 318);
    ctx.stroke();
  } else {
    // Sleepy tiny oval yawn
    ctx.fillStyle = '#e86882';
    ctx.beginPath();
    ctx.ellipse(256, 319, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(6, 10, 18, 0.45)');
  g.addColorStop(0.55, 'rgba(6, 10, 18, 0.22)');
  g.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class ChibiCharacterRig {
  public readonly root = new THREE.Group();
  private readonly scaleGroup = new THREE.Group();
  private readonly bodyPivot = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly shadowMesh: THREE.Mesh;

  // Dynamic secondary motion targets (hair tails, wings, cat tail)
  private secondaryParts: THREE.Object3D[] = [];
  private wingLeft: THREE.Object3D | null = null;
  private wingRight: THREE.Object3D | null = null;
  private catTail: THREE.Object3D | null = null;

  private disposables: Array<{ dispose: () => void }> = [];
  private shadowTex: THREE.CanvasTexture;
  private config: ChibiCharacterConfig;
  private walkPhase = 0;

  constructor(initialConfig: ChibiCharacterConfig) {
    this.config = { ...initialConfig };
    this.root.name = 'chibi_player_root';

    this.shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(0.68, 0.68);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.016;
    this.root.add(this.shadowMesh);

    this.scaleGroup.add(this.bodyPivot);
    this.bodyPivot.add(this.torsoGroup);
    this.torsoGroup.add(this.headPivot);
    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);
    this.bodyPivot.add(this.leftLegPivot, this.rightLegPivot);
    this.root.add(this.scaleGroup);

    this.rebuild(initialConfig);
  }

  public getConfig(): ChibiCharacterConfig {
    return this.config;
  }

  public getEyeHeightMeters(): number {
    return this.config.heightMeters * 0.88;
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  private clearGroup(g: THREE.Group) {
    while (g.children.length > 0) {
      g.remove(g.children[0]);
    }
  }

  private disposeTracked() {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }

  public rebuild(nextConfig: ChibiCharacterConfig): void {
    this.config = { ...nextConfig };
    this.disposeTracked();
    this.secondaryParts = [];
    this.wingLeft = null;
    this.wingRight = null;
    this.catTail = null;

    this.clearGroup(this.headPivot);
    this.clearGroup(this.leftArmPivot);
    this.clearGroup(this.rightArmPivot);
    this.clearGroup(this.leftLegPivot);
    this.clearGroup(this.rightLegPivot);
    // Clear torso custom meshes while preserving child pivots
    for (let i = this.torsoGroup.children.length - 1; i >= 0; i--) {
      const c = this.torsoGroup.children[i];
      if (c !== this.headPivot && c !== this.leftArmPivot && c !== this.rightArmPivot) {
        this.torsoGroup.remove(c);
      }
    }

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.disposables.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.disposables.push(m);
      return m;
    };

    // PBR Materials with varied roughness/metalness for tactile plush-vinyl chibi charm
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.skinColor, roughness: 0.62, metalness: 0.02 }),
    );
    const faceTex = createFaceTexture(nextConfig);
    this.disposables.push(faceTex);
    const faceMat = trackMat(
      new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.56, metalness: 0.02 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.hairColor, roughness: 0.36, metalness: 0.08 }),
    );
    const topMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.topColor, roughness: 0.78, metalness: 0.02 }),
    );
    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.accentColor, roughness: 0.52, metalness: 0.12 }),
    );
    const bottomMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.bottomColor, roughness: 0.82, metalness: 0.02 }),
    );
    const hatMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.hatColor, roughness: 0.64, metalness: 0.06 }),
    );
    const accMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.accessoryColor, roughness: 0.55, metalness: 0.14 }),
    );
    const shoeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: nextConfig.shoeColor, roughness: 0.5, metalness: 0.08 }),
    );
    const soleMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, metalness: 0.02 }),
    );
    const metalMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.88 }),
    );
    const darkTrimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.32, metalness: 0.35 }),
    );
    const innerEarMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.72 }),
    );
    const glassLensMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.08,
        metalness: 0.65,
        transparent: true,
        opacity: 0.72,
      }),
    );

    // =========================================================================
    // 1. RIG PIVOT PLACEMENT (Canonical 1.56m true-to-size chibi proportions)
    // =========================================================================
    // Character faces +Z in local space (Three.js standard forward for characters; Engine turns to yaw)
    this.torsoGroup.position.set(0, 0.52, 0);
    this.headPivot.position.set(0, 0.48, 0);
    this.headPivot.scale.setScalar(nextConfig.headScale);
    this.leftArmPivot.position.set(0.22, 0.38, 0);
    this.rightArmPivot.position.set(-0.22, 0.38, 0);
    this.leftLegPivot.position.set(0.1, 0.48, 0);
    this.rightLegPivot.position.set(-0.1, 0.48, 0);

    // =========================================================================
    // 2. HEAD, FACE, EARS, HAIR, HAT & GLASSES
    // =========================================================================
    const headMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.255, 28, 22)), faceMat);
    headMesh.position.set(0, 0.255, 0);
    headMesh.scale.set(1.03, 0.96, 0.98);
    // Align sphere UV center (u=0.5) to face +Z!
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    this.headPivot.add(headMesh);

    // Cute rounded ears
    const earGeo = trackGeo(new THREE.SphereGeometry(0.052, 12, 10));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(side * 0.255, 0.235, -0.01);
      ear.scale.set(0.55, 0.9, 0.75);
      this.headPivot.add(ear);
    }

    // Neck cylinder connecting head to torso
    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.08, 0.1, 14)), skinMat);
    neck.position.set(0, 0.02, 0);
    this.headPivot.add(neck);

    // Base snug hair dome cap tilted cleanly backward so forehead & anime eyes stay 100% visible!
    const hairCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.272, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.44)),
      hairMat,
    );
    hairCap.position.set(0, 0.264, -0.018);
    hairCap.scale.set(1.04, 0.98, 1.02);
    hairCap.rotation.x = -0.34;
    hairCap.castShadow = true;
    this.headPivot.add(hairCap);

    // Full lush back & side hair cover so Chase Cam view from behind is completely seamless
    const hairBack = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.271, 22, 16, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.24, Math.PI * 0.62)),
      hairMat,
    );
    hairBack.position.set(0, 0.25, -0.015);
    hairBack.scale.set(1.03, 0.98, 1.01);
    hairBack.rotation.y = Math.PI;
    this.headPivot.add(hairBack);

    // Sculpted front bangs framing the upper forehead above the eyebrows (never blocking the eyes!)
    const addBangs = (count: number, sweep = 0) => {
      const bangGeo = trackGeo(new THREE.ConeGeometry(0.046, 0.115, 8));
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
        const b = new THREE.Mesh(bangGeo, hairMat);
        b.position.set(t * 0.145 + sweep * 0.02, 0.415 - Math.abs(t) * 0.024, 0.215 - Math.abs(t) * 0.052);
        b.rotation.x = Math.PI - 0.42;
        b.rotation.z = -t * 0.26 + sweep * 0.3;
        this.headPivot.add(b);
      }
    };

    const hs = nextConfig.hairStyle;
    if (hs === 'short_fluffy') {
      addBangs(5, 0.1);
      for (const side of [-1, 1]) {
        const tuft = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.085, 12, 10)), hairMat);
        tuft.position.set(side * 0.23, 0.27, 0.06);
        tuft.scale.set(0.65, 1.35, 0.85);
        this.headPivot.add(tuft);
      }
      // Cute top ahoge cowlick!
      const ahoge = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.028, 0.11, 8)), hairMat);
      ahoge.position.set(0.02, 0.54, 0.02);
      ahoge.rotation.z = -0.35;
      this.headPivot.add(ahoge);
    } else if (hs === 'twin_tails') {
      addBangs(5, 0);
      for (const side of [-1, 1]) {
        const tie = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.045, 0.018, 8, 14)), accentMat);
        tie.position.set(side * 0.26, 0.34, -0.05);
        tie.rotation.y = Math.PI / 2;
        this.headPivot.add(tie);

        const tailPivot = new THREE.Group();
        tailPivot.position.set(side * 0.28, 0.34, -0.06);
        const tailUpper = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.062, 0.22, 6, 10)), hairMat);
        tailUpper.position.set(side * 0.06, -0.14, -0.03);
        tailUpper.rotation.z = side * 0.22;
        const tailTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.062, 0.18, 10)), hairMat);
        tailTip.position.set(side * 0.1, -0.34, -0.04);
        tailTip.rotation.z = Math.PI + side * 0.12;
        tailPivot.add(tailUpper, tailTip);
        this.headPivot.add(tailPivot);
        this.secondaryParts.push(tailPivot);
      }
    } else if (hs === 'long_flowing') {
      addBangs(4, 0.15);
      const backPivot = new THREE.Group();
      backPivot.position.set(0, 0.26, -0.2);
      const backCascade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.58, 0.14)), hairMat);
      backCascade.position.set(0, -0.28, -0.02);
      const backCurveL = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.072, 0.44, 6, 10)), hairMat);
      backCurveL.position.set(0.2, -0.28, 0.02);
      const backCurveR = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.072, 0.44, 6, 10)), hairMat);
      backCurveR.position.set(-0.2, -0.28, 0.02);
      backPivot.add(backCascade, backCurveL, backCurveR);
      this.headPivot.add(backPivot);
      this.secondaryParts.push(backPivot);
      for (const side of [-1, 1]) {
        const sideLock = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.044, 0.24, 6, 8)), hairMat);
        sideLock.position.set(side * 0.225, 0.16, 0.1);
        this.headPivot.add(sideLock);
      }
    } else if (hs === 'ponytail') {
      addBangs(4, -0.1);
      const ribbon = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.052, 0.02, 8, 14)), accentMat);
      ribbon.position.set(0, 0.42, -0.21);
      ribbon.rotation.x = 0.5;
      this.headPivot.add(ribbon);
      const ponyPivot = new THREE.Group();
      ponyPivot.position.set(0, 0.42, -0.22);
      const ponyMain = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.072, 0.28, 6, 10)), hairMat);
      ponyMain.position.set(0, -0.14, -0.1);
      ponyMain.rotation.x = 0.45;
      const ponyTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.16, 10)), hairMat);
      ponyTip.position.set(0, -0.34, -0.16);
      ponyTip.rotation.x = Math.PI + 0.15;
      ponyPivot.add(ponyMain, ponyTip);
      this.headPivot.add(ponyPivot);
      this.secondaryParts.push(ponyPivot);
    } else if (hs === 'twin_buns') {
      addBangs(5, 0);
      for (const side of [-1, 1]) {
        const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.115, 16, 14)), hairMat);
        bun.position.set(side * 0.22, 0.47, -0.02);
        const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.085, 0.018, 8, 16)), accentMat);
        ring.position.set(side * 0.19, 0.43, -0.02);
        ring.rotation.y = Math.PI / 2;
        ring.rotation.x = side * 0.6;
        this.headPivot.add(bun, ring);
      }
    } else if (hs === 'curly_bob') {
      addBangs(5, 0);
      const puffGeo = trackGeo(new THREE.SphereGeometry(0.095, 12, 10));
      for (let i = 0; i < 8; i++) {
        const ang = Math.PI * 0.15 + (i / 7) * Math.PI * 1.7;
        const puff = new THREE.Mesh(puffGeo, hairMat);
        puff.position.set(Math.sin(ang) * 0.255, 0.18 + Math.sin(i * 1.8) * 0.03, -Math.cos(ang) * 0.24);
        this.headPivot.add(puff);
      }
    } else if (hs === 'side_sweep') {
      addBangs(5, 0.55);
      const sweepLock = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.18, 6, 8)), hairMat);
      sweepLock.position.set(0.16, 0.3, 0.18);
      sweepLock.rotation.z = 0.52;
      this.headPivot.add(sweepLock);
    } else if (hs === 'spiky') {
      addBangs(5, 0);
      const spikeGeo = trackGeo(new THREE.ConeGeometry(0.068, 0.22, 7));
      const spikeCoords: Array<[number, number, number, number, number]> = [
        [0, 0.54, 0.04, 0.15, 0],
        [-0.14, 0.5, 0.02, 0.1, 0.52],
        [0.14, 0.5, 0.02, 0.1, -0.52],
        [-0.22, 0.4, -0.08, -0.15, 0.85],
        [0.22, 0.4, -0.08, -0.15, -0.85],
        [0, 0.49, -0.16, -0.65, 0],
      ];
      for (const [sx, sy, sz, rx, rz] of spikeCoords) {
        const sp = new THREE.Mesh(spikeGeo, hairMat);
        sp.position.set(sx, sy, sz);
        sp.rotation.set(rx, 0, rz);
        this.headPivot.add(sp);
      }
    }

    // Headwear / Hats
    const hat = nextConfig.hatStyle;
    if (hat === 'cap') {
      const crown = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.285, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46)),
        hatMat,
      );
      crown.position.set(0, 0.295, -0.005);
      const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.28, 0.024, 18, 1, false, -Math.PI * 0.42, Math.PI * 0.84)), hatMat);
      brim.position.set(0, 0.375, 0.12);
      brim.rotation.x = 0.14;
      const btn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 8, 8)), accentMat);
      btn.position.set(0, 0.58, -0.005);
      this.headPivot.add(crown, brim, btn);
    } else if (hat === 'cat_ears') {
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.265, 0.016, 8, 22, Math.PI)), darkTrimMat);
      band.position.set(0, 0.29, 0.01);
      this.headPivot.add(band);
      for (const side of [-1, 1]) {
        const outer = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.078, 0.16, 4)), hatMat);
        outer.position.set(side * 0.16, 0.54, 0.01);
        outer.rotation.z = -side * 0.26;
        outer.rotation.y = Math.PI / 4;
        const inner = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.048, 0.11, 4)), innerEarMat);
        inner.position.set(side * 0.16, 0.53, 0.032);
        inner.rotation.z = -side * 0.26;
        inner.rotation.y = Math.PI / 4;
        this.headPivot.add(outer, inner);
      }
    } else if (hat === 'bunny_ears') {
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.265, 0.018, 8, 22, Math.PI)), hatMat);
      band.position.set(0, 0.29, 0.01);
      this.headPivot.add(band);
      for (const side of [-1, 1]) {
        const earPivot = new THREE.Group();
        earPivot.position.set(side * 0.11, 0.51, 0.0);
        const outer = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.048, 0.24, 6, 10)), hatMat);
        outer.position.set(side * 0.02, 0.16, 0);
        outer.rotation.z = -side * (side === 1 ? 0.28 : 0.12);
        outer.scale.set(0.95, 1, 0.55);
        const inner = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.028, 0.18, 4, 8)), innerEarMat);
        inner.position.set(side * 0.02, 0.155, 0.022);
        inner.rotation.z = -side * (side === 1 ? 0.28 : 0.12);
        inner.scale.set(0.95, 1, 0.4);
        earPivot.add(outer, inner);
        this.headPivot.add(earPivot);
        this.secondaryParts.push(earPivot);
      }
    } else if (hat === 'beanie') {
      const dome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.285, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5)),
        hatMat,
      );
      dome.position.set(0, 0.295, -0.01);
      const cuff = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.268, 0.036, 10, 24)), hatMat);
      cuff.position.set(0, 0.365, -0.01);
      cuff.rotation.x = Math.PI / 2 - 0.12;
      const pom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 10)), accentMat);
      pom.position.set(0, 0.6, -0.02);
      this.headPivot.add(dome, cuff, pom);
    } else if (hat === 'crown') {
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.105, 0.08, 16)), metalMat);
      base.position.set(0, 0.54, 0.02);
      base.rotation.z = -0.1;
      this.headPivot.add(base);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const pt = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.075, 6)), metalMat);
        pt.position.set(Math.sin(a) * 0.102, 0.6, 0.02 + Math.cos(a) * 0.102);
        this.headPivot.add(pt);
      }
      const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.028, 0)), accMat);
      gem.position.set(0, 0.54, 0.135);
      this.headPivot.add(gem);
    } else if (hat === 'headphones') {
      const arc = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.285, 0.024, 10, 24, Math.PI)), hatMat);
      arc.position.set(0, 0.265, 0.0);
      this.headPivot.add(arc);
      for (const side of [-1, 1]) {
        const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.078, 0.065, 16)), hatMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 0.285, 0.24, 0.0);
        const cushion = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.068, 0.022, 8, 16)), darkTrimMat);
        cushion.rotation.y = Math.PI / 2;
        cushion.position.set(side * 0.258, 0.24, 0.0);
        this.headPivot.add(cup, cushion);
      }
    }

    // Eyewear / Glasses
    const gl = nextConfig.glassesStyle;
    if (gl !== 'none') {
      const gGroup = new THREE.Group();
      gGroup.position.set(0, 0.262, 0.255);
      const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.012, 0.012)), darkTrimMat);
      gGroup.add(bridge);
      for (const side of [-1, 1]) {
        const temple = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.012, 0.22)), darkTrimMat);
        temple.position.set(side * 0.175, 0, -0.11);
        gGroup.add(temple);

        if (gl === 'round') {
          const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.064, 0.009, 8, 18)), metalMat);
          rim.position.set(side * 0.088, 0, 0);
          gGroup.add(rim);
        } else if (gl === 'square') {
          const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.132, 0.095, 0.014)), darkTrimMat);
          frame.position.set(side * 0.09, 0, 0);
          const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.112, 0.076, 0.018)), glassLensMat);
          lens.position.set(side * 0.09, 0, 0);
          gGroup.add(frame, lens);
        } else if (gl === 'star_shades') {
          const lens = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.016, 5)), glassLensMat);
          lens.rotation.x = Math.PI / 2;
          lens.position.set(side * 0.092, 0, 0.004);
          const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.076, 0.012, 6, 5)), accentMat);
          rim.position.set(side * 0.092, 0, 0.004);
          gGroup.add(lens, rim);
        } else if (gl === 'heart') {
          const lens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 12, 10)), accMat);
          lens.scale.set(1.1, 0.9, 0.22);
          lens.position.set(side * 0.09, 0, 0.004);
          gGroup.add(lens);
        }
      }
      this.headPivot.add(gGroup);
    }

    // =========================================================================
    // 3. TORSO & OUTFIT STYLES
    // =========================================================================
    const out = nextConfig.outfitStyle;
    // Main sculpted chibi torso (slightly tapered cute trapezoid)
    const torsoMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.155, out === 'dress' ? 0.25 : 0.19, 0.44, 18)),
      topMat,
    );
    torsoMesh.position.set(0, 0.23, 0);
    torsoMesh.scale.set(1.06, 1, 0.84);
    torsoMesh.castShadow = true;
    this.torsoGroup.add(torsoMesh);

    if (out === 'pbb_tee') {
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.02, 8, 16)), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.44, 0);
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.065, 0.28)), accentMat);
      stripe.position.set(0, 0.24, 0.01);
      const badge = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.042, 16)), soleMat);
      badge.position.set(0.08, 0.34, 0.146);
      this.torsoGroup.add(collar, stripe, badge);
    } else if (out === 'hoodie') {
      const hood = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.145, 0.052, 10, 18)), topMat);
      hood.rotation.x = Math.PI / 2 + 0.28;
      hood.position.set(0, 0.44, -0.05);
      const pocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.11, 0.05)), accentMat);
      pocket.position.set(0, 0.12, 0.145);
      for (const side of [-1, 1]) {
        const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6)), soleMat);
        cord.position.set(side * 0.045, 0.34, 0.142);
        this.torsoGroup.add(cord);
      }
      this.torsoGroup.add(hood, pocket);
    } else if (out === 'varsity') {
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.105, 0.022, 8, 16)), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.44, 0);
      const hem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.194, 0.196, 0.055, 16)), accentMat);
      hem.position.set(0, 0.04, 0);
      hem.scale.set(1.06, 1, 0.85);
      const placket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.4, 0.03)), accentMat);
      placket.position.set(0, 0.23, 0.145);
      this.torsoGroup.add(collar, hem, placket);
    } else if (out === 'overalls') {
      const bib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.23, 0.24, 0.055)), bottomMat);
      bib.position.set(0, 0.19, 0.135);
      const waist = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.192, 0.198, 0.13, 16)), bottomMat);
      waist.position.set(0, 0.06, 0);
      waist.scale.set(1.06, 1, 0.85);
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.22, 0.26)), bottomMat);
        strap.position.set(side * 0.088, 0.35, 0.0);
        const btn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.018, 10)), metalMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(side * 0.088, 0.28, 0.165);
        this.torsoGroup.add(strap, btn);
      }
      this.torsoGroup.add(bib, waist);
    } else if (out === 'dress') {
      const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.205, 0.315, 0.3, 20)), topMat);
      skirt.position.set(0, -0.05, 0);
      skirt.scale.set(1.04, 1, 0.92);
      skirt.castShadow = true;
      const hemTrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.305, 0.322, 0.042, 20)), accentMat);
      hemTrim.position.set(0, -0.185, 0);
      hemTrim.scale.set(1.045, 1, 0.925);
      const ribbon = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.228, 0.238, 0.058, 18)), accentMat);
      ribbon.position.set(0, 0.1, 0);
      ribbon.scale.set(1.07, 1, 0.87);
      const bowCenter = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 10, 8)), accentMat);
      bowCenter.position.set(0, 0.1, 0.215);
      for (const side of [-1, 1]) {
        const bowWing = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.038, 0.078, 8)), accentMat);
        bowWing.position.set(side * 0.048, 0.1, 0.212);
        bowWing.rotation.z = side * Math.PI * 0.5;
        this.torsoGroup.add(bowWing);
      }
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.125, 0.026, 8, 18)), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.435, 0.005);
      this.torsoGroup.add(skirt, hemTrim, ribbon, bowCenter, collar);
    } else if (out === 'pajamas') {
      const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.024, 8, 16)), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.44, 0);
      for (let i = 0; i < 3; i++) {
        const btn = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 8, 8)), accentMat);
        btn.position.set(0, 0.34 - i * 0.1, 0.15);
        this.torsoGroup.add(btn);
      }
      this.torsoGroup.add(collar);
    } else if (out === 'tracksuit') {
      const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.42, 0.03)), soleMat);
      zip.position.set(0, 0.23, 0.146);
      const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.125, 0.065, 16)), accentMat);
      collar.position.set(0, 0.45, 0);
      this.torsoGroup.add(zip, collar);
    }

    // Back Accessories
    const backAcc = nextConfig.backAccessory;
    if (backAcc === 'backpack') {
      const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.32, 0.15)), accMat);
      pack.position.set(0, 0.23, -0.21);
      pack.castShadow = true;
      const pocket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.12, 0.05)), accentMat);
      pocket.position.set(0, 0.15, -0.295);
      const handle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI)), darkTrimMat);
      handle.position.set(0, 0.39, -0.21);
      this.torsoGroup.add(pack, pocket, handle);
    } else if (backAcc === 'angel_wings' || backAcc === 'devil_wings') {
      const isAngel = backAcc === 'angel_wings';
      const wMat = isAngel ? soleMat : accMat;
      for (const side of [-1, 1]) {
        const wPivot = new THREE.Group();
        wPivot.position.set(side * 0.08, 0.3, -0.15);
        if (isAngel) {
          for (let f = 0; f < 3; f++) {
            const feather = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055 - f * 0.008, 0.22 - f * 0.03, 6, 8)), wMat);
            feather.position.set(side * (0.14 + f * 0.03), 0.05 - f * 0.075, -0.05);
            feather.rotation.z = side * (0.65 + f * 0.24);
            feather.scale.set(1, 1, 0.35);
            wPivot.add(feather);
          }
        } else {
          const wingUpper = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.3, 4)), wMat);
          wingUpper.position.set(side * 0.18, 0.08, -0.06);
          wingUpper.rotation.z = -side * 1.1;
          wingUpper.scale.set(1, 1, 0.22);
          const wingLower = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.1, 0.2, 4)), wMat);
          wingLower.position.set(side * 0.14, -0.05, -0.05);
          wingLower.rotation.z = -side * 1.5;
          wingLower.scale.set(1, 1, 0.22);
          wPivot.add(wingUpper, wingLower);
        }
        this.torsoGroup.add(wPivot);
        if (side === 1) this.wingLeft = wPivot;
        else this.wingRight = wPivot;
      }
    } else if (backAcc === 'cat_tail') {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.04, -0.16);
      const seg1 = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.24, 6, 8)), accMat);
      seg1.position.set(0, -0.02, -0.12);
      seg1.rotation.x = Math.PI * 0.42;
      const seg2 = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.028, 0.2, 6, 8)), accMat);
      seg2.position.set(0, 0.11, -0.26);
      seg2.rotation.x = 0.2;
      const tip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 8, 8)), soleMat);
      tip.position.set(0, 0.22, -0.28);
      tailPivot.add(seg1, seg2, tip);
      this.torsoGroup.add(tailPivot);
      this.catTail = tailPivot;
    }

    // =========================================================================
    // 4. ARTICULATED ARMS & HANDS
    // =========================================================================
    const sleeveMat = out === 'varsity' ? accentMat : topMat;
    const isShortSleeve = out === 'pbb_tee' || out === 'dress' || out === 'overalls';
    const buildArm = (pivot: THREE.Group, side: 1 | -1) => {
      const upper = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.056, isShortSleeve ? 0.12 : 0.26, 6, 10)),
        sleeveMat,
      );
      upper.position.set(side * 0.02, isShortSleeve ? -0.08 : -0.15, 0);
      upper.castShadow = true;
      pivot.add(upper);

      if (isShortSleeve) {
        const forearm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.048, 0.14, 6, 10)), skinMat);
        forearm.position.set(side * 0.02, -0.22, 0);
        pivot.add(forearm);
      } else if (out === 'tracksuit') {
        const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.26, 0.03)), accentMat);
        stripe.position.set(side * 0.072, -0.15, 0);
        pivot.add(stripe);
      }

      const hand = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.056, 12, 10)), skinMat);
      hand.position.set(side * 0.02, -0.32, 0);
      pivot.add(hand);
    };
    buildArm(this.leftArmPivot, 1);
    buildArm(this.rightArmPivot, -1);

    // =========================================================================
    // 5. ARTICULATED LEGS & SHOE STYLES (Soles flush at y = 0.00!)
    // =========================================================================
    const legIsSkin = out === 'dress';
    const legMat = legIsSkin ? skinMat : bottomMat;
    const shoe = nextConfig.shoeStyle;

    const buildLeg = (pivot: THREE.Group) => {
      // Leg goes from y=0 (hip at 0.48) down to y=-0.48 (floor at 0.00)
      const leg = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.068, 0.24, 6, 10)), legMat);
      leg.position.set(0, -0.18, 0);
      leg.castShadow = true;
      pivot.add(leg);

      if (shoe === 'boots') {
        const bootShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.076, 0.072, 0.18, 12)), shoeMat);
        bootShaft.position.set(0, -0.34, 0);
        pivot.add(bootShaft);
      } else if (shoe === 'sneakers') {
        const sock = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.066, 0.066, 0.08, 10)), soleMat);
        sock.position.set(0, -0.34, 0);
        pivot.add(sock);
      }

      const footH = shoe === 'slippers' ? 0.068 : 0.095;
      const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, footH, 0.22)), shoeMat);
      foot.position.set(0, -0.48 + footH * 0.5 + 0.018, 0.038);
      foot.castShadow = true;
      pivot.add(foot);

      const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.136, 0.028, 0.23)), soleMat);
      sole.position.set(0, -0.48 + 0.014, 0.038);
      pivot.add(sole);

      if (shoe === 'loafers') {
        const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.016, 0.032)), metalMat);
        buckle.position.set(0, -0.39, 0.09);
        pivot.add(buckle);
      }
    };
    buildLeg(this.leftLegPivot);
    buildLeg(this.rightLegPivot);

    // Apply true-to-size physical scale (`1.35m..1.75m`, default `1.56m`)
    const heightScale = nextConfig.heightMeters / BASE_HEIGHT;
    this.scaleGroup.scale.setScalar(heightScale);
  }

  public updateAnimation(
    dt: number,
    horizontalSpeed: number,
    grounded: boolean,
    crouching: boolean,
    posture: PlayerPosture,
    holdingProp: boolean,
    headPitch: number,
    elapsed: number,
  ): void {
    // Ground contact shadow stays hidden only when lying on a bed
    this.shadowMesh.visible = posture !== 'lying';

    if (posture === 'lying') {
      // Recline horizontally on the mattress
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, -Math.PI / 2, 10, dt);
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, 0.14, 10, dt);
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0.06, 10, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -0.04, 10, dt);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0.12, 10, dt);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, 0.12, 10, dt);
      this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.18, 10, dt);
      this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.18, 10, dt);
      this.headPivot.rotation.x = THREE.MathUtils.damp(this.headPivot.rotation.x, 0.12, 10, dt);
      return;
    }

    this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, 0, 12, dt);

    if (posture === 'sitting') {
      // Adorable seated posture with legs angled forward cleanly onto the chair/sofa!
      this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, -0.26, 12, dt);
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, -Math.PI * 0.46, 12, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -Math.PI * 0.46, 12, dt);
      const breath = Math.sin(elapsed * 2.4) * 0.03;
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -0.42 + breath, 12, dt);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -0.42 - breath, 12, dt);
      this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.12, 12, dt);
      this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.12, 12, dt);
      this.headPivot.rotation.x = THREE.MathUtils.damp(
        this.headPivot.rotation.x,
        THREE.MathUtils.clamp(-headPitch * 0.35, -0.3, 0.3),
        10,
        dt,
      );
      return;
    }

    // Standing / Walking / Sprinting / Jumping / Crouching
    const moveRatio = Math.min(1.35, horizontalSpeed / 3.8);
    if (moveRatio > 0.06 && grounded) {
      this.walkPhase += dt * (7.5 + moveRatio * 4.5);
    } else {
      // Gently return walk phase toward neutral
      this.walkPhase += dt * 0.8;
    }

    const swing = grounded && moveRatio > 0.06 ? Math.sin(this.walkPhase) * Math.min(0.82, moveRatio * 0.68) : 0;
    const bounce =
      grounded && moveRatio > 0.06
        ? Math.abs(Math.sin(this.walkPhase)) * 0.055 * Math.min(1, moveRatio)
        : Math.sin(elapsed * 2.6) * 0.012;

    const crouchOffset = crouching ? -0.22 : 0;
    this.bodyPivot.position.y = THREE.MathUtils.damp(this.bodyPivot.position.y, bounce + crouchOffset, 16, dt);

    if (!grounded) {
      // Cute airborne jump pose!
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, -0.38, 12, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0.28, 12, dt);
      this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, 0.62, 12, dt);
      this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -0.62, 12, dt);
    } else {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(
        this.leftLegPivot.rotation.x,
        crouching ? -0.35 + swing * 0.5 : swing,
        16,
        dt,
      );
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(
        this.rightLegPivot.rotation.x,
        crouching ? -0.35 - swing * 0.5 : -swing,
        16,
        dt,
      );

      if (holdingProp) {
        this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -1.15, 14, dt);
        this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, -1.15, 14, dt);
        this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, -0.18, 14, dt);
        this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, 0.18, 14, dt);
      } else {
        this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, -swing * 0.85, 16, dt);
        this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, swing * 0.85, 16, dt);
        const idleSpread = 0.14 + Math.sin(elapsed * 2.2) * 0.025;
        this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, idleSpread, 14, dt);
        this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, -idleSpread, 14, dt);
      }
    }

    // Subtle forward torso lean while sprinting + cute chibi head tilt
    this.torsoGroup.rotation.x = THREE.MathUtils.damp(
      this.torsoGroup.rotation.x,
      crouching ? 0.24 : moveRatio * 0.1,
      12,
      dt,
    );
    this.headPivot.rotation.x = THREE.MathUtils.damp(
      this.headPivot.rotation.x,
      THREE.MathUtils.clamp(-headPitch * 0.35, -0.32, 0.32),
      12,
      dt,
    );
    this.headPivot.rotation.z = THREE.MathUtils.damp(
      this.headPivot.rotation.z,
      grounded && moveRatio > 0.06 ? Math.sin(this.walkPhase) * 0.055 : Math.sin(elapsed * 1.4) * 0.02,
      12,
      dt,
    );

    // Secondary motion: hair pigtails / bunny ears bounce, wings flutter, cat tail swishes!
    const secBob = grounded && moveRatio > 0.06 ? Math.sin(this.walkPhase * 2) * 0.12 : Math.sin(elapsed * 2.4) * 0.03;
    for (let i = 0; i < this.secondaryParts.length; i++) {
      this.secondaryParts[i].rotation.x = secBob;
    }
    if (this.wingLeft && this.wingRight) {
      const flap = (grounded ? 0.12 : 0.42) * Math.sin(elapsed * (grounded ? 4.2 : 13.0));
      this.wingLeft.rotation.y = flap;
      this.wingRight.rotation.y = -flap;
    }
    if (this.catTail) {
      this.catTail.rotation.y = Math.sin(elapsed * (3.2 + moveRatio * 3.0)) * 0.35;
    }
  }

  public dispose(): void {
    this.disposeTracked();
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
    this.shadowTex.dispose();
  }
}
