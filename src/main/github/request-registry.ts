import { GITHUB_LIMITS } from '@shared/github';

export interface RegistryLimits {
  readonly maxInFlight: number;
  readonly maxQueued: number;
}

export interface Lease {
  readonly signal: AbortSignal;
  release(): void;
}

export type AcquireResult =
  | { readonly ok: true; readonly lease: Lease }
  | { readonly ok: false; readonly code: 'BUSY' | 'CANCELLED' };

interface Tracked {
  readonly controller: AbortController;
  readonly scope: string | undefined;
}

/**
 * Tracks renderer requests by `requestId` (ADR 0013 item 4): an `AbortController` per id, scope
 * superseding, a bound on concurrent network calls and a bounded wait queue. Extra requests are
 * rejected with `BUSY` instead of queuing without limit.
 */
export class RequestRegistry {
  private readonly tracked = new Map<string, Tracked>();
  private readonly scopes = new Map<string, string>();
  private readonly waiting: (() => void)[] = [];
  private running = 0;
  private readonly limits: RegistryLimits;

  public constructor(
    limits: RegistryLimits = {
      maxInFlight: GITHUB_LIMITS.maxInFlight,
      maxQueued: GITHUB_LIMITS.maxQueued,
    },
  ) {
    this.limits = limits;
  }

  public get inFlight(): number {
    return this.running;
  }

  public get queued(): number {
    return this.waiting.length;
  }

  /** Registers a request and waits for a network slot. */
  public async acquire(requestId: string, scope?: string): Promise<AcquireResult> {
    if (this.tracked.has(requestId)) return { ok: false, code: 'BUSY' };
    if (this.running >= this.limits.maxInFlight && this.waiting.length >= this.limits.maxQueued) {
      return { ok: false, code: 'BUSY' };
    }
    if (scope !== undefined) {
      const previous = this.scopes.get(scope);
      if (previous !== undefined) this.cancel(previous);
      this.scopes.set(scope, requestId);
    }
    const controller = new AbortController();
    this.tracked.set(requestId, { controller, scope });

    if (this.running >= this.limits.maxInFlight) {
      await new Promise<void>((resolve) => {
        this.waiting.push(resolve);
      });
    } else {
      this.running += 1;
    }
    // The slot is now held, either fresh or handed over by `release`.
    if (controller.signal.aborted) {
      this.finish(requestId);
      return { ok: false, code: 'CANCELLED' };
    }
    let released = false;
    return {
      ok: true,
      lease: {
        signal: controller.signal,
        release: () => {
          if (released) return;
          released = true;
          this.finish(requestId);
        },
      },
    };
  }

  private finish(requestId: string): void {
    const entry = this.tracked.get(requestId);
    if (entry !== undefined) {
      this.tracked.delete(requestId);
      if (entry.scope !== undefined && this.scopes.get(entry.scope) === requestId) {
        this.scopes.delete(entry.scope);
      }
    }
    const next = this.waiting.shift();
    if (next !== undefined) next();
    else this.running = Math.max(0, this.running - 1);
  }

  /** Aborts one request. Returns `false` for unknown or finished ids. */
  public cancel(requestId: string): boolean {
    const entry = this.tracked.get(requestId);
    if (entry === undefined) return false;
    entry.controller.abort();
    return true;
  }

  /** Aborts everything (sign-out, window close, quit). */
  public cancelAll(): void {
    for (const entry of this.tracked.values()) entry.controller.abort();
  }
}
