import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Shared local asset loader and in-memory cache for the open-source rigged
 * Chibi character (`NoLimitNexus/game-models` CC0 body + modular skinned parts
 * + KayKit CC0 Medium Rig animation packs).
 *
 * All files are bundled locally under `/models/character/` and precached by
 * Workbox so the character works identically both online and 100% offline.
 */

export const CHARACTER_BASE_PATH = '/models/character';

export const ANIMATION_PACK_FILES = [
  'Rig_Medium_General.glb',
  'Rig_Medium_MovementBasic.glb',
  'Rig_Medium_Simulation.glb',
] as const;

export interface CharacterManifestPart {
  id: string;
  slot: 'hair' | 'beard' | 'top' | 'bottom' | 'boots' | 'hat' | 'back';
  name: string;
  hides: string[];
  file: string;
  materials: Record<string, string>;
}

export interface CharacterManifest {
  body: {
    id: string;
    file: string;
    materials: Record<string, string>;
    meshes: string[];
  };
  parts: CharacterManifestPart[];
}

const loader = new GLTFLoader();

let bodyPromise: Promise<GLTF> | null = null;
let manifestPromise: Promise<CharacterManifest> | null = null;
let animClipsPromise: Promise<Map<string, THREE.AnimationClip>> | null = null;
const partPromises = new Map<string, Promise<GLTF>>();

function loadGltfUrl(url: string): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
}

export function loadCharacterManifest(): Promise<CharacterManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(`${CHARACTER_BASE_PATH}/manifest.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch character manifest (${res.status})`);
        return res.json() as Promise<CharacterManifest>;
      })
      .catch((err) => {
        manifestPromise = null;
        throw err;
      });
  }
  return manifestPromise;
}

export function loadBodyGlb(): Promise<GLTF> {
  if (!bodyPromise) {
    bodyPromise = loadGltfUrl(`${CHARACTER_BASE_PATH}/Body.glb`).catch((err) => {
      bodyPromise = null;
      throw err;
    });
  }
  return bodyPromise;
}

export function loadPartGlb(partId: string): Promise<GLTF> {
  const existing = partPromises.get(partId);
  if (existing) return existing;
  const p = loadGltfUrl(`${CHARACTER_BASE_PATH}/parts/${partId}.glb`).catch((err) => {
    partPromises.delete(partId);
    throw err;
  });
  partPromises.set(partId, p);
  return p;
}

export function loadAllAnimationClips(): Promise<Map<string, THREE.AnimationClip>> {
  if (!animClipsPromise) {
    animClipsPromise = Promise.all(
      ANIMATION_PACK_FILES.map((file) =>
        loadGltfUrl(`${CHARACTER_BASE_PATH}/animations/${file}`),
      ),
    )
      .then((gltfs) => {
        const clipMap = new Map<string, THREE.AnimationClip>();
        for (const gltf of gltfs) {
          for (const clip of gltf.animations) {
            if (!clipMap.has(clip.name)) {
              clipMap.set(clip.name, clip);
            }
          }
        }
        return clipMap;
      })
      .catch((err) => {
        animClipsPromise = null;
        throw err;
      });
  }
  return animClipsPromise;
}

export function preloadCharacterEssentials(): Promise<void> {
  return Promise.all([
    loadCharacterManifest(),
    loadBodyGlb(),
    loadAllAnimationClips(),
    loadPartGlb('hair_short'),
    loadPartGlb('top_tee'),
    loadPartGlb('bottom_shorts'),
    loadPartGlb('boots_low'),
  ])
    .then(() => undefined)
    .catch(() => undefined);
}
