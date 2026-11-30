import { describe, expect, it } from 'vitest';
import { IPC_CHANNELS, IPC_EVENT_CHANNELS } from './channels';

describe('IPC_CHANNELS', () => {
  it('defines only the known channels', () => {
    expect(IPC_CHANNELS).toEqual({
      appGetInfo: 'app:get-info',
      githubAuthCancel: 'github:auth-cancel',
      githubAuthStart: 'github:auth-start',
      githubCancel: 'github:cancel',
      githubGetFile: 'github:get-file',
      githubGetReadme: 'github:get-readme',
      githubGetRepo: 'github:get-repo',
      githubGetState: 'github:get-state',
      githubListBranches: 'github:list-branches',
      githubListDir: 'github:list-dir',
      githubListMyRepos: 'github:list-my-repos',
      githubListRuns: 'github:list-runs',
      githubListWorkflows: 'github:list-workflows',
      githubOpenExternal: 'github:open-external',
      githubSearchRepos: 'github:search-repos',
      githubSignOut: 'github:sign-out',
      libraryOpenFiles: 'library:open-files',
      libraryOpenFolder: 'library:open-folder',
      libraryResolveTrack: 'library:resolve-track',
      menuReportState: 'menu:report-state',
      playlistLoad: 'playlist:load',
      playlistSave: 'playlist:save',
      skinsList: 'skins:list',
      skinsGetActive: 'skins:get-active',
      skinsSetActive: 'skins:set-active',
      windowMinimize: 'window:minimize',
      windowToggleMaximize: 'window:toggle-maximize',
      windowClose: 'window:close',
      windowGetState: 'window:get-state',
    });
  });

  it('keeps push channels out of the invokable set', () => {
    expect(IPC_EVENT_CHANNELS).toEqual({
      githubStateChanged: 'github:state-changed',
      menuCommand: 'menu:command',
      skinsChanged: 'skins:changed',
      windowStateChanged: 'window:state-changed',
    });
    for (const name of Object.values(IPC_EVENT_CHANNELS)) {
      expect(Object.values(IPC_CHANNELS)).not.toContain(name);
    }
  });

  it('uses domain:action names', () => {
    for (const name of Object.values(IPC_CHANNELS)) {
      expect(name).toMatch(/^[a-z]+:[a-z-]+$/);
    }
  });
});
