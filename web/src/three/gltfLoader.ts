import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';

export const TRIANGLE_BUDGET_MAX = 100_000;

let sharedLoaderPromise: Promise<GLTFLoader> | null = null;
const glbCache = new Map<string, Promise<LoadedGlbAsset>>();

export async function getConfiguredGltfLoader(): Promise<GLTFLoader> {
  if (!sharedLoaderPromise) {
    sharedLoaderPromise = (async () => {
      THREE.Cache.enabled = true;
      await MeshoptDecoder.ready;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return loader;
    })();
  }
  return sharedLoaderPromise;
}

export function countTriangles(root: THREE.Object3D): number {
  let triangles = 0;
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry;
      if (geo.index) {
        triangles += Math.floor(geo.index.count / 3);
      } else {
        const pos = geo.getAttribute('position');
        if (pos) {
          triangles += Math.floor(pos.count / 3);
        }
      }
    }
  });
  return triangles;
}

export function extractSnapPoints(root: THREE.Object3D): Record<string, THREE.Object3D> {
  const pontos: Record<string, THREE.Object3D> = {};
  root.traverse((obj) => {
    if (obj.name.startsWith('ponto_')) {
      pontos[obj.name] = obj;
    }
  });
  return pontos;
}

export function extractSnapPointOffsets(
  root: THREE.Object3D,
): Record<string, [number, number, number]> {
  root.updateMatrixWorld(true);
  const pontos = extractSnapPoints(root);
  const offsets: Record<string, [number, number, number]> = {};
  const worldVec = new THREE.Vector3();

  for (const [nome, obj] of Object.entries(pontos)) {
    obj.getWorldPosition(worldVec);
    root.worldToLocal(worldVec);
    offsets[nome] = [worldVec.x, worldVec.y, worldVec.z];
  }

  return offsets;
}

export interface LoadedGlbAsset {
  scene: THREE.Group;
  triangles: number;
  snapPoints: string[];
  snapPointOffsets: Record<string, [number, number, number]>;
  withinBudget: boolean;
}

export async function loadGlbAsset(url: string): Promise<LoadedGlbAsset> {
  const loader = await getConfiguredGltfLoader();
  const gltf = await loader.loadAsync(url);
  const triangles = countTriangles(gltf.scene);
  const snapPointOffsets = extractSnapPointOffsets(gltf.scene);
  const snapPoints = Object.keys(snapPointOffsets);

  return {
    scene: gltf.scene,
    triangles,
    snapPoints,
    snapPointOffsets,
    withinBudget: triangles <= TRIANGLE_BUDGET_MAX,
  };
}

function cloneSceneWithOwnMaterials(source: THREE.Group): THREE.Group {
  const cloned = source.clone(true);
  cloned.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => (m instanceof THREE.Material ? m.clone() : m));
      } else if (obj.material instanceof THREE.Material) {
        obj.material = obj.material.clone();
      }
    }
  });
  return cloned;
}

export async function loadCachedGlbInstance(url: string): Promise<LoadedGlbAsset> {
  let promise = glbCache.get(url);
  if (!promise) {
    promise = loadGlbAsset(url).catch((err: unknown) => {
      glbCache.delete(url);
      throw err;
    });
    glbCache.set(url, promise);
  }

  const cached = await promise;
  return {
    scene: cloneSceneWithOwnMaterials(cached.scene),
    triangles: cached.triangles,
    snapPoints: [...cached.snapPoints],
    snapPointOffsets: { ...cached.snapPointOffsets },
    withinBudget: cached.withinBudget,
  };
}

export function disposeGlbInstance(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (mat) {
          if (
            'map' in mat &&
            mat.map instanceof THREE.Texture &&
            mat.map.userData?.['ownedByInstance'] === true
          ) {
            mat.map.dispose();
          }
          mat.dispose();
        }
      }
    }
  });
}

export function clearGlbAssetCache(): void {
  glbCache.clear();
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (mat) {
          if ('map' in mat && mat.map instanceof THREE.Texture) {
            mat.map.dispose();
          }
          mat.dispose();
        }
      }
    }
  });
}
