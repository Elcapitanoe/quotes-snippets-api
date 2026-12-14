import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function resolveRootPath(relativePath: string): string {
  return resolve(root.pathname, relativePath.replace(/^\//, ''));
}

describe('site HTML shell', () => {
  it('references existing local Vite assets only', () => {
    expect(existsSync(resolveRootPath('src/styles.css'))).toBe(true);
    expect(existsSync(resolveRootPath('src/main.ts'))).toBe(true);
    expect(existsSync(resolveRootPath('public/quotes.png'))).toBe(true);
    expect(html).toMatch(/<script type="module" src="\/src\/main\.ts"><\/script>/);
    expect(html).toMatch(/<html lang="en">/);
    expect(html).toMatch(/name="viewport"/);
    expect(html).toMatch(/<main\b/);
    expect(html).toMatch(/<h1\b/);
  });

  it('has unique HTML IDs and every copy control has a target', () => {
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);

    const idSet = new Set(ids);
    const targets = [...html.matchAll(/\bdata-copy-target="([^"]+)"/g)].map((match) => match[1]);
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      expect(idSet.has(target)).toBe(true);
    }
  });
});
