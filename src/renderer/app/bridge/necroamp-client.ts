import type { MenuCommand } from '@shared/ipc';
import {
  activeSkinSchema,
  skinsGetActiveResponseSchema,
  skinsListResponseSchema,
  skinsSetActiveResponseSchema,
  windowActionResponseSchema,
  windowGetStateResponseSchema,
  windowStateChangedEventSchema,
} from '@shared/ipc';
import type { SkinPort, SkinPortResult } from '@renderer/app/skin/skin-port';
import type { WindowPort } from '@renderer/app/chrome/window-port';
import {
  appInfoResponseSchema,
  menuCommandSchema,
  menuReportStateResponseSchema,
  openFilesResponseSchema,
  loadDemoResponseSchema,
  openFolderResponseSchema,
  playlistLoadResponseSchema,
  playlistSaveResponseSchema,
} from '@shared/ipc';
import type { AppInfoClient, AppInfoClientResult } from '@renderer/stores/app-info-store';
import type {
  LibraryClient,
  LibraryClientResult,
  LoadDemoClientResult,
  OpenFolderClientResult,
} from '@renderer/stores/player-store';
import type {
  PlaylistLoadResult,
  PlaylistPersistenceClient,
  PlaylistSaveResult,
} from '@renderer/stores/playlist-store';

/**
 * The only module that reads `window.necroamp` (R4.9). The host is a parameter so tests
 * pass a fake. The bridge value is untrusted: it is narrowed from `unknown`, and every
 * response is parsed with the shared schema before use.
 */
export interface BridgeHost {
  readonly necroamp?: unknown;
}

type GetInfo = () => Promise<unknown>;

/**
 * Returns one named group of the bridge (for example `github`) as an untrusted record. This keeps
 * every read of `window.necroamp` in this module (R4.9). Callers parse every reply.
 */
export function readBridgeGroup(
  host: BridgeHost,
  name: string,
): Readonly<Record<string, unknown>> | undefined {
  const bridge = host.necroamp;
  if (!isRecord(bridge)) {
    return undefined;
  }
  const group = bridge[name];
  return isRecord(group) ? group : undefined;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null;
}

function readGetInfo(host: BridgeHost): GetInfo | undefined {
  const bridge = host.necroamp;
  if (!isRecord(bridge)) {
    return undefined;
  }
  const app = bridge['app'];
  if (!isRecord(app) || typeof app['getInfo'] !== 'function') {
    return undefined;
  }
  // Call through the namespace object so `this` is preserved. The result is parsed below.
  return () => Promise.resolve((app['getInfo'] as GetInfo)());
}

export function createNecroampClient(host: BridgeHost): AppInfoClient {
  return {
    getAppInfo: async (): Promise<AppInfoClientResult> => {
      const getInfo = readGetInfo(host);
      if (getInfo === undefined) {
        return { ok: false, reason: 'unavailable' };
      }
      let raw: unknown;
      try {
        raw = await getInfo();
      } catch {
        // The error object is deliberately dropped: it may carry paths or internals.
        return { ok: false, reason: 'rejected' };
      }
      const parsed = appInfoResponseSchema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, reason: 'invalid-response' };
      }
      if (!parsed.data.ok) {
        return { ok: false, reason: 'ipc-error', code: parsed.data.error.code };
      }
      return { ok: true, data: parsed.data.data };
    },
  };
}

type OpenFiles = (request: { readonly multiple: boolean }) => Promise<unknown>;

function readOpenFiles(host: BridgeHost): OpenFiles | undefined {
  const bridge = host.necroamp;
  if (!isRecord(bridge)) {
    return undefined;
  }
  const library = bridge['library'];
  if (!isRecord(library) || typeof library['openFiles'] !== 'function') {
    return undefined;
  }
  return (request) => Promise.resolve((library['openFiles'] as OpenFiles)(request));
}

/** Same trust model as `createNecroampClient`: the bridge is unknown and every reply is parsed. */
export function createLibraryClient(host: BridgeHost): LibraryClient {
  return {
    openFiles: async (request): Promise<LibraryClientResult> => {
      const openFiles = readOpenFiles(host);
      if (openFiles === undefined) {
        return { ok: false, reason: 'unavailable' };
      }
      let raw: unknown;
      try {
        raw = await openFiles({ multiple: request.multiple });
      } catch {
        return { ok: false, reason: 'rejected' };
      }
      const parsed = openFilesResponseSchema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, reason: 'invalid-response' };
      }
      if (!parsed.data.ok) {
        return { ok: false, reason: 'ipc-error' };
      }
      return { ok: true, data: parsed.data.data };
    },
    loadDemo: async (request): Promise<LoadDemoClientResult> => {
      const bridge = host.necroamp;
      const library = isRecord(bridge) ? bridge['library'] : undefined;
      if (!isRecord(library) || typeof library['loadDemo'] !== 'function') {
        return { ok: false, reason: 'unavailable' };
      }
      let raw: unknown;
      try {
        raw = await Promise.resolve(
          (library['loadDemo'] as (r: unknown) => unknown)({
            existingTrackIds: [...request.existingTrackIds],
          }),
        );
      } catch {
        return { ok: false, reason: 'rejected' };
      }
      const parsed = loadDemoResponseSchema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, reason: 'invalid-response' };
      }
      if (!parsed.data.ok) {
        return { ok: false, reason: 'ipc-error' };
      }
      return { ok: true, data: parsed.data.data };
    },
    openFolder: async (): Promise<OpenFolderClientResult> => {
      const openFolder = readLibraryFunction(host, 'openFolder');
      if (openFolder === undefined) {
        return { ok: false, reason: 'unavailable' };
      }
      let raw: unknown;
      try {
        raw = await openFolder();
      } catch {
        return { ok: false, reason: 'rejected' };
      }
      const parsed = openFolderResponseSchema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, reason: 'invalid-response' };
      }
      if (!parsed.data.ok) {
        return { ok: false, reason: 'ipc-error' };
      }
      return { ok: true, data: parsed.data.data };
    },
  };
}

function readPlaylistNamespace(host: BridgeHost): Readonly<Record<string, unknown>> | undefined {
  const bridge = host.necroamp;
  if (!isRecord(bridge)) {
    return undefined;
  }
  const playlist = bridge['playlist'];
  return isRecord(playlist) ? playlist : undefined;
}

/** Persistence adapter for the playlist. Same trust model: the bridge is unknown, replies are parsed. */
export function createPlaylistClient(host: BridgeHost): PlaylistPersistenceClient {
  return {
    load: async (): Promise<PlaylistLoadResult> => {
      const playlist = readPlaylistNamespace(host);
      if (playlist === undefined || typeof playlist['load'] !== 'function') {
        return { ok: false, reason: 'unavailable' };
      }
      let raw: unknown;
      try {
        // Call through the namespace object so 	his is preserved. The result is parsed below.
        raw = await (playlist['load'] as () => Promise<unknown>)();
      } catch {
        return { ok: false, reason: 'rejected' };
      }
      const parsed = playlistLoadResponseSchema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, reason: 'invalid-response' };
      }
      return parsed.data.ok
        ? {
            ok: true,
            items: parsed.data.data.items,
            selectedTrackId: parsed.data.data.selectedTrackId ?? null,
          }
        : { ok: false, reason: 'ipc-error' };
    },
    save: async (trackIds, selectedTrackId): Promise<PlaylistSaveResult> => {
      const playlist = readPlaylistNamespace(host);
      if (playlist === undefined || typeof playlist['save'] !== 'function') {
        return { ok: false, reason: 'unavailable' };
      }
      let raw: unknown;
      try {
        raw = await (playlist['save'] as (request: unknown) => Promise<unknown>)({
          items: trackIds.map((trackId) => ({ trackId })),
          selectedTrackId,
        });
      } catch {
        return { ok: false, reason: 'rejected' };
      }
      const parsed = playlistSaveResponseSchema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, reason: 'invalid-response' };
      }
      return parsed.data.ok ? { ok: true } : { ok: false, reason: 'ipc-error' };
    },
  };
}

function readLibraryFunction(host: BridgeHost, name: string): (() => Promise<unknown>) | undefined {
  const bridge = host.necroamp;
  if (!isRecord(bridge)) {
    return undefined;
  }
  const library = bridge['library'];
  if (!isRecord(library) || typeof library[name] !== 'function') {
    return undefined;
  }
  // Call through the namespace object so `this` is preserved. The result is parsed by the caller.
  return () => Promise.resolve((library[name] as () => unknown)());
}

/** What the app needs from the native menu bridge. Tests pass a fake. */
export interface MenuClient {
  /** Returns an unsubscribe function. Invalid payloads are dropped before the listener runs. */
  readonly onCommand: (listener: (command: MenuCommand['command']) => void) => () => void;
  /** Tells main whether the playlist has tracks. Resolves `false` on any failure. */
  readonly reportPlaylistState: (state: { readonly hasTracks: boolean }) => Promise<boolean>;
}

const NOOP = (): void => undefined;

export function createMenuClient(host: BridgeHost): MenuClient {
  const menu = (): Readonly<Record<string, unknown>> | undefined => {
    const bridge = host.necroamp;
    if (!isRecord(bridge)) {
      return undefined;
    }
    const value = bridge['menu'];
    return isRecord(value) ? value : undefined;
  };
  return {
    onCommand: (listener) => {
      const namespace = menu();
      if (namespace === undefined || typeof namespace['onCommand'] !== 'function') {
        return NOOP;
      }
      const unsubscribe = (namespace['onCommand'] as (cb: (payload: unknown) => void) => unknown)(
        (payload) => {
          const parsed = menuCommandSchema.safeParse(payload);
          if (parsed.success) {
            listener(parsed.data.command);
          }
        },
      );
      return typeof unsubscribe === 'function' ? (unsubscribe as () => void) : NOOP;
    },
    reportPlaylistState: async (state) => {
      const namespace = menu();
      if (namespace === undefined || typeof namespace['reportPlaylistState'] !== 'function') {
        return false;
      }
      try {
        const raw = await (namespace['reportPlaylistState'] as (s: unknown) => Promise<unknown>)({
          hasTracks: state.hasTracks,
        });
        const parsed = menuReportStateResponseSchema.safeParse(raw);
        return parsed.success && parsed.data.ok;
      } catch {
        return false;
      }
    },
  };
}

// ---- Skin Engine and window chrome adapters (same trust model as above).

type Namespace = Readonly<Record<string, unknown>>;

/**
 * Adapter over `window.necroamp.skins`. The bridge is untrusted `unknown`: it is narrowed here
 * and every reply is parsed with the shared schema. The error object of a rejection is dropped.
 */
export function createSkinPort(host: BridgeHost): SkinPort {
  const skins = (): Namespace | undefined => {
    const bridge = host.necroamp;
    if (!isRecord(bridge)) {
      return undefined;
    }
    const value = bridge['skins'];
    return isRecord(value) ? value : undefined;
  };
  const call = async <T>(
    name: string,
    args: readonly unknown[],
    parse: (raw: unknown) => SkinPortResult<T>,
  ): Promise<SkinPortResult<T>> => {
    const namespace = skins();
    const fn = namespace?.[name];
    if (namespace === undefined || typeof fn !== 'function') {
      return { ok: false, reason: 'unavailable' };
    }
    let raw: unknown;
    try {
      // Call through the namespace object so `this` is preserved.
      raw = await (fn as (...a: unknown[]) => Promise<unknown>).apply(namespace, [...args]);
    } catch {
      return { ok: false, reason: 'rejected' };
    }
    return parse(raw);
  };
  return {
    getActive: () =>
      call('getActive', [], (raw) => {
        const parsed = skinsGetActiveResponseSchema.safeParse(raw);
        if (!parsed.success) {
          return { ok: false, reason: 'invalid-response' };
        }
        return parsed.data.ok
          ? { ok: true, data: parsed.data.data }
          : { ok: false, reason: 'ipc-error' };
      }),
    list: () =>
      call('list', [], (raw) => {
        const parsed = skinsListResponseSchema.safeParse(raw);
        if (!parsed.success) {
          return { ok: false, reason: 'invalid-response' };
        }
        return parsed.data.ok
          ? { ok: true, data: parsed.data.data }
          : { ok: false, reason: 'ipc-error' };
      }),
    setActive: (skinId) =>
      call('setActive', [{ skinId }], (raw) => {
        const parsed = skinsSetActiveResponseSchema.safeParse(raw);
        if (!parsed.success) {
          return { ok: false, reason: 'invalid-response' };
        }
        return parsed.data.ok
          ? { ok: true, data: parsed.data.data }
          : { ok: false, reason: 'ipc-error' };
      }),
    onChanged: (listener) => {
      const namespace = skins();
      const subscribe = namespace?.['onChanged'];
      if (namespace === undefined || typeof subscribe !== 'function') {
        return NOOP;
      }
      const unsubscribe: unknown = (subscribe as (cb: (payload: unknown) => void) => unknown).call(
        namespace,
        (payload: unknown) => {
          const parsed = activeSkinSchema.safeParse(payload);
          if (parsed.success) {
            listener(parsed.data);
          }
        },
      );
      return typeof unsubscribe === 'function' ? (unsubscribe as () => void) : NOOP;
    },
  };
}

/** Adapter over `window.necroamp.window`. Same trust model as the other bridge adapters. */
export function createWindowPort(host: BridgeHost): WindowPort {
  const namespace = (): Namespace | undefined => {
    const bridge = host.necroamp;
    if (!isRecord(bridge)) {
      return undefined;
    }
    const value = bridge['window'];
    return isRecord(value) ? value : undefined;
  };
  const invoke = async (name: string): Promise<unknown> => {
    const ns = namespace();
    const fn = ns?.[name];
    if (ns === undefined || typeof fn !== 'function') {
      return undefined;
    }
    try {
      return await (fn as () => Promise<unknown>).call(ns);
    } catch {
      return undefined;
    }
  };
  return {
    run: async (action) => {
      const parsed = windowActionResponseSchema.safeParse(await invoke(action));
      return parsed.success && parsed.data.ok;
    },
    getState: async () => {
      const parsed = windowGetStateResponseSchema.safeParse(await invoke('getState'));
      return parsed.success && parsed.data.ok ? parsed.data.data : null;
    },
    onStateChanged: (listener) => {
      const ns = namespace();
      const subscribe = ns?.['onStateChanged'];
      if (ns === undefined || typeof subscribe !== 'function') {
        return NOOP;
      }
      const unsubscribe: unknown = (subscribe as (cb: (payload: unknown) => void) => unknown).call(
        ns,
        (payload: unknown) => {
          const parsed = windowStateChangedEventSchema.safeParse(payload);
          if (parsed.success) {
            listener(parsed.data);
          }
        },
      );
      return typeof unsubscribe === 'function' ? (unsubscribe as () => void) : NOOP;
    },
  };
}
