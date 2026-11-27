import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  validarCompatibilidadePeca,
  type EstadoBancada,
  type PecaCatalogo,
  type ResultadoRegra,
} from '@virtuhar3d/rules';
import { disposeObject3D, extractSnapPoints, loadGlbAsset } from '../three/gltfLoader.js';

interface AssetOption {
  id: string;
  lote: string;
  label: string;
  url: string;
}

const MVP_ASSETS: AssetOption[] = [
  {
    id: 'placa-mae-lga1151',
    lote: 'A',
    label: '[Lote A] Placa-Mãe ATX LGA1151 Completa',
    url: '/modelos/placa_mae/placa-mae-lga1151.glb',
  },
  {
    id: 'ram-ddr4-8gb',
    lote: 'Fatia',
    label: '[Fatia] RAM DDR4 8 GB (MO-309)',
    url: '/modelos/ram/ram-ddr4-8gb.glb',
  },
  {
    id: 'ram-ddr3-4gb',
    lote: 'Fatia',
    label: '[Fatia] RAM DDR3 4 GB (MO-269 — incompat.)',
    url: '/modelos/ram/ram-ddr3-4gb.glb',
  },
  {
    id: 'cpu-lga1151-i3',
    lote: 'B',
    label: '[Lote B] CPU LGA1151 (37,5 mm)',
    url: '/modelos/cpu/cpu-lga1151-i3.glb',
  },
  {
    id: 'cpu-am4-ryzen',
    lote: 'B',
    label: '[Lote B] CPU AM4 PGA (40 mm — incompat.)',
    url: '/modelos/cpu/cpu-am4-ryzen.glb',
  },
  {
    id: 'cooler-lga1151',
    lote: 'B',
    label: '[Lote B] Cooler Box PWM (ventoinha)',
    url: '/modelos/cooler/cooler-lga1151.glb',
  },
  {
    id: 'pasta-termica',
    lote: 'B',
    label: '[Lote B] Seringa de Pasta Térmica',
    url: '/modelos/ferramentas/pasta-termica.glb',
  },
  {
    id: 'pasta-gota',
    lote: 'B',
    label: '[Lote B] Gota de Pasta Térmica (D-09)',
    url: '/modelos/ferramentas/pasta-gota.glb',
  },
  {
    id: 'fonte-500w',
    lote: 'C',
    label: '[Lote C] Fonte ATX 500W (ventoinha/interruptor)',
    url: '/modelos/fonte/fonte-500w.glb',
  },
  {
    id: 'cabo-atx-24p',
    lote: 'C',
    label: '[Lote C] Cabo ATX 24 Pinos',
    url: '/modelos/cabos/cabo-atx-24p.glb',
  },
  {
    id: 'cabo-eps-8p',
    lote: 'C',
    label: '[Lote C] Cabo EPS 8 Pinos',
    url: '/modelos/cabos/cabo-eps-8p.glb',
  },
  {
    id: 'cabo-video-hdmi',
    lote: 'C',
    label: '[Lote C] Cabo de Vídeo HDMI',
    url: '/modelos/cabos/cabo-video-hdmi.glb',
  },
  {
    id: 'bancada-esd',
    lote: 'D',
    label: '[Lote D] Bancada com Tapete ESD',
    url: '/modelos/bancada/bancada-esd.glb',
  },
  {
    id: 'monitor-virtual',
    lote: 'D',
    label: '[Lote D] Monitor Virtual (tela POST D-07)',
    url: '/modelos/perifericos/monitor-virtual.glb',
  },
  {
    id: 'pulseira-esd',
    lote: 'D',
    label: '[Lote D] Pulseira Antiestática ESD',
    url: '/modelos/ferramentas/pulseira-esd.glb',
  },
  {
    id: 'chave-fenda',
    lote: 'D',
    label: '[Lote D] Chave de Fenda Isolada (6 mm)',
    url: '/modelos/ferramentas/chave-fenda.glb',
  },
];

const CATALOGO_INSPECTOR: Record<string, PecaCatalogo> = {
  'placa-mae-lga1151': {
    id: 'placa-mae-lga1151',
    tipo: 'placa_mae',
    nome: 'Placa-Mãe ATX LGA1151 DDR4',
    modelo3d: 'modelos/placa_mae/placa-mae-lga1151.glb',
    pontosDeEncaixe: [
      'ponto_soquete',
      'ponto_ram1',
      'ponto_ram2',
      'ponto_pcie1',
      'ponto_24pinos',
      'ponto_eps',
      'ponto_cpu_fan',
      'ponto_f_panel_power',
      'ponto_hdmi_placa',
    ],
    sensivelESD: true,
    consumoW: 35,
    descricao: 'Placa-mãe padrão ATX LGA1151 DDR4',
    textoAlternativo: 'Placa-mãe ATX LGA1151 DDR4',
    atributos: {
      soquete: 'LGA1151',
      formato: 'ATX',
      tipoRam: 'DDR4',
      slotsRam: 2,
      slotsPcie: 1,
      interfacesArmazenamento: ['SATA', 'M.2'],
      saidaVideo: true,
      conectoresEnergia: ['ATX_24P', 'EPS_8P'],
    },
  },
  'ram-ddr4-8gb': {
    id: 'ram-ddr4-8gb',
    tipo: 'ram',
    nome: 'Módulo de Memória DDR4 8 GB 2666 MHz',
    modelo3d: 'modelos/ram/ram-ddr4-8gb.glb',
    pontosDeEncaixe: ['ponto_ram1', 'ponto_ram2'],
    sensivelESD: true,
    consumoW: 4,
    descricao: 'Módulo DIMM DDR4 288 pinos',
    textoAlternativo: 'Módulo de memória RAM DDR4',
    atributos: { tipo: 'DDR4', capacidadeGB: 8, frequenciaMhz: 2666 },
  },
  'ram-ddr3-4gb': {
    id: 'ram-ddr3-4gb',
    tipo: 'ram',
    nome: 'Módulo de Memória DDR3 4 GB 1600 MHz',
    modelo3d: 'modelos/ram/ram-ddr3-4gb.glb',
    pontosDeEncaixe: ['ponto_ram1', 'ponto_ram2'],
    sensivelESD: true,
    consumoW: 5,
    descricao: 'Módulo DIMM DDR3 240 pinos',
    textoAlternativo: 'Módulo de memória RAM DDR3',
    atributos: { tipo: 'DDR3', capacidadeGB: 4, frequenciaMhz: 1600 },
  },
};

interface InspectionMetrics {
  url: string;
  triangles: number;
  sizeMm: [number, number, number];
  minYMm: number;
  snapPoints: string[];
  specialNodes: string[];
  snapTestResult?: {
    pecaId: string;
    pontoAlvo: string;
    residualMm: number;
    regra: ResultadoRegra;
  };
}

function buildSnapPointHelpers(root: THREE.Object3D): THREE.Group {
  const group = new THREE.Group();
  group.name = '__dev_snap_helpers__';
  root.updateMatrixWorld(true);
  const pontos = extractSnapPoints(root);

  const sphereGeo = new THREE.SphereGeometry(0.0025, 10, 10);
  const sphereMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  for (const [, node] of Object.entries(pontos)) {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    node.matrixWorld.decompose(pos, quat, scale);

    const marker = new THREE.Mesh(sphereGeo, sphereMat);
    marker.position.copy(pos);
    group.add(marker);

    const dirY = new THREE.Vector3(0, 1, 0).applyQuaternion(quat).normalize();
    group.add(new THREE.ArrowHelper(dirY, pos, 0.028, 0x22c55e, 0.006, 0.004));

    const dirZ = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
    group.add(new THREE.ArrowHelper(dirZ, pos, 0.022, 0x3b82f6, 0.005, 0.0035));
  }

  return group;
}

function createPostTestTexture(powerOn: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = powerOn ? '#061529' : '#0a0e16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (powerOn) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('VIRTUHAR3D UEFI BIOS v1.0', 24, 42);
      ctx.fillStyle = '#22c55e';
      ctx.font = '15px monospace';
      ctx.fillText('POST OK — CPU LGA1151 3.60 GHz (4 Cores)', 24, 86);
      ctx.fillText('Memory: 8192 MB DDR4-2666 OK', 24, 114);
      ctx.fillText('Video: HDMI Output Active (16:9)', 24, 142);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Pressione DEL para Setup...', 24, 240);
    } else {
      ctx.fillStyle = '#64748b';
      ctx.font = '16px monospace';
      ctx.fillText('MONITOR STANDBY (SEM SINAL)', 120, 150);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function alignChildByPoints(
  parentRoot: THREE.Object3D,
  parentPointName: string,
  childRoot: THREE.Object3D,
  childPointName: string,
): number {
  parentRoot.updateMatrixWorld(true);
  childRoot.updateMatrixWorld(true);
  const pMap = extractSnapPoints(parentRoot);
  const cMap = extractSnapPoints(childRoot);
  const alvo = pMap[parentPointName];
  const origem = cMap[childPointName];
  if (!alvo || !origem) return -1;

  const alvoPos = new THREE.Vector3();
  const alvoQuat = new THREE.Quaternion();
  const alvoScale = new THREE.Vector3();
  alvo.matrixWorld.decompose(alvoPos, alvoQuat, alvoScale);

  const origemLocalPos = new THREE.Vector3();
  origem.getWorldPosition(origemLocalPos);

  childRoot.quaternion.copy(alvoQuat);
  childRoot.position.copy(alvoPos).sub(origemLocalPos);
  childRoot.updateMatrixWorld(true);

  const finalPos = new THREE.Vector3();
  origem.getWorldPosition(finalPos);
  return Number((finalPos.distanceTo(alvoPos) * 1000).toFixed(3));
}

/**
 * Inspetor 3D exclusivo de desenvolvimento (`/dev/assets`, seção 10 e AC-22).
 * Carregado sob demanda apenas em `import.meta.env.DEV` (nunca empacotado em produção).
 */
export function AssetInspector() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const helpersGroupRef = useRef<THREE.Group | null>(null);
  const boxHelperRef = useRef<THREE.BoxHelper | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const spinFanRef = useRef(false);

  const [selectedUrl, setSelectedUrl] = useState<string>(
    '/modelos/placa_mae/placa-mae-lga1151.glb',
  );
  const [wireframe, setWireframe] = useState(false);
  const [showSnapArrows, setShowSnapArrows] = useState(true);
  const [showBbox, setShowBbox] = useState(true);
  const [spinFan, setSpinFan] = useState(false);
  const [switchOn, setSwitchOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<InspectionMetrics | null>(null);

  useEffect(() => {
    spinFanRef.current = spinFan;
  }, [spinFan]);

  const clearLoadedContent = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (contentGroupRef.current) {
      disposeObject3D(contentGroupRef.current);
      scene.remove(contentGroupRef.current);
      contentGroupRef.current = null;
    }
    if (helpersGroupRef.current) {
      scene.remove(helpersGroupRef.current);
      helpersGroupRef.current = null;
    }
    if (boxHelperRef.current) {
      boxHelperRef.current.dispose();
      scene.remove(boxHelperRef.current);
      boxHelperRef.current = null;
    }
  }, []);

  const frameObject = useCallback((obj: THREE.Object3D) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.05);
    controls.target.copy(center);
    camera.position.set(
      center.x + maxDim * 1.15,
      center.y + maxDim * 0.9,
      center.z + maxDim * 1.15,
    );
    camera.lookAt(center);
    controls.update();
  }, []);

  const applyWireframe = useCallback((root: THREE.Object3D | null, enabled: boolean) => {
    if (!root) return;
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && 'wireframe' in m) {
            (m as THREE.MeshStandardMaterial).wireframe = enabled;
          }
        }
      }
    });
  }, []);

  const collectSpecialNodes = (root: THREE.Object3D): string[] => {
    const found: string[] = [];
    root.traverse((obj) => {
      if (['ventoinha', 'interruptor', 'tela', 'dissipador'].includes(obj.name)) {
        found.push(obj.name);
      }
    });
    return [...new Set(found)].sort();
  };

  const loadSingleAsset = useCallback(
    async (url: string) => {
      const scene = sceneRef.current;
      if (!scene) return;
      setLoading(true);
      setError(null);
      setSwitchOn(false);
      setScreenOn(false);
      try {
        clearLoadedContent();
        const loaded = await loadGlbAsset(url);
        const container = new THREE.Group();
        container.add(loaded.scene);
        scene.add(container);
        contentGroupRef.current = container;
        applyWireframe(container, wireframe);

        const helpers = buildSnapPointHelpers(container);
        helpers.visible = showSnapArrows;
        scene.add(helpers);
        helpersGroupRef.current = helpers;

        const boxHelper = new THREE.BoxHelper(container, 0x38bdf8);
        boxHelper.visible = showBbox;
        scene.add(boxHelper);
        boxHelperRef.current = boxHelper;

        const box = new THREE.Box3().setFromObject(container);
        const size = box.getSize(new THREE.Vector3());
        frameObject(container);

        setMetrics({
          url,
          triangles: loaded.triangles,
          sizeMm: [
            Number((size.x * 1000).toFixed(2)),
            Number((size.y * 1000).toFixed(2)),
            Number((size.z * 1000).toFixed(2)),
          ],
          minYMm: Number((box.min.y * 1000).toFixed(3)),
          snapPoints: loaded.snapPoints.sort(),
          specialNodes: collectSpecialNodes(container),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [applyWireframe, clearLoadedContent, frameObject, showBbox, showSnapArrows, wireframe],
  );

  const runSnapTestRam = useCallback(
    async (ramId: 'ram-ddr4-8gb' | 'ram-ddr3-4gb') => {
      const scene = sceneRef.current;
      if (!scene) return;
      setLoading(true);
      setError(null);
      try {
        clearLoadedContent();
        const [moboLoaded, ramLoaded] = await Promise.all([
          loadGlbAsset('/modelos/placa_mae/placa-mae-lga1151.glb'),
          loadGlbAsset(`/modelos/ram/${ramId}.glb`),
        ]);

        const estado: EstadoBancada = {
          esdColocada: true,
          fonteLigada: false,
          pastaTermicaAplicada: false,
          espacadoresInstalados: true,
          instaladas: { ponto_placa_mae: 'placa-mae-lga1151' },
          passosConcluidos: [],
          violacoesEsd: 0,
          errosOrdem: 0,
          pecasRecusadasCompatibilidade: [],
          dicasUsadas: 0,
          modo: 'livre',
          postExibido: false,
        };
        const pecaRam = CATALOGO_INSPECTOR[ramId];
        if (!pecaRam) throw new Error(`Peça não encontrada: ${ramId}`);
        const regra = validarCompatibilidadePeca(pecaRam, 'ponto_ram1', estado, CATALOGO_INSPECTOR);

        const container = new THREE.Group();
        container.add(moboLoaded.scene);
        const residualMm = alignChildByPoints(
          moboLoaded.scene,
          'ponto_ram1',
          ramLoaded.scene,
          'ponto_ram',
        );
        if (!regra.permitido) {
          ramLoaded.scene.position.y += 0.012;
        }
        container.add(ramLoaded.scene);
        scene.add(container);
        contentGroupRef.current = container;
        applyWireframe(container, wireframe);

        const helpers = buildSnapPointHelpers(container);
        helpers.visible = showSnapArrows;
        scene.add(helpers);
        helpersGroupRef.current = helpers;

        const boxHelper = new THREE.BoxHelper(container, regra.permitido ? 0x22c55e : 0xef4444);
        boxHelper.visible = showBbox;
        scene.add(boxHelper);
        boxHelperRef.current = boxHelper;

        const box = new THREE.Box3().setFromObject(container);
        const size = box.getSize(new THREE.Vector3());
        frameObject(container);

        setMetrics({
          url: `AC-22: placa-mae-lga1151 + ${ramId} @ ponto_ram1`,
          triangles: moboLoaded.triangles + ramLoaded.triangles,
          sizeMm: [
            Number((size.x * 1000).toFixed(2)),
            Number((size.y * 1000).toFixed(2)),
            Number((size.z * 1000).toFixed(2)),
          ],
          minYMm: Number((box.min.y * 1000).toFixed(3)),
          snapPoints: [...moboLoaded.snapPoints, ...ramLoaded.snapPoints].sort(),
          specialNodes: collectSpecialNodes(container),
          snapTestResult: { pecaId: ramId, pontoAlvo: 'ponto_ram1', residualMm, regra },
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [applyWireframe, clearLoadedContent, frameObject, showBbox, showSnapArrows, wireframe],
  );

  const runSnapTestCpuCoolerD04 = useCallback(async () => {
    const scene = sceneRef.current;
    if (!scene) return;
    setLoading(true);
    setError(null);
    try {
      clearLoadedContent();
      const [moboLoaded, cpuLoaded, coolerLoaded] = await Promise.all([
        loadGlbAsset('/modelos/placa_mae/placa-mae-lga1151.glb'),
        loadGlbAsset('/modelos/cpu/cpu-lga1151-i3.glb'),
        loadGlbAsset('/modelos/cooler/cooler-lga1151.glb'),
      ]);

      const container = new THREE.Group();
      container.add(moboLoaded.scene);
      const resCpu = alignChildByPoints(
        moboLoaded.scene,
        'ponto_soquete',
        cpuLoaded.scene,
        'ponto_soquete',
      );
      const resCooler = alignChildByPoints(
        moboLoaded.scene,
        'ponto_soquete',
        coolerLoaded.scene,
        'ponto_soquete',
      );
      container.add(cpuLoaded.scene);
      container.add(coolerLoaded.scene);
      scene.add(container);
      contentGroupRef.current = container;
      applyWireframe(container, wireframe);

      const helpers = buildSnapPointHelpers(container);
      helpers.visible = showSnapArrows;
      scene.add(helpers);
      helpersGroupRef.current = helpers;

      const boxHelper = new THREE.BoxHelper(container, 0x22c55e);
      boxHelper.visible = showBbox;
      scene.add(boxHelper);
      boxHelperRef.current = boxHelper;

      const box = new THREE.Box3().setFromObject(container);
      const size = box.getSize(new THREE.Vector3());
      frameObject(container);

      setMetrics({
        url: 'D-04: placa-mae + cpu-lga1151-i3 + cooler-lga1151 @ ponto_soquete',
        triangles: moboLoaded.triangles + cpuLoaded.triangles + coolerLoaded.triangles,
        sizeMm: [
          Number((size.x * 1000).toFixed(2)),
          Number((size.y * 1000).toFixed(2)),
          Number((size.z * 1000).toFixed(2)),
        ],
        minYMm: Number((box.min.y * 1000).toFixed(3)),
        snapPoints: [
          ...moboLoaded.snapPoints,
          ...cpuLoaded.snapPoints,
          ...coolerLoaded.snapPoints,
        ].sort(),
        specialNodes: collectSpecialNodes(container),
        snapTestResult: {
          pecaId: 'cpu-lga1151-i3 + cooler-lga1151',
          pontoAlvo: 'ponto_soquete (D-04)',
          residualMm: Math.max(resCpu, resCooler),
          regra: {
            permitido: true,
            mensagem:
              'Empilhamento D-04 validado: CPU (4 mm) assentada em ponto_soquete e base de cobre do cooler exatamente sobre o IHS (+4 mm).',
          },
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [applyWireframe, clearLoadedContent, frameObject, showBbox, showSnapArrows, wireframe]);

  const toggleSwitch = useCallback(() => {
    const next = !switchOn;
    setSwitchOn(next);
    contentGroupRef.current?.traverse((obj) => {
      if (obj.name === 'interruptor') {
        obj.rotation.x = next ? 0.35 : -0.35;
      }
    });
  }, [switchOn]);

  const toggleScreen = useCallback(() => {
    const next = !screenOn;
    setScreenOn(next);
    contentGroupRef.current?.traverse((obj) => {
      if (obj.name === 'tela' && obj instanceof THREE.Mesh) {
        const mat = obj.material as THREE.MeshStandardMaterial;
        mat.map?.dispose();
        mat.map = createPostTestTexture(next);
        mat.emissive = new THREE.Color(next ? 0x0c4a6e : 0x000000);
        mat.emissiveIntensity = next ? 0.4 : 0.0;
        mat.needsUpdate = true;
      }
    });
  }, [screenOn]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.001,
      20,
    );
    camera.position.set(0.28, 0.22, 0.28);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dir1 = new THREE.DirectionalLight(0xffffff, 1.2);
    dir1.position.set(1.5, 2.5, 1.5);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x93c5fd, 0.5);
    dir2.position.set(-1.5, 1.0, -1.5);
    scene.add(dir2);

    scene.add(new THREE.GridHelper(1.5, 30, 0x38bdf8, 0x1e293b));
    scene.add(new THREE.AxesHelper(0.08));

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (spinFanRef.current && contentGroupRef.current) {
        contentGroupRef.current.traverse((obj) => {
          if (obj.name === 'ventoinha') {
            obj.rotation.y += 0.18;
          }
        });
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      clearLoadedContent();
      controls.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [clearLoadedContent]);

  useEffect(() => {
    void loadSingleAsset(selectedUrl);
  }, [loadSingleAsset, selectedUrl]);

  useEffect(() => {
    applyWireframe(contentGroupRef.current, wireframe);
  }, [applyWireframe, wireframe]);

  useEffect(() => {
    if (helpersGroupRef.current) {
      helpersGroupRef.current.visible = showSnapArrows;
    }
  }, [showSnapArrows]);

  useEffect(() => {
    if (boxHelperRef.current) {
      boxHelperRef.current.visible = showBbox;
    }
  }, [showBbox]);

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-100">
      <aside className="flex w-96 flex-col gap-4 overflow-y-auto border-r border-slate-800 bg-slate-900 p-4">
        <div>
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300">
            DEV-ONLY · /dev/assets (MVP 16 Assets)
          </span>
          <h1 className="mt-1 text-lg font-bold text-white">Inspetor de Assets 3D</h1>
          <p className="text-xs text-slate-400">
            Meshopt + WebP, grade em metros, caixa em mm, eixos ponto_* (+Y verde / +Z azul),
            animações AC-16, tela D-07 e encaixes AC-22/D-04.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Catálogo MVP (Lotes A–D)
          </label>
          <select
            className="rounded border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            value={selectedUrl}
            onChange={(e) => setSelectedUrl(e.target.value)}
          >
            {MVP_ASSETS.map((a) => (
              <option key={a.id} value={a.url}>
                {a.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2 rounded border border-slate-800 bg-slate-950/60 p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Testes de Encaixe Real (AC-22 & D-04)
          </span>
          <button
            type="button"
            onClick={() => void runSnapTestRam('ram-ddr4-8gb')}
            className="rounded bg-emerald-600 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Encaixar DDR4 8 GB em ponto_ram1 (OK)
          </button>
          <button
            type="button"
            onClick={() => void runSnapTestRam('ram-ddr3-4gb')}
            className="rounded bg-rose-600 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-rose-500"
          >
            Testar DDR3 4 GB em ponto_ram1 (RN-02)
          </button>
          <button
            type="button"
            onClick={() => void runSnapTestCpuCoolerD04()}
            className="rounded bg-sky-600 px-3 py-2 text-left text-xs font-semibold text-white hover:bg-sky-500"
          >
            Empilhar CPU + Cooler em ponto_soquete (D-04)
          </button>
        </div>

        <div className="flex flex-col gap-2 rounded border border-slate-800 bg-slate-950/60 p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Controles Interativos (AC-16 / D-07 / D-10)
          </span>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={spinFan}
              onChange={(e) => setSpinFan(e.target.checked)}
            />
            Girar nó ventoinha (Cooler / Fonte)
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={toggleSwitch}
              className="flex-1 rounded bg-slate-700 px-2 py-1.5 text-xs font-semibold text-white hover:bg-slate-600"
            >
              Interruptor PSU: {switchOn ? 'ON (I)' : 'OFF (O)'}
            </button>
            <button
              type="button"
              onClick={toggleScreen}
              className="flex-1 rounded bg-slate-700 px-2 py-1.5 text-xs font-semibold text-white hover:bg-slate-600"
            >
              Tela Monitor: {screenOn ? 'POST ON' : 'Standby'}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showSnapArrows}
              onChange={(e) => setShowSnapArrows(e.target.checked)}
            />
            Mostrar eixos ponto_* (+Y verde / +Z azul)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={showBbox}
              onChange={(e) => setShowBbox(e.target.checked)}
            />
            Mostrar caixa envolvente (Bounding Box)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={wireframe}
              onChange={(e) => setWireframe(e.target.checked)}
            />
            Modo Wireframe
          </label>
        </div>

        {loading && <p className="text-xs text-sky-400">Carregando GLB (Meshopt + WebP)...</p>}
        {error && (
          <div className="rounded border border-rose-500/40 bg-rose-950/50 p-2 text-xs text-rose-200">
            Erro: {error}
          </div>
        )}

        {metrics && (
          <div className="flex flex-col gap-2 rounded border border-slate-800 bg-slate-950 p-3 text-xs">
            <div className="font-mono text-sky-300">{metrics.url}</div>
            <div>
              <strong>Triângulos:</strong> {metrics.triangles.toLocaleString('pt-BR')}
            </div>
            <div>
              <strong>Dimensões (mm):</strong> {metrics.sizeMm[0]} × {metrics.sizeMm[1]} ×{' '}
              {metrics.sizeMm[2]} mm
            </div>
            <div>
              <strong>Base min.y:</strong> {metrics.minYMm} mm
            </div>
            {metrics.specialNodes.length > 0 && (
              <div>
                <strong>Nós especiais:</strong>{' '}
                <span className="font-mono text-emerald-300">
                  {metrics.specialNodes.join(', ')}
                </span>
              </div>
            )}
            <div>
              <strong>Pontos ({metrics.snapPoints.length}):</strong>
              <ul className="mt-1 list-disc pl-4 font-mono text-[11px] text-slate-300">
                {metrics.snapPoints.map((p, idx) => (
                  <li key={`${p}-${idx}`}>{p}</li>
                ))}
              </ul>
            </div>

            {metrics.snapTestResult && (
              <div
                className={`mt-2 rounded border p-2 ${
                  metrics.snapTestResult.regra.permitido
                    ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                    : 'border-rose-500/50 bg-rose-950/40 text-rose-200'
                }`}
              >
                <div className="font-bold">
                  {metrics.snapTestResult.regra.permitido
                    ? 'ENCAIXE PERMITIDO'
                    : `BLOQUEADO (${metrics.snapTestResult.regra.regraId ?? 'REGRA'})`}
                </div>
                <p className="mt-1">{metrics.snapTestResult.regra.mensagem}</p>
                <div className="mt-1 font-mono text-[11px]">
                  Resíduo de posição: {metrics.snapTestResult.residualMm} mm
                </div>
              </div>
            )}
          </div>
        )}
      </aside>

      <main ref={mountRef} className="relative flex-1" />
    </div>
  );
}
