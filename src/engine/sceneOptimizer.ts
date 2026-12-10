import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface SceneOptimizationStats {
  mergedSourceMeshes: number;
  createdBatches: number;
  drawCallsSaved: number;
}

/**
 * Reverse triangle winding order on a non-indexed BufferGeometry when a mesh
 * has a negative-determinant world transform (mirrored scale), preserving
 * outward-facing normals after baking matrixWorld.
 */
function flipNonIndexedWinding(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 3) {
    const i1 = i + 1;
    const i2 = i + 2;
    const px = pos.getX(i1);
    const py = pos.getY(i1);
    const pz = pos.getZ(i1);
    pos.setXYZ(i1, pos.getX(i2), pos.getY(i2), pos.getZ(i2));
    pos.setXYZ(i2, px, py, pz);

    if (norm) {
      const nx = norm.getX(i1);
      const ny = norm.getY(i1);
      const nz = norm.getZ(i1);
      norm.setXYZ(i1, norm.getX(i2), norm.getY(i2), norm.getZ(i2));
      norm.setXYZ(i2, nx, ny, nz);
    }
    if (uv) {
      const u1 = uv.getX(i1);
      const v1 = uv.getY(i1);
      uv.setXY(i1, uv.getX(i2), uv.getY(i2));
      uv.setXY(i2, u1, v1);
    }
  }
}

/**
 * Normalize a static mesh's geometry into world space with uniform attributes
 * (position, normal, uv) so `mergeGeometries` can batch hundreds of meshes per
 * shared material into a single GPU draw call with zero visual change.
 */
function bakeWorldGeometry(mesh: THREE.Mesh): THREE.BufferGeometry | null {
  const src = mesh.geometry;
  if (!src || !src.attributes.position) return null;

  const nonIndexed = src.index ? src.toNonIndexed() : src.clone();
  nonIndexed.applyMatrix4(mesh.matrixWorld);

  if (mesh.matrixWorld.determinant() < 0) {
    flipNonIndexedWinding(nonIndexed);
  }

  if (!nonIndexed.attributes.normal) {
    nonIndexed.computeVertexNormals();
  }

  const vertCount = nonIndexed.attributes.position.count;
  if (!nonIndexed.attributes.uv) {
    nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2));
  }

  // Keep only the standard attribute set so all geometries in a material bucket match cleanly
  for (const attrName of Object.keys(nonIndexed.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      nonIndexed.deleteAttribute(attrName);
    }
  }

  // Clear groups to guarantee clean single-material draw call
  nonIndexed.clearGroups();
  return nonIndexed;
}

/**
 * Collapse all eligible static opaque meshes under `root` into material-grouped
 * merged batches and freeze static transform matrices (`matrixAutoUpdate = false`).
 *
 * Interactive, animated, transparent, and runtime-mutated-material objects are
 * preserved untouched so raycasting, door hinges, elevator slides, physics props,
 * CCTV screens, and lighting fixtures continue working identically.
 */
export function optimizeStaticSceneMeshes(
  root: THREE.Group,
  dynamicRoots: Iterable<THREE.Object3D>,
  dynamicMaterials: Set<THREE.Material>,
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T,
): SceneOptimizationStats {
  root.updateMatrixWorld(true);

  // Mark every dynamic/interactive object and all of its descendants as protected
  const protectedObjects = new Set<THREE.Object3D>();
  for (const obj of dynamicRoots) {
    if (!obj) continue;
    obj.traverse((child) => protectedObjects.add(child));
  }

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    meshes: THREE.Mesh[];
  }

  const buckets = new Map<string, Bucket>();
  const allMeshes: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      allMeshes.push(obj);
    }
  });

  for (const mesh of allMeshes) {
    if (protectedObjects.has(mesh)) continue;
    if (Array.isArray(mesh.material)) continue;
    const mat = mesh.material;
    if (!mat || dynamicMaterials.has(mat)) continue;
    // Skip alpha-blended transparent meshes (e.g. shower glass, windows) to preserve depth sort order
    if (mat.transparent && mat.opacity < 0.99) continue;

    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
  }

  let mergedSourceMeshes = 0;
  let createdBatches = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) {
      // Still freeze single static mesh world transforms to save matrix recomputation
      const single = bucket.meshes[0];
      if (single && single.parent === root) {
        single.matrixAutoUpdate = false;
        single.updateMatrix();
      }
      continue;
    }

    const bakedGeos: THREE.BufferGeometry[] = [];
    const validMeshes: THREE.Mesh[] = [];
    for (const mesh of bucket.meshes) {
      const baked = bakeWorldGeometry(mesh);
      if (baked) {
        bakedGeos.push(baked);
        validMeshes.push(mesh);
      }
    }

    if (bakedGeos.length < 2) {
      bakedGeos.forEach((g) => g.dispose());
      continue;
    }

    const merged = mergeGeometries(bakedGeos, false);
    bakedGeos.forEach((g) => g.dispose());
    if (!merged) continue;

    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    trackGeo(merged);

    const batchMesh = new THREE.Mesh(merged, bucket.material);
    batchMesh.castShadow = bucket.castShadow;
    batchMesh.receiveShadow = bucket.receiveShadow;
    batchMesh.matrixAutoUpdate = false;
    batchMesh.updateMatrix();
    root.add(batchMesh);

    for (const mesh of validMeshes) {
      mesh.parent?.remove(mesh);
    }

    mergedSourceMeshes += validMeshes.length;
    createdBatches++;
  }

  // Prune empty non-protected Group wrappers left behind after static mesh extraction
  const pruneEmptyGroups = (node: THREE.Object3D): void => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (protectedObjects.has(child)) continue;
      pruneEmptyGroups(child);
      if (child.type === 'Group' && child.children.length === 0) {
        node.remove(child);
      }
    }
  };
  pruneEmptyGroups(root);

  return {
    mergedSourceMeshes,
    createdBatches,
    drawCallsSaved: Math.max(0, mergedSourceMeshes - createdBatches),
  };
}
