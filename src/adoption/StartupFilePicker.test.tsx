// @module-tag dom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { emptyProjectDefinitions } from '../prompt-repo/project-definitions';
import { StartupFilePicker } from './StartupFilePicker';

it('loads the selected launch folder and declines a stale preview from the source checkout', async () => {
  // Given a project previously imported from Claude Code with a launch folder below the root
  const project = {
    projectId: 'local',
    revision: 4,
    name: 'Review',
    ok: true as const,
    open: true as const,
    branch: 'main',
    documents: [],
    definitions: emptyProjectDefinitions('Review'),
    projectRoot: '/work/review',
    refresh: { startup: true, history: [] },
  };
  const path = 'app/CLAUDE.md';
  const empty = { folder: '', folders: ['', 'app/'], configuration: [], startup: [], later: [], warnings: [] };
  const folder = { ...empty, folder: 'app/', startup: [{ path, reason: 'Project instructions' }] };
  const fetcher = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(empty))
    .mockResolvedValueOnce(Response.json(folder))
    .mockResolvedValueOnce(Response.json({ ...folder, preview: { path: 'other.md', text: 'Wrong file' } }));
  const choose = vi.fn();
  try {
    render(<StartupFilePicker project={project} onChoose={choose} onClose={vi.fn()} />);
    // When a folder that has eligible files replaces an empty sequence
    expect(await screen.findByText(/No shareable Claude Code instructions/)).toBeVisible();
    fireEvent.change(screen.getByRole('combobox', { name: 'Launch folder' }), { target: { value: 'app/' } });
    fireEvent.change(await screen.findByRole('combobox', { name: 'Instruction file' }), { target: { value: path } });
    fireEvent.click(screen.getByRole('button', { name: 'Use selected file' }));
    // Then the preview must still identify the requested folder and file before replacing the draft.
    expect(await screen.findByRole('alert')).toHaveTextContent('sequence changed');
    expect(choose).not.toHaveBeenCalled();
    const params = new URL(String(fetcher.mock.calls.at(-1)?.[0]), 'http://localhost').searchParams;
    expect(Object.fromEntries(params)).toEqual({
      projectId: 'local',
      revision: '4',
      source: 'checkout',
      folder: 'app/',
      preview: path,
    });
    expect(screen.getByRole('button', { name: 'Reload files' })).toBeEnabled();
  } finally {
    fetcher.mockRestore();
  }
});
