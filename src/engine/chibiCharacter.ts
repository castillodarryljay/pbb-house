import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  loadAllAnimationClips,
  loadBodyGlb,
  loadCharacterManifest,
  loadPartGlb,
  type CharacterManifestPart,
} from './characterAssetLibrary';
import { CHIBI_MODEL_BASE_HEIGHT, sanitizeChibiConfig } from './chibiConfig';
import type {
  ChibiCharacterConfig,
  ChibiHairStyle,
  ChibiHatStyle,
  ChibiOutfitStyle,
  ChibiShoeStyle,
  PlayerPose,
  PlayerPosture,
} from './types';

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(6, 10, 18, 0.52)');
  grad.addColorStop(0.6, 'rgba(6, 10, 18, 0.2)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type AnimStateName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'sit'
  | 'sit_floor'
  | 'lie'
  | 'wave'
  | 'cheer'
  | 'pushups'
  | 'situps'
  | 'interact';

const HAIR_PART_MAP: Record<ChibiHairStyle, string> = {
  short_fluffy: 'hair_short',
  twin_tails: 'hair_long',
  long_flowing: 'hair_long',
  ponytail: 'hair_ponytail',
  twin_buns: 'hair_bun',
  curly_bob: 'hair_tousled',
  side_sweep: 'hair_tousled',
  spiky: 'hair_short',
};

const OUTFIT_PART_MAP: Record<
  ChibiOutfitStyle,
  { top: string; bottom: string; skirtAccent?: boolean }
> = {
  pbb_tee: { top: 'top_tee', bottom: 'bottom_shorts' },
  hoodie: { top: 'top_long', bottom: 'bottom_trousers' },
  varsity: { top: 'top_long', bottom: 'bottom_shorts' },
  overalls: { top: 'top_tunic', bottom: 'bottom_trousers' },
  dress: { top: 'top_tunic', bottom: 'bottom_shorts', skirtAccent: true },
  pajamas: { top: 'top_long', bottom: 'bottom_trousers' },
  tracksuit: { top: 'top_long', bottom: 'bottom_trousers' },
};

const SHOE_PART_MAP: Record<ChibiShoeStyle, string> = {
  sneakers: 'boots_low',
  boots: 'boots_tall',
  slippers: 'boots_low',
  loafers: 'boots_low',
};

const HAT_GLB_MAP: Partial<Record<ChibiHatStyle, string>> = {
  cap: 'hat_cap',
  beanie: 'hat_beanie',
};

/**
 * Open-source rigged, modular, customizable 3D Chibi Housemate (`NoLimitNexus/game-models`
 * CC0 Body + modular skinned clothing/hair/hats + KayKit CC0 skeletal animations).
 *
 * All customization options (hair, outfit, shoes, hats, glasses, wings, cat ears/tail,
 * expressions, colors, stature, head scale) update cleanly in real time with zero network
 * dependency once precached.
 */
export class ChibiCharacterRig {
  public readonly root = new THREE.Group();
  private readonly scaleGroup = new THREE.Group();
  private readonly modelContainer = new THREE.Group();
  private readonly shadowMesh: THREE.Mesh;
  private readonly shadowTex: THREE.CanvasTexture;

  private config: ChibiCharacterConfig;
  private readonly onRigUpdated?: () => void;

  private bodyRoot: THREE.Object3D | null = null;
  private bodyMeshesByName = new Map<string, THREE.Object3D>();
  private bonesByName = new Map<string, THREE.Bone>();
  private manifestPartsById = new Map<string, CharacterManifestPart>();

  private mixer: THREE.AnimationMixer | null = null;
  private animActions = new Map<AnimStateName, THREE.AnimationAction>();
  private currentAnim: AnimStateName | null = null;

  private attachedParts: THREE.Object3D[] = [];
  private attachedPartMaterials: THREE.Material[] = [];
  private attachedPartIdsKey = '';
  private configApplySeq = 0;
  private disposed = false;

  // Bone-attached extra groups (cat ears, bunny ears, crown, headphones, glasses, blush, wings, cat tail, nape hairline)
  private headExtras = new THREE.Group();
  private chestExtras = new THREE.Group();
  private hipsExtras = new THREE.Group();
  private extraGeos: THREE.BufferGeometry[] = [];
  private extraMats: THREE.Material[] = [];

  private wingLeft: THREE.Group | null = null;
  private wingRight: THREE.Group | null = null;
  private catTailPivot: THREE.Group | null = null;
  private hairAccentPivots: THREE.Group[] = [];

  private lastPosture: PlayerPosture = 'standing';
  private ready = false;

  constructor(initialConfig: ChibiCharacterConfig, onRigUpdated?: () => void) {
    this.config = sanitizeChibiConfig(initialConfig);
    this.onRigUpdated = onRigUpdated;
    this.root.name = 'chibi_character_rig';
    this.root.add(this.scaleGroup);
    this.scaleGroup.add(this.modelContainer);

    // Soft grounded contact shadow
    this.shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
    });
    this.shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.014;
    this.root.add(this.shadowMesh);

    this.headExtras.name = 'chibi_head_extras';
    this.chestExtras.name = 'chibi_chest_extras';
    this.hipsExtras.name = 'chibi_hips_extras';

    this.applyScale();
    void this.initRigAsync();
  }

  public getConfig(): ChibiCharacterConfig {
    return this.config;
  }

  public getHeightMeters(): number {
    return this.config.heightMeters;
  }

  public getEyeHeightMeters(): number {
    return Math.max(1.08, this.config.heightMeters * 0.85);
  }

  public setVisible(visible: boolean): void {
    this.root.visible = visible;
  }

  private applyScale(): void {
    const heightScale = this.config.heightMeters / CHIBI_MODEL_BASE_HEIGHT;
    this.scaleGroup.scale.setScalar(heightScale);
    const headBone = this.bonesByName.get('head');
    if (headBone) {
      const hs = THREE.MathUtils.clamp(this.config.headScale, 0.85, 1.2);
      headBone.scale.setScalar(hs);
    }
  }

  private async initRigAsync(): Promise<void> {
    try {
      const [manifest, bodyGltf, clipMap] = await Promise.all([
        loadCharacterManifest(),
        loadBodyGlb(),
        loadAllAnimationClips(),
      ]);
      if (this.disposed) return;

      for (const p of manifest.parts) {
        this.manifestPartsById.set(p.id, p);
      }

      const clonedBody = SkeletonUtils.clone(bodyGltf.scene);
      clonedBody.name = 'chibi_glb_body';

      // Clone materials so each local/remote Chibi has independent live colors
      clonedBody.traverse((obj) => {
        if ((obj as THREE.Bone).isBone) {
          this.bonesByName.set(obj.name, obj as THREE.Bone);
        }
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          this.bodyMeshesByName.set(mesh.name, mesh);
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map((m) => m.clone());
          } else if (mesh.material) {
            mesh.material = mesh.material.clone();
          }
        }
      });

      this.bodyRoot = clonedBody;
      this.modelContainer.add(clonedBody);

      // Attach bone-driven extras containers
      const headBone = this.bonesByName.get('head');
      const chestBone = this.bonesByName.get('chest') ?? this.bonesByName.get('spine');
      const hipsBone = this.bonesByName.get('hips');
      if (headBone) headBone.add(this.headExtras);
      if (chestBone) chestBone.add(this.chestExtras);
      if (hipsBone) hipsBone.add(this.hipsExtras);

      // Setup AnimationMixer & bind clips
      this.mixer = new THREE.AnimationMixer(clonedBody);
      const bindClip = (state: AnimStateName, candidates: string[]) => {
        for (const name of candidates) {
          const clip = clipMap.get(name);
          if (clip && this.mixer) {
            const action = this.mixer.clipAction(clip);
            action.loop = THREE.LoopRepeat;
            this.animActions.set(state, action);
            return;
          }
        }
      };
      bindClip('idle', ['Idle_A', 'Idle_B']);
      bindClip('walk', ['Walking_A', 'Walking_B']);
      bindClip('run', ['Running_A', 'Running_B']);
      bindClip('jump', ['Jump_Idle', 'Jump_Full_Short', 'Jump_Start']);
      bindClip('sit', ['Sit_Chair_Idle', 'Sit_Floor_Idle']);
      bindClip('sit_floor', ['Sit_Floor_Idle', 'Sit_Chair_Idle']);
      bindClip('lie', ['Lie_Idle', 'Lie_Down']);
      bindClip('wave', ['Waving']);
      bindClip('cheer', ['Cheering']);
      bindClip('pushups', ['Push_Ups']);
      bindClip('situps', ['Sit_Ups']);
      bindClip('interact', ['Interact', 'PickUp', 'Use_Item']);

      this.ready = true;
      this.applyScale();
      this.applyBodyMaterials();
      this.rebuildBoneExtras();
      this.transitionAnim(this.lastPosture === 'lying' ? 'lie' : this.lastPosture === 'sitting' ? 'sit' : 'idle', 0);
      this.mixer.update(0.016);

      await this.syncModularParts(this.configApplySeq);
      if (!this.disposed) {
        this.onRigUpdated?.();
      }
    } catch (err) {
      console.warn('Chibi rig load error:', err);
    }
  }

  public rebuild(nextConfig: ChibiCharacterConfig): void {
    this.config = sanitizeChibiConfig(nextConfig);
    this.configApplySeq += 1;
    const seq = this.configApplySeq;
    this.applyScale();
    if (!this.ready || !this.bodyRoot) return;

    this.applyBodyMaterials();
    this.applyPartMaterials();
    this.rebuildBoneExtras();
    void this.syncModularParts(seq);
    this.onRigUpdated?.();
  }

  private computeDesiredPartIds(cfg: ChibiCharacterConfig): string[] {
    const ids: string[] = [];
    const hairId = HAIR_PART_MAP[cfg.hairStyle] ?? 'hair_short';
    ids.push(hairId);

    const outfit = OUTFIT_PART_MAP[cfg.outfitStyle] ?? OUTFIT_PART_MAP.pbb_tee;
    ids.push(outfit.top, outfit.bottom);

    const shoeId = SHOE_PART_MAP[cfg.shoeStyle] ?? 'boots_low';
    ids.push(shoeId);

    const hatPart = HAT_GLB_MAP[cfg.hatStyle];
    if (hatPart) {
      ids.push(hatPart);
    }

    if (cfg.backAccessory === 'backpack') {
      ids.push('back_pack');
    }

    return ids;
  }

  private async syncModularParts(seq: number): Promise<void> {
    if (!this.bodyRoot || this.disposed) return;
    const desiredIds = this.computeDesiredPartIds(this.config);
    const key = desiredIds.join('|');
    if (key === this.attachedPartIdsKey) {
      this.applyPartMaterials();
      return;
    }

    const loaded = await Promise.all(
      desiredIds.map(async (id) => {
        try {
          const gltf = await loadPartGlb(id);
          return { id, gltf };
        } catch {
          return null;
        }
      }),
    );

    if (this.disposed || seq !== this.configApplySeq || !this.bodyRoot) return;

    this.clearAttachedParts();

    // Reset all body skin mesh visibility, then hide regions covered by active clothing
    for (const [name, mesh] of this.bodyMeshesByName.entries()) {
      if (name.startsWith('skin_')) {
        mesh.visible = true;
      }
    }

    const hiddenRegions = new Set<string>();
    for (const item of loaded) {
      if (!item) continue;
      const meta = this.manifestPartsById.get(item.id);
      if (meta) {
        for (const h of meta.hides) hiddenRegions.add(h);
      }
    }
    for (const region of hiddenRegions) {
      const m = this.bodyMeshesByName.get(region);
      if (m) m.visible = false;
    }

    // Bind each loaded part's SkinnedMeshes to our cloned body skeleton
    for (const item of loaded) {
      if (!item) continue;
      const partGroup = new THREE.Group();
      partGroup.name = `part_${item.id}`;
      partGroup.userData.partId = item.id;

      item.gltf.scene.traverse((child) => {
        const srcSkinned = child as THREE.SkinnedMesh;
        if (!srcSkinned.isSkinnedMesh) return;

        const mat = Array.isArray(srcSkinned.material)
          ? srcSkinned.material.map((m) => m.clone())
          : srcSkinned.material.clone();
        if (Array.isArray(mat)) {
          this.attachedPartMaterials.push(...mat);
        } else {
          this.attachedPartMaterials.push(mat);
        }

        const clonedMesh = new THREE.SkinnedMesh(srcSkinned.geometry, mat);
        clonedMesh.name = srcSkinned.name || item.id;
        clonedMesh.castShadow = true;
        clonedMesh.receiveShadow = true;
        clonedMesh.frustumCulled = false;

        // Remap part skeleton bones onto the live body bones by name
        const remappedBones: THREE.Bone[] = [];
        const remappedInverses: THREE.Matrix4[] = [];
        const srcBones = srcSkinned.skeleton.bones;
        const srcInverses = srcSkinned.skeleton.boneInverses;
        for (let i = 0; i < srcBones.length; i++) {
          const targetBone = this.bonesByName.get(srcBones[i].name);
          if (targetBone) {
            remappedBones.push(targetBone);
            remappedInverses.push(srcInverses[i] ? srcInverses[i].clone() : new THREE.Matrix4());
          }
        }
        if (remappedBones.length === srcBones.length) {
          const skeleton = new THREE.Skeleton(remappedBones, remappedInverses);
          clonedMesh.bind(skeleton, srcSkinned.bindMatrix.clone());
        } else {
          clonedMesh.bind(srcSkinned.skeleton, srcSkinned.bindMatrix.clone());
        }

        partGroup.add(clonedMesh);
      });

      this.bodyRoot.add(partGroup);
      this.attachedParts.push(partGroup);
    }

    this.attachedPartIdsKey = key;
    this.applyPartMaterials();
    this.onRigUpdated?.();
  }

  private clearAttachedParts(): void {
    for (const part of this.attachedParts) {
      part.parent?.remove(part);
    }
    this.attachedParts = [];
    for (const mat of this.attachedPartMaterials) {
      mat.dispose();
    }
    this.attachedPartMaterials = [];
    this.attachedPartIdsKey = '';
  }

  private applyBodyMaterials(): void {
    if (!this.bodyRoot) return;
    const cfg = this.config;
    const skinCol = new THREE.Color(cfg.skinColor);
    const eyeCol = new THREE.Color(cfg.eyeColor);
    const hairCol = new THREE.Color(cfg.hairColor);
    const browCol = hairCol.clone().multiplyScalar(0.72);
    const mouthCol = new THREE.Color(
      cfg.expression === 'wink' || cfg.expression === 'starry' ? '#e85d75' : '#b8504a',
    );

    this.bodyRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      if (this.attachedParts.some((p) => p === obj || p.children.includes(obj))) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std.color) continue;
        const name = (std.name || '').toLowerCase();
        if (name.includes('skin')) {
          std.color.copy(skinCol);
          std.roughness = 0.72;
          std.metalness = 0.02;
        } else if (name.includes('eyeshine')) {
          std.color.set('#ffffff');
          std.emissive?.set('#ffffff');
          std.emissiveIntensity = cfg.expression === 'starry' ? 0.9 : 0.45;
          std.roughness = 0.15;
        } else if (name.includes('eye')) {
          std.color.copy(eyeCol);
          std.roughness = 0.22;
        } else if (name.includes('hair')) {
          std.color.copy(browCol);
          std.roughness = 0.65;
        } else if (name.includes('mouth')) {
          std.color.copy(mouthCol);
          std.roughness = 0.55;
        }
        std.needsUpdate = true;
      }
    });
  }

  private applyPartMaterials(): void {
    const cfg = this.config;
    const hairCol = new THREE.Color(cfg.hairColor);
    const topCol = new THREE.Color(cfg.topColor);
    const accentCol = new THREE.Color(cfg.accentColor);
    const bottomCol = new THREE.Color(cfg.bottomColor);
    const shoeCol = new THREE.Color(cfg.shoeColor);
    const hatCol = new THREE.Color(cfg.hatColor);
    const accCol = new THREE.Color(cfg.accessoryColor);

    for (const part of this.attachedParts) {
      const partId = String(part.userData.partId || '');
      part.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std.color) continue;
          const mname = (std.name || '').toLowerCase();
          if (partId.startsWith('hair_') || mname.includes('hair')) {
            std.color.copy(hairCol);
            std.roughness = 0.56;
            std.metalness = 0.04;
          } else if (partId.startsWith('top_')) {
            if (mname.includes('linen')) {
              std.color.copy(accentCol);
            } else if (mname.includes('belt')) {
              std.color.copy(accentCol).multiplyScalar(0.7);
            } else {
              std.color.copy(topCol);
            }
            std.roughness = 0.78;
          } else if (partId.startsWith('bottom_')) {
            if (mname.includes('belt')) {
              std.color.copy(accentCol);
            } else {
              std.color.copy(bottomCol);
            }
            std.roughness = 0.8;
          } else if (partId.startsWith('boots_')) {
            if (mname.includes('linen')) {
              std.color.copy(accentCol);
            } else {
              std.color.copy(shoeCol);
            }
            std.roughness = 0.62;
          } else if (partId.startsWith('hat_')) {
            if (mname.includes('hatband')) {
              std.color.copy(accentCol);
            } else {
              std.color.copy(hatCol);
            }
            std.roughness = 0.74;
          } else if (partId === 'back_pack') {
            std.color.copy(accCol);
            std.roughness = 0.72;
          }
          std.needsUpdate = true;
        }
      });
    }
  }

  private clearBoneExtras(): void {
    this.headExtras.clear();
    this.chestExtras.clear();
    this.hipsExtras.clear();
    for (const g of this.extraGeos) g.dispose();
    for (const m of this.extraMats) m.dispose();
    this.extraGeos = [];
    this.extraMats = [];
    this.wingLeft = null;
    this.wingRight = null;
    this.catTailPivot = null;
    this.hairAccentPivots = [];
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.extraGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.extraMats.push(m);
    return m;
  }

  private rebuildBoneExtras(): void {
    this.clearBoneExtras();
    const cfg = this.config;

    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.56, metalness: 0.04 }),
    );
    const hatMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: cfg.hatColor, roughness: 0.6, metalness: 0.08 }),
    );
    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: cfg.accentColor, roughness: 0.5, metalness: 0.12 }),
    );
    const accMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: cfg.accessoryColor, roughness: 0.48, metalness: 0.14 }),
    );
    const darkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1b202c', roughness: 0.35, metalness: 0.35 }),
    );
    const goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.78 }),
    );
    const innerEarMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#f9a8d4', roughness: 0.65 }),
    );

    // 1. Strictly back-of-head hairline nape cap (phi 1.12π..1.88π keeps every vertex behind the ears at z < -0.22 so it never clips into cheeks/face)
    const napeCap = new THREE.Mesh(
      this.trackGeo(
        new THREE.SphereGeometry(
          0.482,
          20,
          14,
          Math.PI * 1.12,
          Math.PI * 0.76,
          Math.PI * 0.16,
          Math.PI * 0.56,
        ),
      ),
      hairMat,
    );
    napeCap.position.set(0, 0.38, -0.055);
    napeCap.scale.set(0.99, 0.94, 0.98);
    napeCap.castShadow = true;
    this.headExtras.add(napeCap);

    // 2. Signature extra hair silhouettes for styles beyond the 5 base GLB hairstyles
    if (cfg.hairStyle === 'twin_tails') {
      for (const side of [-1, 1]) {
        const tie = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.085, 0.03, 8, 16)), accentMat);
        tie.position.set(side * 0.48, 0.46, -0.14);
        tie.rotation.y = Math.PI / 2;
        this.headExtras.add(tie);

        const tailPivot = new THREE.Group();
        tailPivot.position.set(side * 0.5, 0.46, -0.15);
        const upper = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.11, 0.42, 6, 10)), hairMat);
        upper.position.set(side * 0.12, -0.26, -0.05);
        upper.rotation.z = side * 0.24;
        const tip = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.11, 0.28, 10)), hairMat);
        tip.position.set(side * 0.2, -0.58, -0.07);
        tip.rotation.z = Math.PI + side * 0.12;
        tailPivot.add(upper, tip);
        this.headExtras.add(tailPivot);
        this.hairAccentPivots.push(tailPivot);
      }
    } else if (cfg.hairStyle === 'twin_buns') {
      for (const side of [-1, 1]) {
        const bun = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.19, 16, 14)), hairMat);
        bun.position.set(side * 0.42, 0.74, -0.08);
        const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.14, 0.028, 8, 16)), accentMat);
        ring.position.set(side * 0.37, 0.67, -0.08);
        ring.rotation.y = Math.PI / 2;
        ring.rotation.x = side * 0.55;
        this.headExtras.add(bun, ring);
      }
    } else if (cfg.hairStyle === 'spiky') {
      const spikeGeo = this.trackGeo(new THREE.ConeGeometry(0.11, 0.34, 7));
      const coords: Array<[number, number, number, number, number]> = [
        [0, 0.92, 0.06, 0.16, 0],
        [-0.24, 0.85, 0.02, 0.1, 0.5],
        [0.24, 0.85, 0.02, 0.1, -0.5],
        [-0.36, 0.7, -0.14, -0.18, 0.78],
        [0.36, 0.7, -0.14, -0.18, -0.78],
        [0, 0.82, -0.26, -0.58, 0],
      ];
      for (const [sx, sy, sz, rx, rz] of coords) {
        const sp = new THREE.Mesh(spikeGeo, hairMat);
        sp.position.set(sx, sy, sz);
        sp.rotation.set(rx, 0, rz);
        this.headExtras.add(sp);
      }
    } else if (cfg.hairStyle === 'short_fluffy') {
      // Cute top ahoge cowlick
      const ahoge = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.055, 0.22, 8)), hairMat);
      ahoge.position.set(0.04, 0.94, 0.02);
      ahoge.rotation.z = -0.34;
      this.headExtras.add(ahoge);
    }

    // 3. Cute rosy cheek blush pads positioned cleanly under the eyes
    if (cfg.blushIntensity > 0.04) {
      const blushMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#fb7185',
          transparent: true,
          opacity: Math.min(0.58, cfg.blushIntensity * 0.58),
          depthWrite: false,
        }),
      );
      const blushGeo = this.trackGeo(new THREE.CircleGeometry(0.082, 16));
      for (const side of [-1, 1]) {
        const blush = new THREE.Mesh(blushGeo, blushMat);
        blush.position.set(side * 0.255, 0.325, 0.452);
        blush.rotation.y = side * 0.42;
        blush.scale.set(1.22, 0.68, 1);
        this.headExtras.add(blush);
      }
    }

    // 4. Expressive facial accents aligned with Body.glb eyes (y ≈ 0.46)
    if (cfg.expression === 'starry') {
      const starMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      const starGeo = this.trackGeo(new THREE.OctahedronGeometry(0.032, 0));
      for (const side of [-1, 1]) {
        const star = new THREE.Mesh(starGeo, starMat);
        star.position.set(side * 0.165, 0.475, 0.485);
        this.headExtras.add(star);
      }
    } else if (cfg.expression === 'wink') {
      const lidMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.72 }),
      );
      const lid = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.084, 12, 10)), lidMat);
      lid.position.set(0.165, 0.46, 0.455);
      lid.scale.set(1.15, 0.88, 0.55);
      const winkArc = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.055, 0.012, 6, 12, Math.PI)),
        darkMat,
      );
      winkArc.position.set(0.165, 0.445, 0.495);
      this.headExtras.add(lid, winkArc);
    } else if (cfg.expression === 'sleepy') {
      const lidMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.72 }),
      );
      for (const side of [-1, 1]) {
        const lid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.15, 0.06, 0.05)), lidMat);
        lid.position.set(side * 0.165, 0.5, 0.475);
        this.headExtras.add(lid);
      }
    }

    // 5. Headwear extras (Cat Ears, Bunny Ears, Crown, Headphones) — positioned cleanly above hair crown
    if (cfg.hatStyle === 'cat_ears') {
      const band = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.49, 0.028, 8, 26, Math.PI)),
        darkMat,
      );
      band.position.set(0, 0.62, 0.01);
      this.headExtras.add(band);
      for (const side of [-1, 1]) {
        const outer = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.145, 0.31, 4)), hatMat);
        outer.position.set(side * 0.29, 1.07, 0.01);
        outer.rotation.z = -side * 0.26;
        outer.rotation.y = Math.PI / 4;
        outer.castShadow = true;
        const inner = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.088, 0.21, 4)), innerEarMat);
        inner.position.set(side * 0.29, 1.05, 0.052);
        inner.rotation.z = -side * 0.26;
        inner.rotation.y = Math.PI / 4;
        this.headExtras.add(outer, inner);
      }
    } else if (cfg.hatStyle === 'bunny_ears') {
      const band = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.49, 0.03, 8, 26, Math.PI)),
        hatMat,
      );
      band.position.set(0, 0.62, 0.01);
      this.headExtras.add(band);
      for (const side of [-1, 1]) {
        const earPivot = new THREE.Group();
        earPivot.position.set(side * 0.23, 0.96, 0.01);
        const outer = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.09, 0.38, 6, 10)), hatMat);
        outer.position.set(0, 0.22, 0);
        outer.scale.set(1.0, 1.0, 0.58);
        outer.rotation.z = -side * 0.16;
        const inner = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.052, 0.28, 6, 8)), innerEarMat);
        inner.position.set(0, 0.21, 0.036);
        inner.scale.set(1.0, 1.0, 0.45);
        inner.rotation.z = -side * 0.16;
        earPivot.add(outer, inner);
        this.headExtras.add(earPivot);
        this.hairAccentPivots.push(earPivot);
      }
    } else if (cfg.hatStyle === 'crown') {
      const crownGroup = new THREE.Group();
      crownGroup.position.set(0, 0.96, 0.02);
      const base = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.12, 16)), goldMat);
      crownGroup.add(base);
      const spikeGeo = this.trackGeo(new THREE.ConeGeometry(0.06, 0.16, 6));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sp = new THREE.Mesh(spikeGeo, goldMat);
        sp.position.set(Math.sin(a) * 0.21, 0.12, Math.cos(a) * 0.21);
        crownGroup.add(sp);
      }
      const gem = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.05, 0)), accentMat);
      gem.position.set(0, 0.03, 0.235);
      crownGroup.add(gem);
      this.headExtras.add(crownGroup);
    } else if (cfg.hatStyle === 'headphones') {
      const band = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.55, 0.042, 8, 28, Math.PI)),
        hatMat,
      );
      band.position.set(0, 0.48, 0);
      this.headExtras.add(band);
      for (const side of [-1, 1]) {
        const cup = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.11, 16)), hatMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 0.56, 0.36, 0);
        const cushion = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.12, 0.035, 8, 16)), accentMat);
        cushion.rotation.y = Math.PI / 2;
        cushion.position.set(side * 0.51, 0.36, 0);
        this.headExtras.add(cup, cushion);
      }
    }

    // 6. Eyewear (Round, Square, Star Shades, Heart)
    if (cfg.glassesStyle !== 'none') {
      const isStarShades = cfg.glassesStyle === 'star_shades';
      const isSquare = cfg.glassesStyle === 'square';
      const isHeart = cfg.glassesStyle === 'heart';
      const frameMat = isStarShades ? goldMat : isHeart ? accentMat : darkMat;
      const lensMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: isStarShades ? '#0f172a' : isHeart ? '#f472b6' : '#bae6fd',
          transparent: true,
          opacity: isStarShades ? 0.92 : isHeart ? 0.55 : 0.35,
          roughness: 0.12,
          metalness: 0.25,
        }),
      );
      const glasses = new THREE.Group();
      glasses.position.set(0, 0.455, 0.505);

      const bridge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 0.024, 0.024)), frameMat);
      glasses.add(bridge);

      for (const side of [-1, 1]) {
        if (isSquare) {
          const lens = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.185, 0.125, 0.026)), lensMat);
          lens.position.set(side * 0.165, 0, 0);
          const rim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.205, 0.145, 0.02)), frameMat);
          rim.position.set(side * 0.165, 0, -0.008);
          glasses.add(rim, lens);
        } else {
          const rim = new THREE.Mesh(
            this.trackGeo(
              new THREE.TorusGeometry(
                0.09,
                0.016,
                8,
                isStarShades ? 5 : 20,
              ),
            ),
            frameMat,
          );
          rim.position.set(side * 0.165, 0, 0);
          if (isStarShades) rim.rotation.z = Math.PI / 10;
          const lens = new THREE.Mesh(
            this.trackGeo(new THREE.CircleGeometry(0.084, isStarShades ? 5 : 16)),
            lensMat,
          );
          lens.position.set(side * 0.165, 0, -0.004);
          if (isStarShades) lens.rotation.z = Math.PI / 10;
          glasses.add(rim, lens);
        }
        const arm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.022, 0.024, 0.38)), frameMat);
        arm.position.set(side * 0.275, 0.005, -0.19);
        glasses.add(arm);
      }
      this.headExtras.add(glasses);
    }

    // 7. Dress pleated skirt flare on hips bone for extra cuteness
    const outfitDef = OUTFIT_PART_MAP[cfg.outfitStyle];
    if (outfitDef?.skirtAccent) {
      const skirtMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: cfg.bottomColor,
          roughness: 0.72,
          side: THREE.DoubleSide,
        }),
      );
      const skirt = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.305, 0.435, 0.34, 18, 1, true)),
        skirtMat,
      );
      skirt.position.set(0, -0.07, 0);
      skirt.castShadow = true;
      const hem = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.43, 0.022, 8, 20)),
        accentMat,
      );
      hem.rotation.x = Math.PI / 2;
      hem.position.set(0, -0.23, 0);
      this.hipsExtras.add(skirt, hem);
    }

    // 8. Back accessories (Angel Wings, Cape, Cat Tail — Backpack uses the skinned `back_pack.glb`)
    if (cfg.backAccessory === 'angel_wings') {
      const featherMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: cfg.accessoryColor, roughness: 0.45, metalness: 0.08 }),
      );
      const buildWing = (side: number) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.14, 0.16, -0.22);
        for (let i = 0; i < 3; i++) {
          const feather = new THREE.Mesh(
            this.trackGeo(new THREE.CapsuleGeometry(0.075 - i * 0.012, 0.38 - i * 0.07, 6, 10)),
            featherMat,
          );
          feather.position.set(side * (0.24 + i * 0.04), 0.1 - i * 0.13, -0.05 - i * 0.02);
          feather.rotation.z = side * (-0.85 - i * 0.25);
          feather.scale.set(1, 1, 0.38);
          pivot.add(feather);
        }
        return pivot;
      };
      this.wingLeft = buildWing(-1);
      this.wingRight = buildWing(1);
      this.chestExtras.add(this.wingLeft, this.wingRight);
    } else if (cfg.backAccessory === 'devil_wings') {
      const buildDevilWing = (side: number) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.14, 0.16, -0.22);
        const upper = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.14, 0.5, 4)),
          accMat,
        );
        upper.position.set(side * 0.26, 0.14, -0.06);
        upper.rotation.z = side * -1.05;
        upper.scale.set(1, 1, 0.28);
        const lower = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(0.12, 0.4, 4)),
          accMat,
        );
        lower.position.set(side * 0.22, -0.06, -0.05);
        lower.rotation.z = side * -1.55;
        lower.scale.set(1, 1, 0.28);
        pivot.add(upper, lower);
        return pivot;
      };
      this.wingLeft = buildDevilWing(-1);
      this.wingRight = buildDevilWing(1);
      this.chestExtras.add(this.wingLeft, this.wingRight);
    } else if (cfg.backAccessory === 'cat_tail') {
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, -0.04, -0.24);
      const seg1 = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.05, 0.34, 6, 10)), accMat);
      seg1.position.set(0, 0.06, -0.18);
      seg1.rotation.x = -1.1;
      const seg2 = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.048, 0.28, 6, 10)), accMat);
      seg2.position.set(0, 0.24, -0.34);
      seg2.rotation.x = -0.28;
      const tip = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.062, 10, 10)), accentMat);
      tip.position.set(0, 0.4, -0.37);
      tailPivot.add(seg1, seg2, tip);
      this.hipsExtras.add(tailPivot);
      this.catTailPivot = tailPivot;
    }
  }

  private transitionAnim(target: AnimStateName, fadeSec: number): void {
    if (this.currentAnim === target) return;
    const nextAction = this.animActions.get(target);
    if (!nextAction) return;

    const prevAction = this.currentAnim ? this.animActions.get(this.currentAnim) : undefined;
    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      if (fadeSec <= 0.001) {
        prevAction.stop();
      } else {
        prevAction.crossFadeTo(nextAction, fadeSec, false);
      }
    }
    this.currentAnim = target;
  }

  public updateAnimation(
    dt: number,
    horizontalSpeed: number,
    grounded: boolean,
    crouching: boolean,
    posture: PlayerPosture,
    _holdingProp: boolean,
    _headPitch: number,
    elapsed: number,
    pose: PlayerPose = 'none',
  ): void {
    this.lastPosture = posture;
    // Hide ground contact shadow while lying flat on a mattress or floor
    this.shadowMesh.visible = posture !== 'lying' && pose !== 'lie_floor';

    if (!this.ready || !this.mixer) return;

    let desired: AnimStateName = 'idle';
    let fadeSec = 0.16;
    let timeScale = 1.0;

    if (posture === 'lying') {
      desired = 'lie';
      fadeSec = 0; // Snap immediately into lying pose so mattress alignment is instant
    } else if (posture === 'sitting') {
      desired = 'sit';
      fadeSec = 0;
    } else if (!grounded) {
      desired = 'jump';
      fadeSec = 0.08;
    } else if (pose !== 'none' && horizontalSpeed <= 0.35) {
      if (pose === 'sit_floor') {
        desired = 'sit_floor';
        fadeSec = 0.12;
      } else if (pose === 'lie_floor') {
        desired = 'lie';
        fadeSec = 0.14;
      } else if (pose === 'wave') {
        desired = 'wave';
        fadeSec = 0.12;
      } else if (pose === 'cheer') {
        desired = 'cheer';
        fadeSec = 0.12;
      } else if (pose === 'pushups') {
        desired = 'pushups';
        fadeSec = 0.14;
      } else if (pose === 'situps') {
        desired = 'situps';
        fadeSec = 0.14;
      } else if (pose === 'interact') {
        desired = 'interact';
        fadeSec = 0.08;
        timeScale = 1.25;
      }
    } else if (horizontalSpeed > 4.2) {
      desired = 'run';
      timeScale = THREE.MathUtils.clamp(horizontalSpeed / 5.4, 0.85, 1.45);
    } else if (horizontalSpeed > 0.22) {
      desired = 'walk';
      timeScale = THREE.MathUtils.clamp(
        horizontalSpeed / (crouching ? 2.0 : 2.6),
        0.65,
        1.5,
      );
    }

    this.transitionAnim(desired, fadeSec);

    const active = this.animActions.get(desired);
    if (active) {
      active.setEffectiveTimeScale(timeScale);
    }

    // Noticeable crouch compression so crouch stealth posture is clearly visible to all players
    const baseScale = this.config.heightMeters / CHIBI_MODEL_BASE_HEIGHT;
    const isCrouchStanding = crouching && posture === 'standing' && pose === 'none';
    const targetScaleY = isCrouchStanding ? baseScale * 0.76 : baseScale;
    this.scaleGroup.scale.y = THREE.MathUtils.damp(this.scaleGroup.scale.y, targetScaleY, 14, dt);
    this.scaleGroup.scale.x = isCrouchStanding ? baseScale * 1.04 : baseScale;
    this.scaleGroup.scale.z = isCrouchStanding ? baseScale * 1.04 : baseScale;

    this.mixer.update(Math.min(dt, 0.08));

    // Re-apply user headScale cleanly after mixer evaluates bone channels
    const headBone = this.bonesByName.get('head');
    if (headBone) {
      headBone.scale.setScalar(THREE.MathUtils.clamp(this.config.headScale, 0.85, 1.2));
    }

    // Secondary lively motion on wings, cat tail, twin-tails, and bunny ears
    const moveFactor = Math.min(1.2, horizontalSpeed / 3.5);
    if (this.wingLeft && this.wingRight) {
      const flap = (grounded ? 0.14 : 0.44) * Math.sin(elapsed * (grounded ? 4.2 : 13.0));
      this.wingLeft.rotation.y = flap;
      this.wingRight.rotation.y = -flap;
    }
    if (this.catTailPivot) {
      this.catTailPivot.rotation.y = Math.sin(elapsed * (3.2 + moveFactor * 2.8)) * 0.34;
    }
    if (this.hairAccentPivots.length > 0) {
      const bob =
        posture === 'lying'
          ? 0
          : grounded && moveFactor > 0.06
            ? Math.sin(elapsed * 9.5) * 0.11
            : Math.sin(elapsed * 2.4) * 0.03;
      for (const p of this.hairAccentPivots) {
        p.rotation.x = bob;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.clearAttachedParts();
    this.clearBoneExtras();
    if (this.mixer && this.bodyRoot) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.bodyRoot);
    }
    if (this.bodyRoot) {
      this.bodyRoot.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
      this.bodyRoot.parent?.remove(this.bodyRoot);
      this.bodyRoot = null;
    }
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
    this.shadowTex.dispose();
  }
}
