import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  EstadoBancada,
  LedDebugEstado,
  OrientacaoEncaixe,
  PecaCatalogo,
} from '@virtuhar3d/rules';
import {
  TRIANGLE_BUDGET_MAX,
  disposeGlbInstance,
  loadCachedGlbInstance,
  type LoadedGlbAsset,
} from './gltfLoader.js';
import { createMonitorScreenTexture } from './monitorTexture.js';
import {
  BANCADA_TOP_Y,
  SNAP_POINTS_WORLD,
  computeWorldSnapPoints,
  resolveAssetUrl,
  resolvePartWorldTransform,
  type AnchorOffsetsMap,
  type Vec3Tuple,
} from './sceneLayout.js';
import { buildCableRoute, isDynamicRoutedCable } from './cableRouting.js';
import { detectSoftwareWebGL, isWebGLAvailable } from './webglSupport.js';

export { SNAP_POINTS_WORLD };

const INTERNAL_NON_SNAP_POINTS = new Set([
  'ponto_monitor',
  'ponto_gabinete',
  'ponto_hdmi_monitor',
  'ponto_saida_24pinos',
  'ponto_saida_eps',
  'ponto_saida_pcie',
  'ponto_saida_sata',
  'ponto_sata_ssd',
  'ponto_botao_power',
]);

const OUTLET_SNAP_POINTS = [
  'ponto_tomada_nbr_115',
  'ponto_tomada_nbr_230',
  'ponto_tomada_nema_115',
  'ponto_tomada_nema_230',
];

export interface BenchmarkMetrics {
  fps: number;
  triangles: number;
  calls: number;
  isSoftwareGl: boolean;
  withinTriangleBudget: boolean;
  meetsFpsTarget: boolean;
}

export interface GlbPrototypeStatus {
  loaded: boolean;
  url: string;
  triangles: number;
  snapPoints: string[];
  error?: string;
}

const SNAP_RADIUS_METERS = 0.095;

// Vetores pré-alocados fora do loop de renderização (Zero GC)
const _offsetVec = new THREE.Vector3();
const _spherical = new THREE.Spherical();
const _dragVec = new THREE.Vector3();

// Enquadramento 1:1 para bancada-esd.glb (1,20 x 0,80 x 0,70 m, tampo em Y = 0,80 m)
const INITIAL_CAMERA_POS: Vec3Tuple = [0.04, 1.56, 0.98];
const INITIAL_CAMERA_TARGET: Vec3Tuple = [0.02, 0.86, 0.02];

function SceneEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  return null;
}

interface BenchmarkProbeProps {
  isSoftwareGl: boolean;
  onMetrics: (metrics: BenchmarkMetrics) => void;
}

function BenchmarkProbe({ isSoftwareGl, onMetrics }: BenchmarkProbeProps) {
  const { gl } = useThree();
  const framesRef = useRef(0);
  const elapsedRef = useRef(0);
  const onMetricsRef = useRef(onMetrics);
  onMetricsRef.current = onMetrics;

  useFrame((_, delta) => {
    framesRef.current += 1;
    elapsedRef.current += delta;

    if (elapsedRef.current >= 0.35) {
      const fps = Math.round(framesRef.current / elapsedRef.current);
      const triangles = gl.info.render.triangles;
      const calls = gl.info.render.calls;
      onMetricsRef.current({
        fps,
        triangles,
        calls,
        isSoftwareGl,
        withinTriangleBudget: triangles <= TRIANGLE_BUDGET_MAX,
        meetsFpsTarget: fps >= 30,
      });
      framesRef.current = 0;
      elapsedRef.current = 0;
    }
  });

  return null;
}

interface CameraRigProps {
  isSoftwareGl: boolean;
  controlsRef: React.RefObject<ComponentRef<typeof OrbitControls> | null>;
}

function CameraRig({ isSoftwareGl, controlsRef }: CameraRigProps) {
  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={INITIAL_CAMERA_TARGET}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      minDistance={0.32}
      maxDistance={2.8}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI * 0.48}
    />
  );
}

interface LoadedInstanceMeta {
  url: string;
  triangles: number;
  snapPoints: string[];
}

interface GlbPartInstanceProps {
  instanceKey: string;
  pecaId: string;
  url: string;
  position: Vec3Tuple;
  rotationY?: number;
  highlighted?: boolean;
  fonteLigada: boolean;
  tensaoSeletorFonte: 115 | 230;
  fonteDanificadaSobretensao: boolean;
  postExibido: boolean;
  ledDebugAtivo: LedDebugEstado;
  statusMonitor: string;
  onLoaded: (
    instanceKey: string,
    pecaId: string,
    meta: LoadedInstanceMeta,
    offsets: Record<string, Vec3Tuple>,
  ) => void;
  onUnloaded: (instanceKey: string) => void;
  onError: (url: string, error: string) => void;
  onSelect?: () => void;
  onHover?: (hovered: boolean) => void;
}

function GlbPartInstance({
  instanceKey,
  pecaId,
  url,
  position,
  rotationY = 0,
  highlighted = false,
  fonteLigada,
  tensaoSeletorFonte,
  fonteDanificadaSobretensao,
  postExibido,
  ledDebugAtivo,
  statusMonitor,
  onLoaded,
  onUnloaded,
  onError,
  onSelect,
  onHover,
}: GlbPartInstanceProps) {
  const [asset, setAsset] = useState<LoadedGlbAsset | null>(null);
  const fanNodesRef = useRef<Array<{ node: THREE.Object3D; axis: 'x' | 'y' | 'z' }>>([]);
  const onLoadedRef = useRef(onLoaded);
  const onUnloadedRef = useRef(onUnloaded);
  const onErrorRef = useRef(onError);
  onLoadedRef.current = onLoaded;
  onUnloadedRef.current = onUnloaded;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;
    let mountedScene: THREE.Group | null = null;

    loadCachedGlbInstance(url)
      .then((loaded) => {
        if (cancelled) {
          disposeGlbInstance(loaded.scene);
          return;
        }
        mountedScene = loaded.scene;
        setAsset(loaded);
        onLoadedRef.current(
          instanceKey,
          pecaId,
          { url, triangles: loaded.triangles, snapPoints: loaded.snapPoints },
          loaded.snapPointOffsets,
        );
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        onErrorRef.current(url, err instanceof Error ? err.message : 'Falha ao carregar GLB');
      });

    return () => {
      cancelled = true;
      onUnloadedRef.current(instanceKey);
      if (mountedScene) {
        disposeGlbInstance(mountedScene);
      }
    };
  }, [instanceKey, pecaId, url]);

  // Indexa nós animáveis (AC-16) uma única vez após o carregamento da instância
  useEffect(() => {
    const fans: Array<{ node: THREE.Object3D; axis: 'x' | 'y' | 'z' }> = [];
    if (asset) {
      const fanY = asset.scene.getObjectByName('ventoinha');
      if (fanY) {
        const axis = pecaId === 'cooler-torre-170mm' || pecaId === 'fan-120mm' ? 'x' : 'y';
        fans.push({ node: fanY, axis });
      }
      const fan1 = asset.scene.getObjectByName('ventoinha_1');
      if (fan1) {
        fans.push({ node: fan1, axis: 'z' });
      }
      const fan2 = asset.scene.getObjectByName('ventoinha_2');
      if (fan2) {
        fans.push({ node: fan2, axis: 'z' });
      }
    }
    fanNodesRef.current = fans;
  }, [asset, pecaId]);

  // Realce de hover para peças removíveis/interativas
  useEffect(() => {
    if (!asset) {
      return;
    }
    asset.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        if (
          obj.name === 'tela' ||
          obj.name === 'interruptor' ||
          obj.name === 'botao_power' ||
          obj.name.startsWith('led_')
        ) {
          return;
        }
        if (highlighted) {
          obj.material.emissive.set('#0ea5e9');
          obj.material.emissiveIntensity = 0.32;
        } else {
          obj.material.emissive.set('#000000');
          obj.material.emissiveIntensity = 0;
        }
      }
    });
  }, [asset, highlighted]);

  // Atualiza dinamicamente a tela do monitor virtual (nó `tela` / D-07)
  useEffect(() => {
    if (!asset || pecaId !== 'monitor-virtual') {
      return;
    }
    const telaObj = asset.scene.getObjectByName('tela');
    if (
      !(telaObj instanceof THREE.Mesh) ||
      !(telaObj.material instanceof THREE.MeshStandardMaterial)
    ) {
      return;
    }
    const prevMap = telaObj.material.map;
    const screenTex = createMonitorScreenTexture(postExibido, statusMonitor);
    telaObj.material.map = screenTex;
    telaObj.material.emissive.set(postExibido ? '#0c4a6e' : '#020617');
    telaObj.material.emissiveIntensity = postExibido ? 0.35 : 0.08;
    telaObj.material.needsUpdate = true;

    if (prevMap && prevMap.userData?.['ownedByInstance'] === true) {
      prevMap.dispose();
    }

    return () => {
      screenTex.dispose();
    };
  }, [asset, pecaId, postExibido, statusMonitor]);

  // Atualiza chave I/O da fonte ATX (`interruptor`), chave seletora (`seletor_tensao`) e LED do botão Power (`botao_power`)
  useEffect(() => {
    if (!asset) {
      return;
    }
    if (pecaId.startsWith('fonte-')) {
      const interruptor = asset.scene.getObjectByName('interruptor');
      if (interruptor) {
        interruptor.rotation.x = fonteLigada ? 0.24 : -0.24;
        if (
          interruptor instanceof THREE.Mesh &&
          interruptor.material instanceof THREE.MeshStandardMaterial
        ) {
          interruptor.material.emissive.set(
            fonteDanificadaSobretensao ? '#ef4444' : fonteLigada ? '#16a34a' : '#7f1d1d',
          );
          interruptor.material.emissiveIntensity = fonteDanificadaSobretensao
            ? 0.9
            : fonteLigada
              ? 0.45
              : 0.2;
        }
      }
      const seletor = asset.scene.getObjectByName('seletor_tensao');
      if (seletor) {
        const baseX = (seletor.userData['baseX'] as number | undefined) ?? seletor.position.x;
        seletor.userData['baseX'] = baseX;
        seletor.position.x = baseX + (tensaoSeletorFonte === 230 ? 0.004 : -0.004);
      }
    } else if (pecaId === 'gabinete-atx') {
      const botao = asset.scene.getObjectByName('botao_power');
      if (botao instanceof THREE.Mesh && botao.material instanceof THREE.MeshStandardMaterial) {
        botao.material.emissive.set(postExibido ? '#22d3ee' : '#0f172a');
        botao.material.emissiveIntensity = postExibido ? 0.8 : 0.1;
      }
    } else if (pecaId === 'placa-mae-lga1151') {
      const ledsConfig: Array<{ nome: string; ativo: boolean; cor: string; intensidade: number }> =
        [
          { nome: 'led_cpu', ativo: ledDebugAtivo === 'cpu', cor: '#ef4444', intensidade: 1.5 },
          { nome: 'led_dram', ativo: ledDebugAtivo === 'dram', cor: '#f59e0b', intensidade: 1.5 },
          { nome: 'led_vga', ativo: ledDebugAtivo === 'vga', cor: '#f97316', intensidade: 1.5 },
          {
            nome: 'led_boot',
            ativo: ledDebugAtivo === 'boot' || ledDebugAtivo === 'ok',
            cor: ledDebugAtivo === 'ok' ? '#22c55e' : '#eab308',
            intensidade: ledDebugAtivo === 'ok' ? 0.9 : 1.5,
          },
        ];
      for (const cfg of ledsConfig) {
        const ledObj = asset.scene.getObjectByName(cfg.nome);
        if (ledObj instanceof THREE.Mesh && ledObj.material instanceof THREE.MeshStandardMaterial) {
          ledObj.material.emissive.set(cfg.ativo ? cfg.cor : '#0f172a');
          ledObj.material.emissiveIntensity = cfg.ativo ? cfg.intensidade : 0.05;
        }
      }
    }
  }, [
    asset,
    pecaId,
    fonteLigada,
    tensaoSeletorFonte,
    fonteDanificadaSobretensao,
    postExibido,
    ledDebugAtivo,
  ]);

  // Rotação contínua das ventoinhas (cooler, fonte e GPU) quando energizadas
  useFrame((_, delta) => {
    const fans = fanNodesRef.current;
    if (fans.length === 0) {
      return;
    }
    const isFonte = pecaId.startsWith('fonte-');
    const shouldSpin = isFonte ? fonteLigada : postExibido;
    if (!shouldSpin) {
      return;
    }
    const speed = isFonte ? 8.5 : 14.0;
    const step = delta * speed;
    for (const fan of fans) {
      fan.node.rotation[fan.axis] += step;
    }
  });

  if (!asset) {
    return null;
  }

  return (
    <primitive
      object={asset.scene}
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e: { stopPropagation: () => void }) => {
        if (onSelect) {
          e.stopPropagation();
          onSelect();
        }
      }}
      onPointerOver={(e: { stopPropagation: () => void }) => {
        if (onHover) {
          e.stopPropagation();
          onHover(true);
        }
      }}
      onPointerOut={() => {
        if (onHover) {
          onHover(false);
        }
      }}
    />
  );
}

interface DynamicRoutedCableProps {
  pecaId: string;
  ponto: string;
  worldPoints: Record<string, Vec3Tuple>;
  temGabinete: boolean;
  highlighted: boolean;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
}

function DynamicRoutedCable({
  pecaId,
  ponto,
  worldPoints,
  temGabinete,
  highlighted,
  onSelect,
  onHover,
}: DynamicRoutedCableProps) {
  const route = useMemo(
    () => buildCableRoute(pecaId, ponto, worldPoints, temGabinete),
    [pecaId, ponto, worldPoints, temGabinete],
  );

  const tubeGeometries = useMemo(() => {
    if (!route) {
      return [];
    }
    const geos: THREE.TubeGeometry[] = [];
    const total = Math.max(1, route.strands);
    const half = (total - 1) / 2;

    for (let i = 0; i < total; i += 1) {
      const lateralOffset = (i - half) * route.strandSpread;
      const pts = route.waypoints.map(
        (wp, idx) =>
          new THREE.Vector3(
            wp[0] + (idx === 0 || idx === route.waypoints.length - 1 ? 0 : lateralOffset * 0.5),
            wp[1],
            wp[2] + (idx === 0 || idx === route.waypoints.length - 1 ? 0 : lateralOffset),
          ),
      );
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
      geos.push(new THREE.TubeGeometry(curve, 36, route.radius, 8, false));
    }
    return geos;
  }, [route]);

  useEffect(() => {
    return () => {
      for (const geo of tubeGeometries) {
        geo.dispose();
      }
    };
  }, [tubeGeometries]);

  if (!route) {
    return null;
  }

  const emissiveHex = highlighted ? '#0ea5e9' : '#000000';
  const emissiveIntensity = highlighted ? 0.4 : 0;

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
      }}
      onPointerOut={() => onHover(false)}
    >
      {tubeGeometries.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshStandardMaterial
            color={route.color}
            roughness={0.55}
            metalness={0.12}
            emissive={emissiveHex}
            emissiveIntensity={emissiveIntensity}
          />
        </mesh>
      ))}
      <mesh
        position={route.startConnector.position}
        rotation={[0, route.startConnector.rotationY ?? 0, 0]}
      >
        <boxGeometry args={route.startConnector.size} />
        <meshStandardMaterial
          color={route.startConnector.color}
          roughness={0.45}
          metalness={0.2}
          emissive={emissiveHex}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>
      <mesh
        position={route.endConnector.position}
        rotation={[0, route.endConnector.rotationY ?? 0, 0]}
      >
        <boxGeometry args={route.endConnector.size} />
        <meshStandardMaterial
          color={route.endConnector.color}
          roughness={0.45}
          metalness={0.2}
          emissive={emissiveHex}
          emissiveIntensity={emissiveIntensity}
        />
      </mesh>
      {route.endConnector.accentColor && (
        <mesh
          position={[
            route.endConnector.position[0],
            route.endConnector.position[1] + route.endConnector.size[1] * 0.42,
            route.endConnector.position[2],
          ]}
          rotation={[0, route.endConnector.rotationY ?? 0, 0]}
        >
          <boxGeometry
            args={[route.endConnector.size[0] * 0.72, 0.005, route.endConnector.size[2] * 0.72]}
          />
          <meshStandardMaterial
            color={route.endConnector.accentColor}
            roughness={0.35}
            metalness={0.35}
          />
        </mesh>
      )}
    </group>
  );
}

interface GhostGlbPreviewProps {
  url: string | null;
  position: Vec3Tuple;
  orientacao: OrientacaoEncaixe;
  snapped: boolean;
}

function GhostGlbPreview({ url, position, orientacao, snapped }: GhostGlbPreviewProps) {
  const [ghostScene, setGhostScene] = useState<THREE.Group | null>(null);

  useEffect(() => {
    if (!url) {
      setGhostScene(null);
      return;
    }
    let cancelled = false;
    let instance: THREE.Group | null = null;

    loadCachedGlbInstance(url)
      .then((loaded) => {
        if (cancelled) {
          disposeGlbInstance(loaded.scene);
          return;
        }
        instance = loaded.scene;
        setGhostScene(loaded.scene);
      })
      .catch(() => {
        if (!cancelled) {
          setGhostScene(null);
        }
      });

    return () => {
      cancelled = true;
      if (instance) {
        disposeGlbInstance(instance);
      }
    };
  }, [url]);

  useEffect(() => {
    if (!ghostScene) {
      return;
    }
    const tint = orientacao !== 0 ? '#f59e0b' : snapped ? '#34d399' : '#38bdf8';
    ghostScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.transparent = true;
        obj.material.opacity = 0.52;
        obj.material.depthWrite = false;
        obj.material.emissive.set(tint);
        obj.material.emissiveIntensity = 0.55;
      }
    });
  }, [ghostScene, orientacao, snapped]);

  const rotationY = (orientacao * Math.PI) / 180;

  if (ghostScene) {
    return <primitive object={ghostScene} position={position} rotation={[0, rotationY, 0]} />;
  }

  return (
    <mesh position={position} rotation={[0, rotationY, 0]}>
      <boxGeometry args={[0.045, 0.012, 0.045]} />
      <meshStandardMaterial
        color={orientacao !== 0 ? '#f59e0b' : snapped ? '#34d399' : '#38bdf8'}
        transparent
        opacity={0.55}
        roughness={0.3}
      />
    </mesh>
  );
}

export interface BancadaSceneProps {
  estado: EstadoBancada;
  catalogo: Record<string, PecaCatalogo>;
  selectedPecaId: string | null;
  selectedOrientacao?: OrientacaoEncaixe;
  activeSnapPoint: string | null;
  hoveredLabel: string | null;
  statusMonitor: string;
  ledDebugAtivo?: LedDebugEstado;
  mostrarFluxoAr?: boolean;
  vistaExplodida?: boolean;
  onHoverChange: (label: string | null) => void;
  onSelectInstalled: (ponto: string, pecaId: string) => void;
  onSnapAttempt: (pecaId: string, ponto: string) => void;
  onCancelSelection: () => void;
  onMetrics: (metrics: BenchmarkMetrics) => void;
  onGlbStatus: (status: GlbPrototypeStatus) => void;
}

const EXPLODED_OFFSETS: Record<string, Vec3Tuple> = {
  ponto_cooler: [0, 0.16, 0],
  ponto_ram1: [0, 0.09, -0.02],
  ponto_ram2: [0.025, 0.11, 0.02],
  ponto_pcie1: [0, 0.14, 0.08],
  ponto_armazenamento: [0.09, 0.08, 0.05],
  ponto_fonte: [0, 0.12, 0.09],
  ponto_fan_traseiro: [-0.1, 0.05, 0],
  ponto_bateria_cmos: [0, 0.06, 0],
  ponto_usb_traseiro: [-0.07, 0.03, 0],
};

export function BancadaScene({
  estado,
  catalogo,
  selectedPecaId,
  selectedOrientacao = 0,
  activeSnapPoint,
  statusMonitor,
  ledDebugAtivo = 'off',
  mostrarFluxoAr = false,
  vistaExplodida = false,
  onHoverChange,
  onSelectInstalled,
  onSnapAttempt,
  onCancelSelection,
  onMetrics,
  onGlbStatus,
}: BancadaSceneProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const webglReady = useMemo(() => isWebGLAvailable(), []);
  const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [hoveredInstalledPonto, setHoveredInstalledPonto] = useState<string | null>(null);
  const [nearestSnapPonto, setNearestSnapPonto] = useState<string | null>(null);
  const [ghostPos, setGhostPos] = useState<Vec3Tuple | null>(null);
  const [dynamicAnchors, setDynamicAnchors] = useState<AnchorOffsetsMap>({});

  const loadedMetaMapRef = useRef<Map<string, LoadedInstanceMeta>>(new Map());
  const onGlbStatusRef = useRef(onGlbStatus);
  onGlbStatusRef.current = onGlbStatus;

  const publishGlbStatus = useCallback((errorUrl?: string, errorMsg?: string) => {
    const entries = Array.from(loadedMetaMapRef.current.values());
    if (entries.length === 0) {
      if (errorMsg) {
        onGlbStatusRef.current({
          loaded: false,
          url: errorUrl ?? '/modelos/bancada/bancada-esd.glb',
          triangles: 0,
          snapPoints: [],
          error: errorMsg,
        });
      }
      return;
    }

    let totalTriangles = 0;
    const snapSet = new Set<string>();
    for (const item of entries) {
      totalTriangles += item.triangles;
      for (const p of item.snapPoints) {
        snapSet.add(p);
      }
    }

    onGlbStatusRef.current({
      loaded: true,
      url: entries[0]?.url ?? '/modelos/bancada/bancada-esd.glb',
      triangles: totalTriangles,
      snapPoints: Array.from(snapSet),
      ...(errorMsg ? { error: errorMsg } : {}),
    });
  }, []);

  const handleInstanceLoaded = useCallback(
    (
      instanceKey: string,
      pecaId: string,
      meta: LoadedInstanceMeta,
      offsets: Record<string, Vec3Tuple>,
    ) => {
      loadedMetaMapRef.current.set(instanceKey, meta);
      if (Object.keys(offsets).length > 0) {
        setDynamicAnchors((prev) => {
          if (prev[pecaId]) {
            return prev;
          }
          return { ...prev, [pecaId]: offsets };
        });
      }
      publishGlbStatus();
    },
    [publishGlbStatus],
  );

  const handleInstanceUnloaded = useCallback(
    (instanceKey: string) => {
      loadedMetaMapRef.current.delete(instanceKey);
      publishGlbStatus();
    },
    [publishGlbStatus],
  );

  const handleInstanceError = useCallback(
    (url: string, error: string) => {
      publishGlbStatus(url, error);
    },
    [publishGlbStatus],
  );

  // Limpa ghost quando nenhuma peça está selecionada
  useEffect(() => {
    if (!selectedPecaId) {
      setGhostPos(null);
      setNearestSnapPonto(null);
    }
  }, [selectedPecaId]);

  const temGabinete = Boolean(estado.instaladas['ponto_gabinete']);
  const worldSnapPoints = useMemo(
    () => computeWorldSnapPoints(estado, dynamicAnchors),
    [estado, dynamicAnchors],
  );

  const resetCamera = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) {
      return;
    }
    controls.object.position.set(...INITIAL_CAMERA_POS);
    controls.target.set(...INITIAL_CAMERA_TARGET);
    controls.update();
  }, []);

  const orbitByKeyboard = useCallback((dAzimuth: number, dPolar: number, dZoom: number) => {
    const controls = controlsRef.current;
    if (!controls) {
      return;
    }
    const camera = controls.object;
    _offsetVec.copy(camera.position).sub(controls.target);
    _spherical.setFromVector3(_offsetVec);

    _spherical.theta += dAzimuth;
    _spherical.phi = Math.max(0.18, Math.min(Math.PI * 0.48, _spherical.phi + dPolar));
    _spherical.radius = Math.max(0.32, Math.min(2.8, _spherical.radius + dZoom));

    _offsetVec.setFromSpherical(_spherical);
    camera.position.copy(controls.target).add(_offsetVec);
    controls.update();
  }, []);

  const handleViewportKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      orbitByKeyboard(0.12, 0, 0);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      orbitByKeyboard(-0.12, 0, 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      orbitByKeyboard(0, -0.08, 0);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      orbitByKeyboard(0, 0.08, 0);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      orbitByKeyboard(0, 0, -0.12);
    } else if (e.key === '-') {
      e.preventDefault();
      orbitByKeyboard(0, 0, 0.12);
    } else if (e.key === ' ' && selectedPecaId && activeSnapPoint) {
      e.preventDefault();
      onSnapAttempt(selectedPecaId, activeSnapPoint);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCancelSelection();
    }
  };

  const handlePlanePointerMove = (point: THREE.Vector3) => {
    if (!selectedPecaId) {
      return;
    }
    const dragY = BANCADA_TOP_Y + 0.035;
    setGhostPos([point.x, dragY, point.z]);

    let closestPonto: string | null = null;
    let closestDist = SNAP_RADIUS_METERS;

    const pecaSel = catalogo[selectedPecaId];
    for (const [pontoId, coords] of Object.entries(worldSnapPoints)) {
      if (INTERNAL_NON_SNAP_POINTS.has(pontoId)) {
        continue;
      }
      if (pecaSel?.tipo === 'placa_mae' && pontoId !== 'ponto_placa_mae') {
        continue;
      }
      if (pontoId === 'ponto_placa_mae' && pecaSel?.tipo !== 'placa_mae') {
        continue;
      }
      if (pecaSel?.tipo === 'fonte' && pontoId !== 'ponto_fonte') {
        continue;
      }
      if (pecaSel?.tipo === 'gpu' && pontoId === 'ponto_pcie_energia') {
        continue;
      }
      _dragVec.set(coords[0], dragY, coords[2]);
      const dist = _dragVec.distanceTo(point.setY(dragY));
      if (dist < closestDist) {
        closestDist = dist;
        closestPonto = pontoId;
      }
    }
    setNearestSnapPonto(closestPonto);
  };

  const handlePlaneClick = () => {
    if (!selectedPecaId) {
      return;
    }
    if (nearestSnapPonto) {
      onSnapAttempt(selectedPecaId, nearestSnapPonto);
    } else {
      // Soltar fora de qualquer ponto válido retorna sem erro (US-04)
      onCancelSelection();
    }
  };

  const installedItems = useMemo(() => {
    const items: Array<{ key: string; ponto: string; pecaId: string; url: string }> = [];

    for (const [ponto, pecaId] of Object.entries(estado.instaladas)) {
      const url = resolveAssetUrl(pecaId, catalogo);
      if (url) {
        items.push({ key: `${ponto}-${pecaId}`, ponto, pecaId, url });
      }
    }

    if (estado.esdColocada) {
      const esdUrl = resolveAssetUrl('pulseira-esd', catalogo);
      if (esdUrl) {
        items.push({
          key: 'ponto_aterramento-pulseira-esd',
          ponto: 'ponto_aterramento',
          pecaId: 'pulseira-esd',
          url: esdUrl,
        });
      }
    }

    if (estado.pastaTermicaAplicada) {
      const pastaUrl = resolveAssetUrl('pasta-gota', catalogo);
      if (pastaUrl) {
        items.push({
          key: 'ponto_pasta_visual-pasta-gota',
          ponto: 'ponto_pasta_visual',
          pecaId: 'pasta-gota',
          url: pastaUrl,
        });
      }
    }

    return items;
  }, [estado.instaladas, estado.esdColocada, estado.pastaTermicaAplicada, catalogo]);

  const snapPointsVisiveis = useMemo(() => {
    const lista: Array<{ pontoId: string; coords: Vec3Tuple }> = [];
    const pecaSel = selectedPecaId ? catalogo[selectedPecaId] : undefined;
    const isAcCord = pecaSel?.tipo === 'cabo' && pecaSel.atributos.categoria === 'energia_ac';
    for (const [pontoId, coords] of Object.entries(worldSnapPoints)) {
      if (INTERNAL_NON_SNAP_POINTS.has(pontoId)) {
        continue;
      }
      if (pecaSel?.tipo === 'placa_mae') {
        if (pontoId === 'ponto_placa_mae') {
          lista.push({ pontoId, coords });
        }
        continue;
      }
      if (pontoId === 'ponto_placa_mae') {
        continue;
      }
      if (pecaSel?.tipo === 'fonte' && pontoId === 'ponto_energia_ac') {
        continue;
      }
      if (pecaSel?.tipo === 'gpu' && pontoId === 'ponto_pcie_energia') {
        continue;
      }
      if (
        !pecaSel ||
        pecaSel.pontosDeEncaixe.includes(pontoId) ||
        (isAcCord && OUTLET_SNAP_POINTS.includes(pontoId)) ||
        pontoId === activeSnapPoint ||
        pontoId === nearestSnapPonto
      ) {
        lista.push({ pontoId, coords });
      }
    }
    return lista;
  }, [selectedPecaId, catalogo, worldSnapPoints, activeSnapPoint, nearestSnapPonto]);

  const ghostUrl = selectedPecaId ? resolveAssetUrl(selectedPecaId, catalogo) : null;

  if (!webglReady || contextLost) {
    return (
      <div
        role="region"
        aria-label="Visualização alternativa da bancada 3D"
        className="flex h-full w-full flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-200"
      >
        <p className="text-base font-semibold">
          Contexto WebGL indisponível neste navegador ou reiniciando GPU.
        </p>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          Você pode continuar a montagem usando a lista de peças e os pontos de encaixe acessíveis
          por teclado.
        </p>
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="application"
      aria-label="Cena 3D da bancada de montagem. Use as setas para girar a câmera, + e - para zoom, Tab e Enter para escolher peças, Espaço para encaixar."
      onKeyDown={handleViewportKeyDown}
      className="relative h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
    >
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 2]}
        shadows={false}
        camera={{ position: INITIAL_CAMERA_POS, fov: 45, near: 0.03, far: 25 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;
          gl.domElement.addEventListener('webglcontextlost', (ev) => {
            ev.preventDefault();
            setContextLost(true);
          });
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <color attach="background" args={['#0b1120']} />
        <fog attach="fog" args={['#0b1120', 2.8, 7.5]} />

        <SceneEnvironment />
        <BenchmarkProbe isSoftwareGl={isSoftwareGl} onMetrics={onMetrics} />
        <CameraRig isSoftwareGl={isSoftwareGl} controlsRef={controlsRef} />

        {/* Iluminação de estúdio leve (sem shadowMaps dinâmicos, compatível com GT 710) */}
        <hemisphereLight args={['#dbeafe', '#1e293b', 0.9]} />
        <directionalLight position={[1.2, 2.6, 1.4]} intensity={1.75} color="#fff7ed" />
        <directionalLight position={[-1.4, 1.8, -1.1]} intensity={0.7} color="#7dd3fc" />

        {/* Plano de contato e captura de arrasto/proximidade sobre o tampo 1:1 da bancada ESD */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, BANCADA_TOP_Y + 0.006, 0]}
          onPointerMove={(e) => handlePlanePointerMove(e.point)}
          onClick={handlePlaneClick}
        >
          <planeGeometry args={[1.3, 0.8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Peças reais 1:1 em glTF 2.0 (Meshopt + WebP) geradas pelo mak3d e cabos roteados dinamicamente */}
        {installedItems.map(({ key, ponto, pecaId, url }) => {
          const pecaMeta = pecaId === 'pasta-gota' ? catalogo['pasta-termica'] : catalogo[pecaId];
          if (isDynamicRoutedCable(pecaId)) {
            return (
              <DynamicRoutedCable
                key={key}
                pecaId={pecaId}
                ponto={ponto}
                worldPoints={worldSnapPoints}
                temGabinete={temGabinete}
                highlighted={hoveredInstalledPonto === ponto}
                onSelect={() => onSelectInstalled(ponto, pecaId)}
                onHover={(hovered) => {
                  setHoveredInstalledPonto(hovered ? ponto : null);
                  onHoverChange(hovered && pecaMeta ? pecaMeta.nome : null);
                }}
              />
            );
          }

          const transform = resolvePartWorldTransform(
            ponto,
            pecaId,
            worldSnapPoints,
            dynamicAnchors,
            temGabinete,
          );
          const explodeOffset = vistaExplodida ? EXPLODED_OFFSETS[ponto] : undefined;
          const finalPosition: Vec3Tuple = explodeOffset
            ? [
                transform.position[0] + explodeOffset[0],
                transform.position[1] + explodeOffset[1],
                transform.position[2] + explodeOffset[2],
              ]
            : transform.position;
          const isInfra =
            pecaId === 'bancada-esd' ||
            pecaId === 'monitor-virtual' ||
            pecaId === 'gabinete-atx' ||
            pecaId === 'pasta-gota';
          const canClickIn3D = !isInfra || pecaId === 'monitor-virtual';

          return (
            <GlbPartInstance
              key={key}
              instanceKey={key}
              pecaId={pecaId}
              url={url}
              position={finalPosition}
              rotationY={transform.rotationY}
              highlighted={!isInfra && hoveredInstalledPonto === ponto}
              fonteLigada={estado.fonteLigada}
              tensaoSeletorFonte={estado.tensaoSeletorFonte ?? 115}
              fonteDanificadaSobretensao={Boolean(estado.fonteDanificadaSobretensao)}
              postExibido={estado.postExibido}
              ledDebugAtivo={ledDebugAtivo}
              statusMonitor={statusMonitor}
              onLoaded={handleInstanceLoaded}
              onUnloaded={handleInstanceUnloaded}
              onError={handleInstanceError}
              onSelect={
                canClickIn3D
                  ? () => {
                      onSelectInstalled(ponto, pecaId);
                    }
                  : undefined
              }
              onHover={(hovered) => {
                if (!isInfra) {
                  setHoveredInstalledPonto(hovered ? ponto : null);
                }
                onHoverChange(hovered && pecaMeta ? pecaMeta.nome : null);
              }}
            />
          );
        })}

        {/* Visualização 3D opcional de fluxo de ar (Airflow V4: admissão fria -> exaustão traseira 120mm) */}
        {mostrarFluxoAr &&
          estado.postExibido &&
          estado.instaladas['ponto_fan_traseiro'] === 'fan-120mm' &&
          worldSnapPoints['ponto_fan_traseiro'] && (
            <group>
              {/* Fluxo frio entrando pela frente (+X -> centro do gabinete) */}
              <mesh
                position={[
                  worldSnapPoints['ponto_fan_traseiro'][0] + 0.34,
                  worldSnapPoints['ponto_fan_traseiro'][1] + 0.055,
                  worldSnapPoints['ponto_fan_traseiro'][2],
                ]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <coneGeometry args={[0.016, 0.045, 8]} />
                <meshStandardMaterial
                  color="#38bdf8"
                  emissive="#0ea5e9"
                  emissiveIntensity={0.6}
                  transparent
                  opacity={0.85}
                />
              </mesh>
              <mesh
                position={[
                  worldSnapPoints['ponto_fan_traseiro'][0] + 0.22,
                  worldSnapPoints['ponto_fan_traseiro'][1] + 0.055,
                  worldSnapPoints['ponto_fan_traseiro'][2],
                ]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <coneGeometry args={[0.016, 0.045, 8]} />
                <meshStandardMaterial
                  color="#60a5fa"
                  emissive="#3b82f6"
                  emissiveIntensity={0.6}
                  transparent
                  opacity={0.85}
                />
              </mesh>
              {/* Fluxo quente saindo pela ventoinha exaustora traseira (-X) */}
              <mesh
                position={[
                  worldSnapPoints['ponto_fan_traseiro'][0] - 0.05,
                  worldSnapPoints['ponto_fan_traseiro'][1] + 0.06,
                  worldSnapPoints['ponto_fan_traseiro'][2],
                ]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <coneGeometry args={[0.018, 0.05, 8]} />
                <meshStandardMaterial
                  color="#f97316"
                  emissive="#ea580c"
                  emissiveIntensity={0.75}
                  transparent
                  opacity={0.9}
                />
              </mesh>
            </group>
          )}

        {/* Pontos de encaixe (ponto_*) extraídos dos GLBs com realce de proximidade */}
        {selectedPecaId &&
          snapPointsVisiveis.map(({ pontoId, coords }) => {
            const isHighlighted = pontoId === nearestSnapPonto || pontoId === activeSnapPoint;
            const ringColor = isHighlighted
              ? '#22d3ee'
              : pontoId.endsWith('_230')
                ? '#f87171'
                : pontoId.endsWith('_115')
                  ? '#60a5fa'
                  : '#94a3b8';
            return (
              <mesh
                key={pontoId}
                position={[coords[0], coords[1] + 0.008, coords[2]]}
                rotation={[-Math.PI / 2, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSnapAttempt(selectedPecaId, pontoId);
                }}
              >
                <ringGeometry
                  args={[isHighlighted ? 0.015 : 0.011, isHighlighted ? 0.024 : 0.018, 24]}
                />
                <meshBasicMaterial
                  color={ringColor}
                  transparent
                  opacity={isHighlighted ? 0.95 : 0.7}
                  side={THREE.DoubleSide}
                />
              </mesh>
            );
          })}

        {/* Pré-visualização translúcida do modelo GLB sendo posicionado (com rotação de orientação) */}
        {selectedPecaId && ghostPos && (
          <GhostGlbPreview
            url={ghostUrl}
            position={nearestSnapPonto ? (worldSnapPoints[nearestSnapPonto] ?? ghostPos) : ghostPos}
            orientacao={selectedOrientacao}
            snapped={Boolean(nearestSnapPonto)}
          />
        )}
      </Canvas>
      <button
        type="button"
        onClick={resetCamera}
        aria-label="Enquadrar bancada: recentralizar câmera na bancada inteira"
        className="absolute right-3 bottom-3 z-10 min-h-[36px] rounded-lg border border-slate-700 bg-slate-900/90 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        Enquadrar bancada
      </button>
    </div>
  );
}
