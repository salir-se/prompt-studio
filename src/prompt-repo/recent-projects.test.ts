import 'fake-indexeddb/auto';
import { readSession } from '@prompt-studio/prompt-graph-ui';
import { expect, it, vi } from 'vitest';
import { studioJson } from './prompt-repo-client';
import { listRecentProjects, rememberProject } from './recent-projects';

vi.mock('./prompt-repo-client', () => ({ studioJson: vi.fn() }));

it('remembers five distinct visits, skips missing projects and preserves older projects', async () => {
  const projects = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((projectId) => ({ projectId, name: projectId }));
  vi.mocked(studioJson).mockResolvedValue({ projects });
  for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'removed', 'd']) await rememberProject(id);
  expect(await readSession('recent-projects')).toEqual(['d', 'removed', 'f', 'e', 'c']);
  expect((await listRecentProjects()).map((p) => p.projectId)).toEqual(['d', 'f', 'e', 'c', 'g', 'b', 'a']);
  expect((await listRecentProjects('e')).map((p) => p.projectId)).toEqual(['e', 'd', 'f', 'c', 'g', 'b', 'a']);
});
