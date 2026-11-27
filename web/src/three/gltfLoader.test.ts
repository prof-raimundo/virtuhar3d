import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loadAsyncMock = vi.hoisted(() => vi.fn());

vi.mock('three/examples/jsm/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    setMeshoptDecoder = vi.fn();
    loadAsync = loadAsyncMock;
  },
}));

vi.mock('meshoptimizer/decoder', () => ({
  MeshoptDecoder: {
    ready: Promise.resolve(),
  },
}));

import {
  TRIANGLE_BUDGET_MAX,
  clearGlbAssetCache,
  countTriangles,
  disposeGlbInstance,
  disposeObject3D,
  extractSnapPointOffsets,
  extractSnapPoints,
  loadCachedGlbInstance,
  loadGlbAsset,
} from './gltfLoader.js';

describe('Utilitários de GLB / Orçamento Gráfico (Documento 12)', () => {
  beforeEach(() => {
    clearGlbAssetCache();
    loadAsyncMock.mockReset();
  });

  it('conta triângulos corretamente e extrai pontos de encaixe ponto_* com offsets locais', () => {
    const group = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); // 12 triângulos
    const pontoSoquete = new THREE.Object3D();
    pontoSoquete.name = 'ponto_soquete';
    pontoSoquete.position.set(-0.032, 0.0056, -0.025);
    const pontoRam = new THREE.Object3D();
    pontoRam.name = 'ponto_ram1';
    pontoRam.position.set(0.068, 0.0056, -0.015);
    const ignorado = new THREE.Object3D();
    ignorado.name = 'malha_decorativa';

    group.add(box, pontoSoquete, pontoRam, ignorado);

    expect(countTriangles(group)).toBe(12);
    expect(countTriangles(group)).toBeLessThanOrEqual(TRIANGLE_BUDGET_MAX);

    const pontos = extractSnapPoints(group);
    expect(Object.keys(pontos)).toEqual(['ponto_soquete', 'ponto_ram1']);

    const offsets = extractSnapPointOffsets(group);
    expect(offsets['ponto_soquete']).toEqual([-0.032, 0.0056, -0.025]);
    expect(offsets['ponto_ram1']).toEqual([0.068, 0.0056, -0.015]);
  });

  it('carrega GLB via MeshoptDecoder e verifica orçamento de 100k triângulos', async () => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    const ponto = new THREE.Object3D();
    ponto.name = 'ponto_soquete';
    group.add(mesh, ponto);

    loadAsyncMock.mockResolvedValueOnce({ scene: group });
    const asset = await loadGlbAsset('/modelos/teste/cpu-teste.glb');
    expect(asset.triangles).toBe(12);
    expect(asset.snapPoints).toEqual(['ponto_soquete']);
    expect(asset.withinBudget).toBe(true);

    // Malha não indexada que excede 100 mil triângulos
    const heavyGeo = new THREE.BufferGeometry();
    heavyGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((TRIANGLE_BUDGET_MAX + 5) * 9), 3),
    );
    const heavyGroup = new THREE.Group();
    heavyGroup.add(new THREE.Mesh(heavyGeo));
    loadAsyncMock.mockResolvedValueOnce({ scene: heavyGroup });
    const heavyAsset = await loadGlbAsset('/modelos/teste/pesado.glb');
    expect(heavyAsset.withinBudget).toBe(false);
  });

  it('faz cache por URL, clona materiais por instância e descarta apenas recursos da instância', async () => {
    const sourceGroup = new THREE.Group();
    const sharedGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const sharedMat = new THREE.MeshStandardMaterial({ color: '#112233' });
    const multiMat = [new THREE.MeshStandardMaterial({ color: '#445566' })];
    const mesh1 = new THREE.Mesh(sharedGeo, sharedMat);
    const mesh2 = new THREE.Mesh(sharedGeo, multiMat);
    sourceGroup.add(mesh1, mesh2);

    loadAsyncMock.mockResolvedValueOnce({ scene: sourceGroup });

    const instA = await loadCachedGlbInstance('/modelos/ram/ram-ddr4-8gb.glb');
    const instB = await loadCachedGlbInstance('/modelos/ram/ram-ddr4-8gb.glb');

    expect(loadAsyncMock).toHaveBeenCalledTimes(1);
    expect(instA.scene).not.toBe(instB.scene);

    const meshA = instA.scene.children[0] as THREE.Mesh;
    const meshB = instB.scene.children[0] as THREE.Mesh;
    expect(meshA.material).not.toBe(meshB.material);

    const ownedTex = new THREE.Texture();
    ownedTex.userData = { ownedByInstance: true };
    const ownedTexDispose = vi.fn();
    ownedTex.dispose = ownedTexDispose;
    (meshA.material as THREE.MeshStandardMaterial).map = ownedTex;

    const geoDispose = vi.fn();
    sharedGeo.dispose = geoDispose;

    disposeGlbInstance(instA.scene);
    expect(ownedTexDispose).toHaveBeenCalledTimes(1);
    expect(geoDispose).not.toHaveBeenCalled();

    // Falha de carregamento remove entrada do cache para permitir nova tentativa
    loadAsyncMock.mockRejectedValueOnce(new Error('rede indisponível'));
    await expect(loadCachedGlbInstance('/modelos/erro.glb')).rejects.toThrow('rede indisponível');
    loadAsyncMock.mockResolvedValueOnce({ scene: sourceGroup });
    const recovered = await loadCachedGlbInstance('/modelos/erro.glb');
    expect(recovered.triangles).toBeGreaterThan(0);
  });

  it('descarta geometria, materiais e texturas via disposeObject3D', () => {
    const geoDispose = vi.fn();
    const matDispose = vi.fn();
    const texDispose = vi.fn();

    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.dispose = geoDispose;

    const tex = new THREE.Texture();
    tex.dispose = texDispose;

    const mat = new THREE.MeshStandardMaterial({ map: tex });
    mat.dispose = matDispose;

    const mesh = new THREE.Mesh(geo, [mat]);
    disposeObject3D(mesh);

    expect(geoDispose).toHaveBeenCalledTimes(1);
    expect(matDispose).toHaveBeenCalledTimes(1);
    expect(texDispose).toHaveBeenCalledTimes(1);
  });
});
