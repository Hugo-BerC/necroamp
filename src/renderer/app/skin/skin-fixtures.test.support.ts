import type { ActiveSkin, SkinSummary } from '@shared/ipc';
import type { ResolvedSkin, SkinManifest } from '@shared/skins';
import { FOUNDATION_RESOLVED, FOUNDATION_SKIN } from './foundation-skin';
import type { SetActiveOutcome, SkinList, SkinPort, SkinPortResult } from './skin-port';

/** Test support only. A valid non-Foundation skin derived from Foundation with other values. */
export function makeTestSkin(
  id = 'test-skin',
  overrides: Partial<SkinManifest> = {},
): ResolvedSkin {
  const manifest: SkinManifest = {
    ...FOUNDATION_SKIN,
    id,
    name: `Skin ${id}`,
    tokens: {
      ...FOUNDATION_SKIN.tokens,
      color: { ...FOUNDATION_SKIN.tokens.color, accent: '#b6e88a', appBg: '#080d0a' },
    },
    ...overrides,
  };
  return { manifest, assetUrls: {} };
}

export function activeOf(
  skin: ResolvedSkin,
  requestedId: string | null = skin.manifest.id,
): ActiveSkin {
  return { activeId: skin.manifest.id, requestedId, skin };
}

export const FOUNDATION_ACTIVE: ActiveSkin = {
  activeId: 'foundation',
  requestedId: null,
  fallbackReason: 'none-selected',
  skin: FOUNDATION_RESOLVED,
};

export function summaryOf(skin: ResolvedSkin, status: SkinSummary['status'] = 'ok'): SkinSummary {
  const { manifest } = skin;
  return {
    id: manifest.id,
    name: manifest.name,
    version: manifest.version,
    author: manifest.author,
    description: manifest.description,
    origin: manifest.id === 'foundation' ? 'embedded' : 'builtin',
    status,
    errorCodes: status === 'ok' ? [] : ['SCHEMA'],
  };
}

export interface FakeSkinPort extends SkinPort {
  readonly emit: (active: ActiveSkin) => void;
  readonly calls: string[];
}

/** A scriptable port. Each handler may be replaced per test. */
export function fakeSkinPort(handlers: {
  readonly getActive?: () => Promise<SkinPortResult<ActiveSkin>>;
  readonly list?: () => Promise<SkinPortResult<SkinList>>;
  readonly setActive?: (id: string) => Promise<SkinPortResult<SetActiveOutcome>>;
}): FakeSkinPort {
  const listeners = new Set<(active: ActiveSkin) => void>();
  const calls: string[] = [];
  return {
    calls,
    emit: (active) => {
      for (const listener of listeners) {
        listener(active);
      }
    },
    getActive: () => {
      calls.push('getActive');
      return handlers.getActive?.() ?? Promise.resolve({ ok: true, data: FOUNDATION_ACTIVE });
    },
    list: () => {
      calls.push('list');
      return (
        handlers.list?.() ??
        Promise.resolve({
          ok: true,
          data: { skins: [summaryOf(FOUNDATION_RESOLVED)], activeId: 'foundation' },
        })
      );
    },
    setActive: (id) => {
      calls.push(`setActive:${id}`);
      return handlers.setActive?.(id) ?? Promise.resolve({ ok: false, reason: 'unavailable' });
    },
    onChanged: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
