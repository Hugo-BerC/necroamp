import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SKIN_LIMITS } from '@shared/skins/limits';

interface ContractAsset {
  id: string;
  path: string;
  format: string;
  width: number;
  height: number;
  transparency: string;
  cssWidth: number;
  cssHeight: number;
  scaling: string;
  nineSlice: unknown;
  edges: string;
  maxBytes: number;
  state: string;
  manifestField: string;
  required: boolean;
  group: string;
}

const contract = JSON.parse(
  readFileSync('docs/design/biomechanical-artwork-contract.json', 'utf8'),
) as { assets: ContractAsset[]; budget: { totalMaxBytes: number; decodedPixels: number } };
const assets = contract.assets;
const KEYS = [
  'id',
  'path',
  'format',
  'width',
  'height',
  'transparency',
  'cssWidth',
  'cssHeight',
  'scaling',
  'nineSlice',
  'edges',
  'maxBytes',
  'state',
  'manifestField',
  'required',
  'group',
];

describe('biomechanical artwork contract', () => {
  it('gives every asset the required keys', () => {
    for (const a of assets) for (const k of KEYS) expect(a, `${a.id}.${k}`).toHaveProperty(k);
  });
  it('keeps ids unique and paths under the skin assets directory', () => {
    expect(new Set(assets.map((a) => a.id)).size).toBe(assets.length);
    expect(new Set(assets.map((a) => a.path)).size).toBe(assets.length);
    for (const a of assets) {
      expect(a.path.startsWith('skins/biomechanical-nightmare/assets/')).toBe(true);
      expect(a.path).not.toContain('..');
      expect(a.path.endsWith(`.${a.format}`)).toBe(true);
    }
  });
  it('respects engine limits', () => {
    expect(assets.length).toBeLessThanOrEqual(SKIN_LIMITS.assetCount);
    let total = 0;
    let pixels = 0;
    for (const a of assets) {
      expect(a.maxBytes).toBeLessThanOrEqual(SKIN_LIMITS.rasterBytes);
      expect(a.width).toBeLessThanOrEqual(SKIN_LIMITS.rasterMaxDimension);
      expect(a.height).toBeLessThanOrEqual(SKIN_LIMITS.rasterMaxDimension);
      total += a.maxBytes;
      pixels += a.width * a.height;
    }
    expect(total).toBe(contract.budget.totalMaxBytes);
    expect(total).toBeLessThanOrEqual(SKIN_LIMITS.totalAssetBytes);
    expect(pixels).toBeLessThanOrEqual(SKIN_LIMITS.decodedPixelBudget);
  });
});
