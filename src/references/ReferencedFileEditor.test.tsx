// @module-tag dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReferencedFileEditor } from './ReferencedFileEditor';
import type { ProjectFileEditor } from './use-project-file-editor';

afterEach(cleanup);

it('shows the linked heading in a read-only checkout preview and only imports on request', () => {
  // Given a link to a heading repeated inside an example
  const path = 'docs/development.md';
  const text =
    '# Guide\n\n```\n## Workspace housekeeping\n```\n\n## Workspace housekeeping\nCheck first.\n\n## Workspace housekeeping\nKeep drafts.';
  const editor: ProjectFileEditor = {
    file: { path, text, hash: 'source' },
    source: { id: 'claude', projectId: 'project', path, fragment: 'workspace-housekeeping-1' },
    draft: text,
    dirty: false,
    loading: false,
    saving: false,
    saved: false,
    active: true,
    error: undefined,
    open: vi.fn(),
    openSource: vi.fn(),
    save: vi.fn(),
    change: vi.fn(),
    discard: vi.fn(),
    close: vi.fn(),
    importSource: vi.fn(),
  };
  // When previewing that file
  const { rerender } = render(<ReferencedFileEditor editor={editor} />);
  const preview = screen.getByRole('region', { name: 'Source file contents' });
  expect(preview).toHaveFocus();
  expect(screen.getByRole('heading', { name: path })).toBeVisible();
  expect(preview.textContent).toBe(text);
  expect(preview.querySelector('mark')?.nextSibling?.textContent).toBe('\nKeep drafts.');
  expect(screen.queryByRole('button', { name: 'Save file' })).toBeNull();
  const back = screen.getByRole('button', { name: 'Back to graph' });
  expect(back).toHaveAttribute('title', 'Back to graph');
  expect(back).toHaveTextContent(/^$/);
  expect(back.closest('header')).toHaveTextContent('Source checkout · Read-only');
  expect(screen.queryByRole('button', { name: 'Close file' })).toBeNull();
  fireEvent.click(back);
  expect(editor.close).toHaveBeenCalledOnce();
  // Then Ctrl+S is inert and importing requires the explicit action
  fireEvent.keyDown(preview, { key: 's', ctrlKey: true });
  expect(editor.save).not.toHaveBeenCalled();
  expect(editor.importSource).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Import into project' }));
  expect(editor.importSource).toHaveBeenCalledOnce();
  rerender(<ReferencedFileEditor editor={{ ...editor, saving: true }} />);
  expect(screen.getByRole('button', { name: 'Importing…' })).toBeDisabled();
  expect(back).toBeDisabled();
  rerender(<ReferencedFileEditor editor={{ ...editor, source: undefined }} />);
  expect(screen.getByRole('textbox', { name: 'Referenced file contents' })).toHaveFocus();
  expect(screen.getByRole('button', { name: 'Save file' })).toBeVisible();
  const close = screen.getByRole('button', { name: 'Back to graph' });
  expect(close).toBeEnabled();
  expect(close.closest('header')).toHaveTextContent('Referenced project file');
});
