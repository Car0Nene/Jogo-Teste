import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/** largura e altura de um .webp (VP8, VP8L ou VP8X) sem decodificar a imagem */
function webpSize(file) {
  const b = fs.readFileSync(file);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') {
    const v = b.readUInt32LE(21);
    return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

/**
 * O -anim-md (celular e PC até 1080p) tem de ser a mesma arte do -anim-hd reduzida, e
 * HD_ANIM_FULL_SIZE tem de ter o tamanho do -hd: senão os quadros saem recortados errado.
 * Corrige com: python3 tools/sheets/sync_md_atlases.py
 */
test('atlas md batem com os hd (quadros recortados certo no celular)', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium');
  const dir = path.resolve('public/assets/sprites');
  const cb = fs.readFileSync(path.resolve('src/engine/characterBuilder.ts'), 'utf8');
  const full = JSON.parse(cb.match(/const HD_ANIM_FULL_SIZE[^=]*= (\{.*?\});/)[1]);
  const hds = fs.readdirSync(dir).filter((f) => f.endsWith('-anim-hd.webp'));
  expect(hds.length).toBeGreaterThan(10);
  for (const f of hds) {
    const id = f.replace('-anim-hd.webp', '');
    const [W, H] = webpSize(path.join(dir, f));
    expect(full[id], `${id}: HD_ANIM_FULL_SIZE`).toEqual([W, H]);
    const [w, h] = webpSize(path.join(dir, `${id}-anim-md.webp`));
    expect(Math.abs(w / h - W / H), `${id}: proporção do md`).toBeLessThan(0.002);
    expect(Math.max(w, h), `${id}: lado maior do md`).toBeLessThanOrEqual(3072);
  }
});
