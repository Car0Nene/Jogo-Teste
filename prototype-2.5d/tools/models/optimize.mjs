// Otimiza GLBs da Tripo para o Família Fighter (celular primeiro):
// - só a textura de cor (sem normal/ORM: o jogo é cartoon), redimensionada e em WebP
// - malha simplificada até um orçamento de triângulos
// - centralizada no chão (base em y=0), maior dimensão normalizada para 1
// - comprimida com meshopt
// uso (a partir de tools/models, com @gltf-transform/* + meshoptimizer + sharp instalados): node optimize.mjs <entrada.glb> <saida.glb> <triangulos> <textura_px>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplify, prune, dedup, textureCompress, quantize, getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [, , input, output, triBudgetArg, texArg] = process.argv;
const triBudget = Number(triBudgetArg || 8000);
const texSize = Number(texArg || 512);

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const doc = await io.read(input);
const root = doc.getRoot();
// sem EXT_meshopt_compression na saída: o jogo não usa WebAssembly (CSP)
for (const ext of root.listExtensionsUsed()) if (ext.extensionName === 'EXT_meshopt_compression') ext.dispose();

// 1) materiais: só cor, fosco
for (const mat of root.listMaterials()) {
  mat.setNormalTexture(null);
  mat.setMetallicRoughnessTexture(null);
  mat.setOcclusionTexture(null);
  mat.setEmissiveTexture(null);
  mat.setMetallicFactor(0);
  mat.setRoughnessFactor(0.85);
}

// 2) malha: contar triângulos e simplificar até o orçamento
const countTris = () =>
  root.listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((k, p) => k + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
const before = countTris();
await doc.transform(weld());
if (before > triBudget) {
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: triBudget / before, error: 0.01, lockBorder: false }));
}
const after = countTris();

// 3) recentralizar: base no chão, centro em x/z, maior lado = 1
const scene = root.listScenes()[0];
const b = getBounds(scene);
const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
const s = 1 / Math.max(...size);
const cx = (b.min[0] + b.max[0]) / 2;
const cz = (b.min[2] + b.max[2]) / 2;
for (const node of scene.listChildren()) {
  const t = node.getTranslation();
  const sc = node.getScale();
  node.setTranslation([(t[0] - cx) * s, (t[1] - b.min[1]) * s, (t[2] - cz) * s]);
  node.setScale([sc[0] * s, sc[1] * s, sc[2] * s]);
}

await doc.transform(
  prune(),
  dedup(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texSize, texSize], quality: 82 }),
  quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 12 }),
);
await io.write(output, doc);
console.log(JSON.stringify({ input: input.split('/').pop(), before: Math.round(before), after: Math.round(after), dims: size.map((v) => +(v * s).toFixed(3)) }));
