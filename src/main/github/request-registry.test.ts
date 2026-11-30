import { describe, expect, it } from 'vitest';
import { RequestRegistry } from './request-registry';

describe('RequestRegistry', () => {
  it('aborts by id and reports unknown ids', async () => {
    const registry = new RequestRegistry({ maxInFlight: 2, maxQueued: 1 });
    const result = await registry.acquire('a');
    if (!result.ok) throw new Error('expected lease');
    expect(registry.cancel('a')).toBe(true);
    expect(result.lease.signal.aborted).toBe(true);
    result.lease.release();
    expect(registry.cancel('a')).toBe(false);
    expect(registry.inFlight).toBe(0);
  });

  it('supersedes older requests of the same scope', async () => {
    const registry = new RequestRegistry({ maxInFlight: 4, maxQueued: 0 });
    const first = await registry.acquire('a', 'tree');
    const second = await registry.acquire('b', 'tree');
    if (!first.ok || !second.ok) throw new Error('expected leases');
    expect(first.lease.signal.aborted).toBe(true);
    expect(second.lease.signal.aborted).toBe(false);
  });

  it('queues up to the bound, rejects with BUSY beyond it, and hands slots over', async () => {
    const registry = new RequestRegistry({ maxInFlight: 1, maxQueued: 1 });
    const first = await registry.acquire('a');
    if (!first.ok) throw new Error('expected lease');
    const queued = registry.acquire('b');
    expect(registry.queued).toBe(1);
    expect(await registry.acquire('c')).toEqual({ ok: false, code: 'BUSY' });
    first.lease.release();
    const second = await queued;
    expect(second.ok).toBe(true);
    expect(registry.inFlight).toBe(1);
    if (second.ok) second.lease.release();
    expect(registry.inFlight).toBe(0);
  });

  it('returns CANCELLED for a request aborted while queued', async () => {
    const registry = new RequestRegistry({ maxInFlight: 1, maxQueued: 2 });
    const first = await registry.acquire('a');
    if (!first.ok) throw new Error('expected lease');
    const queued = registry.acquire('b');
    registry.cancelAll();
    first.lease.release();
    expect(await queued).toEqual({ ok: false, code: 'CANCELLED' });
    expect(registry.inFlight).toBe(0);
  });

  it('rejects duplicate ids', async () => {
    const registry = new RequestRegistry();
    await registry.acquire('a');
    expect(await registry.acquire('a')).toEqual({ ok: false, code: 'BUSY' });
  });
});
