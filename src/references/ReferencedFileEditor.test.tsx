// @module-tag dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReferencedFileEditor } from './ReferencedFileEditor';
import type { ProjectFileEditor } from './use-project-file-editor';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function sourceEditor(): ProjectFileEditor {
  // Given a link to a heading repeated inside an example
  const path = 'docs/development.md';
  const text =
    '# Guide\n\n```\n## Workspace housekeeping\n```\n\n## Workspace housekeeping\nCheck first.\n\n## Workspace housekeeping\nKeep drafts.';
  return {
    file: { path, text, hash: 'source' },
    source: { id: 'claude', projectId: 'project', path, fragment: 'workspace-housekeeping-1' },
    draft: text,
    dirty: false,
    loading: false,
    saving: false,
    saved: false,
    active: true,
    error: undefined,
    readError: undefined,
    open: vi.fn(),
    openSource: vi.fn(),
    save: vi.fn(),
    change: vi.fn(),
    discard: vi.fn(),
    close: vi.fn(),
    importSource: vi.fn(),
  };
}

it('shows the linked heading in a read-only checkout preview and only imports on request', () => {
  const editor = sourceEditor();
  const { path, text } = editor.file!;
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

it('keeps the correct repeated heading highlighted in both source modes without importing', () => {
  const editor = sourceEditor();
  render(<ReferencedFileEditor editor={editor} />);
  expect(screen.getByRole('button', { name: 'Raw', pressed: true })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Rendered' }));
  const rendered = screen.getByRole('region', { name: 'Source file contents' });
  const headings = within(rendered).getAllByRole('heading', { name: 'Workspace housekeeping' });
  expect(headings).toHaveLength(2);
  expect(headings[0].querySelector('mark')).toBeNull();
  expect(headings[1].querySelector('mark')).toHaveTextContent('Workspace housekeeping');
  fireEvent.click(screen.getByRole('button', { name: 'Raw' }));
  expect(screen.getByRole('region', { name: 'Source file contents' }).textContent).toBe(editor.file!.text);
  expect(editor.importSource).not.toHaveBeenCalled();
});

it('renders the current draft and returns to the same editor without saving', () => {
  const editor = { ...sourceEditor(), source: undefined, draft: '**Unsaved** edits', dirty: true };
  render(<ReferencedFileEditor editor={editor} />);
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  input.setSelectionRange(2, 9);
  fireEvent.click(screen.getByRole('button', { name: 'Rendered' }));
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText('Unsaved').tagName).toBe('STRONG');
  expect(screen.getByRole('button', { name: 'Save file' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Raw' }));
  expect(screen.getByRole('textbox')).toBe(input);
  expect(input).toHaveValue(editor.draft);
  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 9]);
  expect(editor.save).not.toHaveBeenCalled();
  expect(editor.change).not.toHaveBeenCalled();
});

it.each(['guide', 'setup'])('keeps the target #%s when the document uses underlined headings', (fragment) => {
  const editor = sourceEditor();
  const text = 'Guide\n=====\n\n## Setup\n\n## Next';
  render(
    <ReferencedFileEditor
      editor={{ ...editor, file: { ...editor.file!, text }, source: { ...editor.source!, fragment } }}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Rendered' }));
  const preview = screen.getByRole('region', { name: 'Source file contents' });
  expect(preview.querySelector('mark')?.textContent?.toLowerCase()).toBe(fragment);
});

it('keeps plain text files in the original text editor', () => {
  const editor = sourceEditor();
  render(
    <ReferencedFileEditor editor={{ ...editor, source: undefined, file: { ...editor.file!, path: 'rules.txt' } }} />,
  );
  expect(screen.getByRole('textbox')).toHaveValue(editor.draft);
  expect(screen.queryByRole('button', { name: 'Rendered' })).toBeNull();
});

it('colors fenced HTML in a source preview while keeping markup inert and Raw unchanged', () => {
  const editor = sourceEditor();
  const code = '<img src="example.png" alt="Example">\n<script>alert(1)</script>';
  const text = ['```html', code, '```'].join('\n');
  render(<ReferencedFileEditor editor={{ ...editor, file: { ...editor.file!, text } }} />);
  const preview = screen.getByRole('region', { name: 'Source file contents' });
  fireEvent.click(screen.getByRole('button', { name: 'Rendered' }));
  expect(preview.querySelector('code')?.textContent).toBe(code);
  expect(preview.querySelector('.th-tag')).toHaveTextContent('img');
  expect(preview.querySelector('img, script')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Raw' }));
  expect(preview.textContent).toBe(text);
  expect(editor.importSource).not.toHaveBeenCalled();
});

it('keeps links and images from navigating the editor or loading external resources', () => {
  const editor = sourceEditor();
  const text = '[Guide](guide.md) [External](https://example.org/help) ![Diagram](https://example.org/img.png)';
  render(<ReferencedFileEditor editor={{ ...editor, file: { ...editor.file!, path: 'README.MARKDOWN', text } }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Rendered' }));
  const preview = within(screen.getByRole('region', { name: 'Source file contents' }));
  expect(preview.getByRole('link', { name: 'External' })).toHaveAttribute('target', '_blank');
  expect(preview.queryByRole('link', { name: 'Guide' })).toBeNull();
  expect(preview.getByText('Guide')).toHaveAttribute('title', 'guide.md');
  expect(preview.queryByRole('img')).toBeNull();
  expect(preview.getByText('Diagram')).toBeVisible();
});

it('offers a safe retry and a manual copy fallback when a referenced file cannot load', async () => {
  const retry = vi.fn();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('Clipboard unavailable'));
  const readError = {
    path: 'docs/private.md',
    title: 'Preview failed (HTTP 502)',
    advice: 'Check the tunnel.',
    details: 'GET /__studio/prompt-repo/source-file\nHTTP 502',
    retry,
  };
  const editor = { ...sourceEditor(), file: undefined, readError };
  render(<ReferencedFileEditor editor={editor} />);
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('HTTP 502');
  expect(alert).toHaveTextContent('Check the tunnel.');
  expect(screen.queryByText(/Import an editable copy/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Import into project' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Copy error details' }));
  expect(await screen.findByRole('textbox', { name: 'Error details' })).toHaveValue(readError.details);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(retry).toHaveBeenCalledOnce();
  expect(editor.save).not.toHaveBeenCalled();
  expect(editor.importSource).not.toHaveBeenCalled();
});
