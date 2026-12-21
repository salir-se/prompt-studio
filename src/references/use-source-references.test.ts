// @module-tag dom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { studioJson } from '../prompt-repo/prompt-repo-client';
import { useSourceReferences } from './use-source-references';

vi.mock('../prompt-repo/prompt-repo-client', () => ({ studioJson: vi.fn() }));
afterEach(() => vi.resetAllMocks());

it('requests only the visible local import and ignores a late previous document response', async () => {
  // Given a server with a linked local startup import
  const project = {
    projectId: 'local',
    revision: 3,
    refresh: { startup: true, history: [] },
    projectRoot: '/checkout',
  };
  let complete!: (value: unknown) => void;
  vi.mocked(studioJson)
    .mockReturnValueOnce(
      new Promise((resolve) => {
        complete = resolve;
      }),
    )
    .mockResolvedValueOnce({ source: 'CLAUDE.md', files: ['guide.md'] });
  const hook = renderHook(
    ({ id, local }) => useSourceReferences({ ...project, projectRoot: local ? '/checkout' : undefined }, id),
    { initialProps: { id: 'skill', local: false } },
  );
  expect(studioJson).not.toHaveBeenCalled();
  // When the user changes documents while looking up the original paths
  hook.rerender({ id: 'skill', local: true });
  expect(hook.result.current.status).toBe('Checking source');
  hook.rerender({ id: 'claude', local: true });
  await waitFor(() => expect(hook.result.current.index?.source).toBe('CLAUDE.md'));
  await act(async () => complete({ source: 'skills/sample/SKILL.md', files: [] }));
  // Then only the current index is used
  expect(hook.result.current.index?.files).toEqual(['guide.md']);
  expect(studioJson).toHaveBeenLastCalledWith(
    '/__studio/prompt-repo/source-references?projectId=local&revision=3&id=claude',
  );
  hook.unmount();
});

it('keeps the original base for imported project copies while the checkout is unavailable', async () => {
  const project = {
    projectId: 'local',
    revision: 1,
    projectRoot: '/checkout',
    refresh: { startup: true, history: [] },
    definitions: { documentSources: { task: ['.claude/skills/task/SKILL.md'] } },
  };
  vi.mocked(studioJson).mockRejectedValue(new Error('Checkout moved'));
  const hook = renderHook(() => useSourceReferences(project, 'task'));
  await waitFor(() => expect(hook.result.current.status).toBe('Source unavailable'));
  expect(hook.result.current.index).toEqual({ source: '.claude/skills/task/SKILL.md', files: [] });
  hook.unmount();
});

it('allows retrying a failed source lookup without changing project state', async () => {
  vi.mocked(studioJson)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ source: 'CLAUDE.md', files: [] });
  const hook = renderHook(() =>
    useSourceReferences(
      { projectId: 'id', revision: 1, refresh: { startup: true, history: [] }, projectRoot: '/checkout' },
      'claude',
    ),
  );
  await waitFor(() => expect(hook.result.current.status).toBe('Source unavailable'));
  act(() => hook.result.current.retry());
  await waitFor(() => expect(hook.result.current.index?.files).toEqual([]));
  hook.unmount();
});
