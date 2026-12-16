// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..', 'src');
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : []; });
const imports = (text: string) => [...text.matchAll(/(import|export)(\s+type)?[^'";]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)]
  .map((m) => ({ spec: m[3] ?? m[4], typeOnly: !!m[2] }));

describe('package boundary', () => {
  it('src imports only its own files and the declared dependencies', () => {
    const allowed = [/^three$/, /^maplibre-gl$/, /^@orizont3d\/astronomy$/, /^@orizont3d\/maplibre-three-models$/, /^\.\.?\/[\w-]+(\/[\w-]+)*\.js$/];
    const bad = files(SRC).flatMap((f) => imports(readFileSync(f, 'utf8')).filter((i) => !allowed.some((r) => r.test(i.spec))).map((i) => `${relative(SRC, f)}: ${i.spec}`));
    expect(bad).toEqual([]);
  });

  it('the core (outside src/three) has no Three.js and only types from maplibre-gl', () => {
    const bad: string[] = [];
    for (const f of files(SRC).filter((p) => !relative(SRC, p).startsWith('three'))) {
      for (const i of imports(readFileSync(f, 'utf8'))) {
        if (i.spec === 'three' || i.spec === '@orizont3d/maplibre-three-models' || i.spec.includes('three/')) bad.push(`${relative(SRC, f)}: ${i.spec}`);
        if (i.spec === 'maplibre-gl' && !i.typeOnly) bad.push(`${relative(SRC, f)}: maplibre-gl at run time`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('src keeps no local paths, storage, network calls or global state', () => {
    for (const f of files(SRC)) {
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/\/home\/|localStorage|fetch\(|XMLHttpRequest|globalThis\./);
    }
  });
});
