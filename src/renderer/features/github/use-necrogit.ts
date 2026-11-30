import { useEffect, useState } from 'react';
import { createGithubClient } from '@renderer/app/bridge/github-client';
import { createNecrogitStore, type NecrogitStore } from '@renderer/stores/necrogit-store';
import { useNecrogitStoreContext } from '@renderer/stores/necrogit-store-context';
import { createWorkspaceStore, type WorkspaceStore } from '@renderer/stores/workspace-store';
import { useWorkspaceStoreContext } from '@renderer/stores/workspace-store-context';

let fallbackNecrogit: NecrogitStore | null = null;
let fallbackWorkspace: WorkspaceStore | null = null;

/**
 * The NecroGit store of the shell. Outside the shell (isolated region tests) a store with an
 * unavailable bridge is used, so every component keeps the same hooks and markup.
 */
export function useNecrogitStore(): NecrogitStore {
  const provided = useNecrogitStoreContext();
  if (provided !== null) return provided;
  fallbackNecrogit ??= createNecrogitStore(createGithubClient({}));
  return fallbackNecrogit;
}

export function useWorkspaceStore(): WorkspaceStore {
  const provided = useWorkspaceStoreContext();
  if (provided !== null) return provided;
  fallbackWorkspace ??= createWorkspaceStore();
  return fallbackWorkspace;
}

/**
 * Epoch milliseconds, refreshed every `intervalMs` while `active`. It is re-read right after
 * `active` turns on, so a countdown does not start from a stale time.
 */
export function useNow(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const refresh = (): void => {
      setNow(Date.now());
    };
    const first = window.setTimeout(refresh, 0);
    const id = window.setInterval(refresh, intervalMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [active, intervalMs]);
  return now;
}
