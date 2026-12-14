import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createQuoteDataset, serializeQuoteDataset } from '../scripts/build-quotes.ts';

function withAssets<T>(files: Record<string, string>, runTest: (directory: string) => T): T {
  const directory = mkdtempSync(join(tmpdir(), 'quotes-api-'));
  try {
    for (const [filename, contents] of Object.entries(files)) {
      writeFileSync(join(directory, filename), contents, 'utf8');
    }
    return runTest(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

describe('quote dataset generator', () => {
  it('orders files, assigns stable IDs, and removes exact duplicate quotes', () => {
    withAssets(
      {
        '0002-quotes.txt': '9|Second Author|A second quote here.\n10|Third Author|First quote here.\n',
        '0001-quotes.txt': '1|First Author|First quote here.\n2|Another Author|A quote with a | pipe and "quotes".\n',
      },
      (directory) => {
        const dataset = createQuoteDataset(directory);

        expect(dataset.sourceCount).toBe(4);
        expect(dataset.quotes).toHaveLength(3);
        expect(dataset.duplicateCount).toBe(1);
        expect(dataset.quotes.map(({ id }) => id)).toEqual(['000001', '000002', '000003']);
        expect(dataset.quotes[0]?.from).toBe('First Author');
        expect(dataset.quotes[1]?.quote).toBe('A quote with a | pipe and "quotes".');
        expect(dataset.duplicateGroups).toEqual([
          {
            quote: 'First quote here.',
            sourceIds: ['1', '10'],
          },
        ]);

        const serialized = serializeQuoteDataset(dataset);
        expect(Object.keys(serialized).sort()).toEqual(['data.log', 'quotes.json', 'quotes.min.json']);
        expect(JSON.parse(serialized['quotes.min.json'])).toEqual(dataset.quotes);
        expect(serialized['data.log']).toMatch(/Duplicates Removed: 1/);
      },
    );
  });

  it('rejects malformed and incomplete source records with a line location', () => {
    withAssets({ '0001-quotes.txt': '1|Author Only\n' }, (directory) => {
      expect(() => createQuoteDataset(directory)).toThrow(/0001-quotes\.txt:1: expected ID\|Author\|Quote/);
    });

    withAssets({ '0001-quotes.txt': '1| |A valid-looking quote with enough words.\n' }, (directory) => {
      expect(() => createQuoteDataset(directory)).toThrow(/ID, author, and quote must not be empty/);
    });
  });

  it('rejects an empty source directory', () => {
    const directory = mkdtempSync(join(tmpdir(), 'quotes-api-empty-'));
    try {
      expect(() => createQuoteDataset(directory)).toThrow(/No \.txt quote files found/);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
