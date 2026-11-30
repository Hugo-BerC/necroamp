import { useStore } from 'zustand';
import { GithubView } from './github-view';
import { useNecrogitStore, useWorkspaceStore } from './use-necrogit';

export function GithubRegion() {
  const necrogit = useNecrogitStore();
  const workspace = useWorkspaceStore();
  const bridge = useStore(necrogit, (s) => s.bridge);
  const auth = useStore(necrogit, (s) => s.auth);
  const rateLimit = useStore(necrogit, (s) => s.rateLimit);
  const mode = useStore(workspace, (s) => s.mode);
  return (
    <GithubView
      bridge={bridge}
      auth={auth}
      rateLimit={rateLimit}
      open={mode === 'necrogit'}
      onToggle={() => {
        workspace.getState().toggle();
      }}
    />
  );
}
