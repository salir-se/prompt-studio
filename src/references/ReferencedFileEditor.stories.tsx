import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import '../index.css';
import { ReferencedFileEditor } from './ReferencedFileEditor';
import { fileReadError } from './file-read-error';
import { StudioRequestError } from '../prompt-repo/prompt-repo-client';

const editor = {
  file: { path: 'skills/summary/references/rules.md', text: '# Evidence\nCite sources.', hash: 'baseline' },
  draft: '# Evidence\nCite primary sources and explain uncertainty.',
  dirty: true,
  loading: false,
  saving: false,
  error: undefined,
  readError: undefined,
  saved: false,
  active: true,
  source: undefined,
  change: fn(),
  open: fn(async () => undefined),
  openSource: fn(async () => undefined),
  importSource: fn(async () => undefined),
  save: fn(async () => undefined),
  discard: fn(),
  close: fn(),
};
const meta = {
  title: 'Prompts/PromptStudio/ReferencedFile',
  component: ReferencedFileEditor,
  args: { editor },
  decorators: [
    (Story) => (
      <div className="studio h-[650px] w-full max-w-[420px] border bg-card">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ReferencedFileEditor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Editing: Story = {};
export const SourcePreview: Story = {
  args: {
    referencedBy: 'skills/summary/SKILL.md → Review the evidence',
    editor: {
      ...editor,
      dirty: false,
      draft: editor.file.text,
      source: { id: 'summary', projectId: 'example', path: editor.file.path, fragment: 'evidence' },
    },
  },
};
export const Saving: Story = { args: { editor: { ...editor, saving: true } } };
export const Saved: Story = { args: { editor: { ...editor, dirty: false, saved: true } } };
export const Loading: Story = { args: { editor: { ...editor, file: undefined, dirty: false, loading: true } } };
export const OpenError: Story = {
  args: {
    editor: {
      ...editor,
      file: undefined,
      dirty: false,
      readError: {
        ...fileReadError(new StudioRequestError('Bad gateway', 502)),
        path: editor.file.path,
        retry: fn(async () => undefined),
      },
    },
  },
};
export const SaveConflict: Story = {
  args: {
    editor: {
      ...editor,
      error:
        'rules.md changed since you opened it. Your draft is preserved. Copy it before reopening the saved version.',
    },
  },
};
