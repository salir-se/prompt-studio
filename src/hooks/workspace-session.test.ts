// @module-tag dom
import 'fake-indexeddb/auto';
import { readSession, writeSession } from '@prompt-studio/prompt-graph-ui';
import { expect, it } from 'vitest';
import { workspaceSessionKey } from './workspace-session';

it('keeps a navigation entry stable across reloads while isolating projects and branches', () => {
  const project = { projectId: 'studio', branch: 'main' };
  const key = workspaceSessionKey(project);
  expect(key).toBeDefined();
  expect(workspaceSessionKey(project)).toBe(key);
  expect(workspaceSessionKey({ ...project, branch: 'review' })).not.toBe(key);
  expect(workspaceSessionKey({ ...project, projectId: 'other' })).not.toBe(key);
  window.history.replaceState(null, '');
  expect(workspaceSessionKey(project)).not.toBe(key);
});

it('preserves structured graph data, orders updates and removes discarded drafts', async () => {
  const positions = new Map([['tools', { x: 40, y: 20 }]]);
  await writeSession('graph:example', { positions });
  expect(await readSession('graph:example')).toEqual({ positions });
  await Promise.all([writeSession('draft:example', 'first'), writeSession('draft:example', 'last')]);
  expect(await readSession('draft:example')).toBe('last');
  await writeSession('draft:example', undefined);
  expect(await readSession('draft:example')).toBeUndefined();
});
