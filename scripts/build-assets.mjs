import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import validator from 'gltf-validator';

function parseArgs(argv) {
  const args = {
    inputDir: path.resolve(process.cwd(), '..', 'mak3d', 'build', 'glb_bruto', 'modelos'),
    outputDir: path.resolve(process.cwd(), 'public', 'modelos'),
    skipValidate: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    if ((argv[i] === '--in' || argv[i] === '-i') && argv[i + 1]) {
      args.inputDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if ((argv[i] === '--out' || argv[i] === '-o') && argv[i + 1]) {
      args.outputDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--skip-validate') {
      args.skipValidate = true;
    }
  }
  return args;
}

function collectGlbs(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const out = [];
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.glb')) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

function listSnapPoints(doc) {
  return doc
    .getRoot()
    .listNodes()
    .filter((n) => n.getName().startsWith('ponto_'))
    .map((n) => ({
      name: n.getName(),
      translation: n.getTranslation(),
      rotation: n.getRotation(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function main() {
  const { inputDir, outputDir, skipValidate } = parseArgs(process.argv.slice(2));
  const files = collectGlbs(inputDir);
  if (files.length === 0) {
    console.error(`Nenhum arquivo .glb encontrado em: ${inputDir}`);
    process.exit(1);
  }

  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;

  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, EXTTextureWebP])
    .registerDependencies({
      'meshopt.decoder': MeshoptDecoder,
      'meshopt.encoder': MeshoptEncoder,
    });

  let totalRaw = 0;
  let totalOut = 0;
  let validatorErrors = 0;

  console.log(`Pós-processando ${files.length} asset(s) de ${inputDir} -> ${outputDir}`);

  for (const srcPath of files) {
    const rel = path.relative(inputDir, srcPath);
    const dstPath = path.join(outputDir, rel);
    fs.mkdirSync(path.dirname(dstPath), { recursive: true });

    const rawBytes = fs.readFileSync(srcPath);
    const doc = await io.readBinary(new Uint8Array(rawBytes));
    const pontosAntes = listSnapPoints(doc);

    await doc.transform(
      dedup(),
      prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }),
      reorder({ encoder: MeshoptEncoder }),
    );
    // Aplica EXT_meshopt_compression sem KHR_mesh_quantization para preservar
    // POSITION em float32 (metros exatos, AC-11/AC-12) e scale (1,1,1) em todos os nós (AC-13).
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });

    const pontosDepois = listSnapPoints(doc);
    const nomesAntes = pontosAntes.map((p) => p.name);
    const nomesDepois = pontosDepois.map((p) => p.name);
    if (JSON.stringify(nomesAntes) !== JSON.stringify(nomesDepois)) {
      throw new Error(
        `Pontos de encaixe alterados em ${rel}: antes=${JSON.stringify(nomesAntes)}, depois=${JSON.stringify(nomesDepois)}`,
      );
    }

    const outBinary = await io.writeBinary(doc);
    fs.writeFileSync(dstPath, Buffer.from(outBinary));

    totalRaw += rawBytes.length;
    totalOut += outBinary.byteLength;

    let valStatus = 'IGNORADO';
    if (!skipValidate) {
      const report = await validator.validateBytes(new Uint8Array(outBinary));
      const numErrors = report.issues?.numErrors ?? 0;
      const numWarnings = report.issues?.numWarnings ?? 0;
      valStatus = `gltf-validator: ${numErrors} erros, ${numWarnings} avisos`;
      if (numErrors > 0) {
        validatorErrors += numErrors;
        for (const msg of report.issues.messages) {
          if (msg.severity === 0) {
            console.error(`  [ERRO glTF ${rel}] ${msg.code}: ${msg.message} (${msg.pointer})`);
          }
        }
      }
    }

    const ratio = ((1 - outBinary.byteLength / rawBytes.length) * 100).toFixed(1);
    console.log(
      `  ✓ ${rel.replace(/\\/g, '/')} | ${(rawBytes.length / 1024).toFixed(1)} KiB -> ${(outBinary.byteLength / 1024).toFixed(1)} KiB (${ratio}% redução) | ${nomesDepois.length} ponto(s) | ${valStatus}`,
    );
  }

  console.log(
    `Concluído: ${(totalRaw / 1024).toFixed(1)} KiB -> ${(totalOut / 1024).toFixed(1)} KiB em ${files.length} asset(s).`,
  );

  if (validatorErrors > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Erro no pós-processamento de assets:', err);
  process.exit(1);
});
