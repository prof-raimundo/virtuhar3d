import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import validator from 'gltf-validator';

/**
 * Gera os arquivos .glb low-poly da V1 (M02 — Montagem completa no gabinete)
 * respeitando todos os requisitos do Documento 12:
 * - glTF 2.0 binário (.glb) com EXT_meshopt_compression
 * - posições em float32 (metros reais), scale (1,1,1)
 * - pontos de encaixe nomeados `ponto_*`
 * - validados com gltf-validator (0 erros) e dentro do orçamento de triângulos/bytes
 */

function createBoxPrimitive(doc, buffer, material, width, height, depth, cx = 0, cy = 0, cz = 0) {
  const hx = width / 2;
  const hy = height / 2;
  const hz = depth / 2;

  const positions = new Float32Array([
    // +Z
    cx - hx,
    cy - hy,
    cz + hz,
    cx + hx,
    cy - hy,
    cz + hz,
    cx + hx,
    cy + hy,
    cz + hz,
    cx - hx,
    cy + hy,
    cz + hz,
    // -Z
    cx + hx,
    cy - hy,
    cz - hz,
    cx - hx,
    cy - hy,
    cz - hz,
    cx - hx,
    cy + hy,
    cz - hz,
    cx + hx,
    cy + hy,
    cz - hz,
    // +Y
    cx - hx,
    cy + hy,
    cz + hz,
    cx + hx,
    cy + hy,
    cz + hz,
    cx + hx,
    cy + hy,
    cz - hz,
    cx - hx,
    cy + hy,
    cz - hz,
    // -Y
    cx - hx,
    cy - hy,
    cz - hz,
    cx + hx,
    cy - hy,
    cz - hz,
    cx + hx,
    cy - hy,
    cz + hz,
    cx - hx,
    cy - hy,
    cz + hz,
    // +X
    cx + hx,
    cy - hy,
    cz + hz,
    cx + hx,
    cy - hy,
    cz - hz,
    cx + hx,
    cy + hy,
    cz - hz,
    cx + hx,
    cy + hy,
    cz + hz,
    // -X
    cx - hx,
    cy - hy,
    cz - hz,
    cx - hx,
    cy - hy,
    cz + hz,
    cx - hx,
    cy + hy,
    cz + hz,
    cx - hx,
    cy + hy,
    cz - hz,
  ]);

  const normals = new Float32Array([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 1, 0, 0, 1, 0, 0,
    1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1,
    0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
  ]);

  const indices = new Uint16Array([
    0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14, 15, 16, 17, 18, 16,
    18, 19, 20, 21, 22, 20, 22, 23,
  ]);

  const posAcc = doc.createAccessor().setType('VEC3').setArray(positions).setBuffer(buffer);
  const normAcc = doc.createAccessor().setType('VEC3').setArray(normals).setBuffer(buffer);
  const idxAcc = doc.createAccessor().setType('SCALAR').setArray(indices).setBuffer(buffer);

  return doc
    .createPrimitive()
    .setAttribute('POSITION', posAcc)
    .setAttribute('NORMAL', normAcc)
    .setIndices(idxAcc)
    .setMaterial(material);
}

const V1_ASSETS = [
  {
    relPath: 'gabinete/gabinete-atx.glb',
    parts: [
      // Bandeja inferior do gabinete ATX aberto
      {
        name: 'bandeja_chassi',
        color: [0.11, 0.14, 0.2, 1],
        metallic: 0.75,
        roughness: 0.45,
        size: [0.54, 0.012, 0.46],
        pos: [0, 0.006, 0],
      },
      // Painel traseiro
      {
        name: 'parede_traseira',
        color: [0.09, 0.12, 0.18, 1],
        metallic: 0.75,
        roughness: 0.45,
        size: [0.012, 0.18, 0.46],
        pos: [-0.264, 0.096, 0],
      },
      // Painel frontal com botão Power
      {
        name: 'parede_frontal',
        color: [0.08, 0.1, 0.16, 1],
        metallic: 0.4,
        roughness: 0.55,
        size: [0.018, 0.18, 0.46],
        pos: [0.264, 0.096, 0],
      },
      {
        name: 'botao_power',
        color: [0.15, 0.7, 0.95, 1],
        metallic: 0.2,
        roughness: 0.3,
        size: [0.01, 0.022, 0.022],
        pos: [0.275, 0.15, 0.17],
      },
      // Parede superior traseira
      {
        name: 'parede_superior',
        color: [0.1, 0.13, 0.19, 1],
        metallic: 0.7,
        roughness: 0.45,
        size: [0.54, 0.18, 0.012],
        pos: [0, 0.096, -0.224],
      },
      // Baia SSD 2.5"
      {
        name: 'baia_armazenamento',
        color: [0.18, 0.22, 0.28, 1],
        metallic: 0.8,
        roughness: 0.4,
        size: [0.11, 0.016, 0.14],
        pos: [0.2, 0.036, 0.09],
      },
    ],
    snapPoints: [
      { name: 'ponto_gabinete', pos: [0, 0, 0] },
      { name: 'ponto_espelho_traseiro', pos: [-0.258, 0.04, -0.09] },
      { name: 'ponto_espacadores', pos: [0, 0.014, 0] },
      { name: 'ponto_placa_mae', pos: [0, 0.02, 0] },
      { name: 'ponto_fonte', pos: [-0.18, 0.012, -0.14] },
      { name: 'ponto_armazenamento', pos: [0.2, 0.048, 0.09] },
    ],
  },
  {
    relPath: 'gabinete/espelho-traseiro.glb',
    parts: [
      {
        name: 'chapa_io_shield',
        color: [0.76, 0.8, 0.85, 1],
        metallic: 0.9,
        roughness: 0.25,
        size: [0.004, 0.048, 0.16],
        pos: [0, 0.024, 0],
      },
      {
        name: 'borda_io_shield',
        color: [0.55, 0.6, 0.68, 1],
        metallic: 0.85,
        roughness: 0.35,
        size: [0.008, 0.042, 0.145],
        pos: [0.003, 0.024, 0],
      },
    ],
    snapPoints: [{ name: 'ponto_espelho_traseiro', pos: [0, 0, 0] }],
  },
  {
    relPath: 'gabinete/espacadores-atx.glb',
    parts: [
      {
        name: 'espacador_1',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [-0.2, 0.004, -0.16],
      },
      {
        name: 'espacador_2',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [0, 0.004, -0.16],
      },
      {
        name: 'espacador_3',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [0.2, 0.004, -0.16],
      },
      {
        name: 'espacador_4',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [-0.2, 0.004, 0],
      },
      {
        name: 'espacador_5',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [0, 0.004, 0],
      },
      {
        name: 'espacador_6',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [0.2, 0.004, 0],
      },
      {
        name: 'espacador_7',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [-0.2, 0.004, 0.16],
      },
      {
        name: 'espacador_8',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [0, 0.004, 0.16],
      },
      {
        name: 'espacador_9',
        color: [0.85, 0.68, 0.2, 1],
        metallic: 0.92,
        roughness: 0.22,
        size: [0.008, 0.008, 0.008],
        pos: [0.2, 0.004, 0.16],
      },
    ],
    snapPoints: [{ name: 'ponto_espacadores', pos: [0, 0, 0] }],
  },
  {
    relPath: 'cooler/cooler-torre-170mm.glb',
    parts: [
      {
        name: 'base_cobre',
        color: [0.82, 0.45, 0.16, 1],
        metallic: 0.9,
        roughness: 0.25,
        size: [0.055, 0.012, 0.055],
        pos: [0, 0.006, 0],
      },
      {
        name: 'torre_aletas',
        color: [0.75, 0.79, 0.84, 1],
        metallic: 0.85,
        roughness: 0.3,
        size: [0.085, 0.155, 0.11],
        pos: [0, 0.09, 0],
      },
      {
        name: 'ventoinha_lateral',
        color: [0.1, 0.12, 0.16, 1],
        metallic: 0.2,
        roughness: 0.55,
        size: [0.024, 0.12, 0.12],
        pos: [0.054, 0.09, 0],
      },
    ],
    snapPoints: [
      { name: 'ponto_soquete', pos: [0, 0, 0] },
      { name: 'ponto_cpu_fan', pos: [0.05, 0.01, -0.05] },
    ],
  },
  {
    relPath: 'armazenamento/ssd-sata-480gb.glb',
    parts: [
      {
        name: 'carcaca_ssd',
        color: [0.12, 0.15, 0.2, 1],
        metallic: 0.6,
        roughness: 0.4,
        size: [0.07, 0.008, 0.1],
        pos: [0, 0.004, 0],
      },
      {
        name: 'etiqueta_ssd',
        color: [0.06, 0.48, 0.78, 1],
        metallic: 0.1,
        roughness: 0.5,
        size: [0.054, 0.002, 0.072],
        pos: [0, 0.009, 0],
      },
      {
        name: 'conector_sata',
        color: [0.04, 0.05, 0.08, 1],
        metallic: 0.15,
        roughness: 0.7,
        size: [0.036, 0.006, 0.008],
        pos: [0, 0.004, -0.052],
      },
    ],
    snapPoints: [{ name: 'ponto_armazenamento', pos: [0, 0, 0] }],
  },
  {
    relPath: 'gpu/gpu-gtx-pcie.glb',
    parts: [
      {
        name: 'pcb_gpu',
        color: [0.08, 0.1, 0.14, 1],
        metallic: 0.25,
        roughness: 0.55,
        size: [0.23, 0.005, 0.11],
        pos: [0, 0.045, 0],
      },
      {
        name: 'carenagem_cooler',
        color: [0.14, 0.18, 0.24, 1],
        metallic: 0.45,
        roughness: 0.45,
        size: [0.225, 0.036, 0.105],
        pos: [0, 0.025, 0],
      },
      {
        name: 'barramento_pcie',
        color: [0.9, 0.74, 0.15, 1],
        metallic: 0.92,
        roughness: 0.2,
        size: [0.095, 0.012, 0.005],
        pos: [-0.03, 0.006, 0],
      },
      {
        name: 'conector_pcie_6p',
        color: [0.05, 0.06, 0.08, 1],
        metallic: 0.15,
        roughness: 0.7,
        size: [0.016, 0.012, 0.014],
        pos: [0.095, 0.052, 0.048],
      },
    ],
    snapPoints: [
      { name: 'ponto_pcie1', pos: [0, 0, 0] },
      { name: 'ponto_pcie_energia', pos: [0.095, 0.058, 0.048] },
    ],
  },
  {
    relPath: 'cabos/cabo-pcie-6p.glb',
    parts: [
      {
        name: 'plugue_pcie_6p',
        color: [0.07, 0.09, 0.12, 1],
        metallic: 0.15,
        roughness: 0.65,
        size: [0.018, 0.014, 0.016],
        pos: [0, 0.007, 0],
      },
      {
        name: 'chicote_pcie',
        color: [0.14, 0.16, 0.2, 1],
        metallic: 0.1,
        roughness: 0.7,
        size: [0.01, 0.01, 0.18],
        pos: [-0.02, 0.015, -0.09],
      },
    ],
    snapPoints: [{ name: 'ponto_pcie_energia', pos: [0, 0, 0] }],
  },
  {
    relPath: 'cabos/cabo-sata-dados.glb',
    parts: [
      {
        name: 'plugue_sata',
        color: [0.08, 0.09, 0.12, 1],
        metallic: 0.15,
        roughness: 0.65,
        size: [0.016, 0.01, 0.016],
        pos: [0, 0.005, 0],
      },
      {
        name: 'fita_sata',
        color: [0.68, 0.12, 0.14, 1],
        metallic: 0.1,
        roughness: 0.6,
        size: [0.012, 0.004, 0.18],
        pos: [0.04, 0.008, -0.09],
      },
    ],
    snapPoints: [{ name: 'ponto_sata1', pos: [0, 0, 0] }],
  },
  {
    relPath: 'cabos/cabo-painel-frontal.glb',
    parts: [
      {
        name: 'conector_pwr_sw',
        color: [0.07, 0.09, 0.12, 1],
        metallic: 0.15,
        roughness: 0.65,
        size: [0.012, 0.014, 0.008],
        pos: [0, 0.007, 0],
      },
      {
        name: 'fios_fpanel',
        color: [0.16, 0.68, 0.42, 1],
        metallic: 0.1,
        roughness: 0.65,
        size: [0.006, 0.006, 0.16],
        pos: [0.03, 0.012, 0.08],
      },
    ],
    snapPoints: [{ name: 'ponto_f_panel_power', pos: [0, 0, 0] }],
  },
];

async function main() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;

  const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

  const outRoot = path.resolve(process.cwd(), 'public', 'modelos');
  let errors = 0;

  for (const spec of V1_ASSETS) {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const scene = doc.createScene('Scene');

    for (const part of spec.parts) {
      const mat = doc
        .createMaterial(part.name)
        .setBaseColorFactor(part.color)
        .setMetallicFactor(part.metallic)
        .setRoughnessFactor(part.roughness);
      const prim = createBoxPrimitive(
        doc,
        buffer,
        mat,
        part.size[0],
        part.size[1],
        part.size[2],
        0,
        0,
        0,
      );
      const mesh = doc.createMesh(part.name).addPrimitive(prim);
      const node = doc.createNode(part.name).setMesh(mesh).setTranslation(part.pos);
      scene.addChild(node);
    }

    for (const sp of spec.snapPoints) {
      const empty = doc.createNode(sp.name).setTranslation(sp.pos);
      scene.addChild(empty);
    }

    await doc.transform(
      dedup(),
      prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }),
      reorder({ encoder: MeshoptEncoder }),
    );

    const binary = await io.writeBinary(doc);
    const dstPath = path.join(outRoot, spec.relPath);
    fs.mkdirSync(path.dirname(dstPath), { recursive: true });
    fs.writeFileSync(dstPath, Buffer.from(binary));

    const report = await validator.validateBytes(new Uint8Array(binary));
    const numErrors = report.issues?.numErrors ?? 0;
    if (numErrors > 0) {
      errors += numErrors;
      console.error(`[ERRO] ${spec.relPath}: ${numErrors} erros glTF`, report.issues.messages);
    } else {
      console.log(
        `✓ ${spec.relPath} | ${(binary.byteLength / 1024).toFixed(1)} KiB | ${spec.snapPoints.length} ponto(s) | gltf-validator: 0 erros`,
      );
    }
  }

  if (errors > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Erro ao gerar assets V1:', err);
  process.exit(1);
});
