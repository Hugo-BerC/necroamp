import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitCanvas } from './use-live-visualizer';

function fakeCanvas(clientWidth: number, clientHeight: number): HTMLCanvasElement {
  return { clientWidth, clientHeight, width: 300, height: 150 } as HTMLCanvasElement;
}

describe('fitCanvas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sizes the backing store to the element size times the device pixel ratio', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    const canvas = fakeCanvas(890, 125);
    expect(fitCanvas(canvas)).toBe(true);
    expect([canvas.width, canvas.height]).toEqual([1780, 250]);
    expect(fitCanvas(canvas)).toBe(false);
  });

  it('caps the ratio at 2 and never goes below 1', () => {
    vi.stubGlobal('devicePixelRatio', 3);
    const high = fakeCanvas(400, 100);
    fitCanvas(high);
    expect([high.width, high.height]).toEqual([800, 200]);
    vi.stubGlobal('devicePixelRatio', 0.5);
    const low = fakeCanvas(400, 100);
    fitCanvas(low);
    expect([low.width, low.height]).toEqual([400, 100]);
  });
});
