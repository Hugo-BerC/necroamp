import {
  IPC_CHANNELS,
  MAX_TRACKS_PER_REQUEST,
  createIpcError,
  loadDemoRequestSchema,
  loadDemoResponseSchema,
  openFilesRequestSchema,
  openFilesResponseSchema,
  type LoadDemoResponse,
  type OpenFilesResponse,
  type TrackInfo,
} from '@shared/ipc';
import type { ArtworkStore } from '../library/artwork';
import type { DemoMusic } from '../library/demo-music';
import type { MediaRegistry } from '../library/media-registry';
import type { MetadataReader } from '../library/metadata';
import { createTrackFactory } from '../library/track-info';
import type { Logger } from '../logging/logger';
import { AUDIO_EXTENSIONS } from '../protocol/media-handler';
import type { SenderEventLike } from '../security/sender-validation';
import { registerHandler, type IpcMainLike } from './register-handler';

export interface OpenDialogOptions {
  readonly title: string;
  readonly properties: readonly ('openFile' | 'multiSelections' | 'openDirectory')[];
  readonly filters?: readonly { name: string; extensions: readonly string[] }[];
}

export interface LibraryHandlerDeps {
  readonly ipcMain: IpcMainLike;
  /** Called at invoke time so tests (and E2E) can substitute the dialog. */
  readonly showOpenDialog: (
    options: OpenDialogOptions,
  ) => Promise<{ canceled: boolean; filePaths: readonly string[] }>;
  readonly fs: { stat(path: string): Promise<{ isFile(): boolean }> };
  readonly path: { basename(path: string, suffix?: string): string; extname(path: string): string };
  readonly registry: Pick<MediaRegistry, 'issue'>;
  /** Reads tags and duration in main. Optional so authorization can be tested alone. */
  readonly metadata?: MetadataReader;
  readonly artwork?: Pick<ArtworkStore, 'put'>;
  /** Bundled demo music for library:load-demo. Without it the channel answers vailable: false. */
  readonly demo?: {
    readonly music: DemoMusic;
    readonly resolve: (token: string) => string | undefined;
  };
  readonly isTrustedSender: (event: SenderEventLike) => boolean;
  readonly log: Logger;
}

/** Handler for `library:open-files`. Paths stay in main; the renderer gets tokens only. */
export function registerLibraryHandlers(deps: LibraryHandlerDeps): () => void {
  const { ipcMain, showOpenDialog, isTrustedSender, log } = deps;
  const factory = createTrackFactory({ ...deps, demoInfo: deps.demo?.music });
  const disposeLoadDemo = registerHandler({
    ipcMain,
    channel: IPC_CHANNELS.libraryLoadDemo,
    requestSchema: loadDemoRequestSchema,
    responseSchema: loadDemoResponseSchema,
    isTrustedSender,
    log,
    handler: async ([request]): Promise<LoadDemoResponse> => {
      const demo = deps.demo;
      const demoTracks = demo === undefined ? [] : await demo.music.listTracks();
      if (demo === undefined || demoTracks.length === 0) {
        return { ok: true, data: { tracks: [], available: false } };
      }
      // Dedupe by path: tokens the renderer already holds are resolved in main.
      const present = new Set<string>();
      for (const id of request.existingTrackIds) {
        const known = demo.resolve(id);
        if (known !== undefined) present.add(known);
      }
      const tracks: TrackInfo[] = [];
      for (const entry of demoTracks) {
        if (present.has(entry.path)) continue;
        const track = await factory.fromPath(entry.path);
        if (track === 'full') break;
        if (track !== null) tracks.push(track);
      }
      return { ok: true, data: { tracks, available: true } };
    },
  });
  const disposeOpenFiles = registerHandler({
    ipcMain,
    channel: IPC_CHANNELS.libraryOpenFiles,
    requestSchema: openFilesRequestSchema,
    responseSchema: openFilesResponseSchema,
    isTrustedSender,
    log,
    handler: async ([request]): Promise<OpenFilesResponse> => {
      let selection: { canceled: boolean; filePaths: readonly string[] };
      try {
        selection = await showOpenDialog({
          title: 'Open audio files',
          properties: request.multiple ? ['openFile', 'multiSelections'] : ['openFile'],
          filters: [{ name: 'Audio', extensions: [...AUDIO_EXTENSIONS] }],
        });
      } catch {
        log.error('library.dialog_failed');
        return { ok: false, error: createIpcError('INTERNAL') };
      }
      if (selection.canceled) return { ok: true, data: { tracks: [] } };
      const tracks: TrackInfo[] = [];
      for (const filePath of selection.filePaths.slice(0, MAX_TRACKS_PER_REQUEST)) {
        const track = await factory.fromPath(filePath);
        if (track === 'full') break;
        if (track !== null) tracks.push(track);
      }
      return { ok: true, data: { tracks } };
    },
  });
  return () => {
    disposeLoadDemo();
    disposeOpenFiles();
  };
}
