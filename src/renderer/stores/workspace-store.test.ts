import { describe, expect, it } from 'vitest';
import { createWorkspaceStore } from './workspace-store';

describe('workspace store', () => {
  it('starts in player mode', () => {
    expect(createWorkspaceStore().getState().mode).toBe('player');
  });

  it('opens, closes and toggles', () => {
    const store = createWorkspaceStore();
    store.getState().open();
    expect(store.getState().mode).toBe('necrogit');
    store.getState().close();
    expect(store.getState().mode).toBe('player');
    store.getState().toggle();
    expect(store.getState().mode).toBe('necrogit');
    store.getState().toggle();
    expect(store.getState().mode).toBe('player');
  });

  it('keeps the mode when open is called twice', () => {
    const store = createWorkspaceStore();
    store.getState().open();
    store.getState().open();
    expect(store.getState().mode).toBe('necrogit');
  });
});
