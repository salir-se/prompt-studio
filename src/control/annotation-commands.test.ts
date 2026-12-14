// @vitest-environment node
// @module-tag pure
import { ANNOTATION_COLORS } from '@prompt-studio/control-protocol';
import {
  ANNOTATION_COLORS as projectColors,
  createBlankPromptDesign,
  parsePromptTree,
  type PromptAnnotation,
} from '@prompt-studio/prompts';
import { describe, expect, it, vi } from 'vitest';
import { buildAnnotationCommands } from './annotation-commands';

const rootId = 'orders';
const annotationId = 'note-1';
const detached: PromptAnnotation = {
  id: annotationId,
  quote: 'JSON',
  start: null,
  reasoning: 'For the parser.',
  color: 'mint',
};

function setup(annotations: PromptAnnotation[] = [], text = '📦 JSON or JSON') {
  const loadedDocument = { rootId, text };
  const { design } = createBlankPromptDesign({ id: rootId, title: 'Orders' });
  const saveAnnotations = vi.fn(async () => {});
  const commands = buildAnnotationCommands({
    loadedDocument,
    design: {
      loadedDocument,
      design: { ...design, annotations },
      tree: parsePromptTree({ key: rootId, text }),
      confirmDiscard: () => true,
      saveDesign: vi.fn(),
      showDesign: vi.fn(),
    },
    saveAnnotations,
  });
  return { commands, saveAnnotations };
}

describe('annotation commands', () => {
  it('accepts the project palette, counts UTF-16 offsets and trims only the reasoning', async () => {
    expect(ANNOTATION_COLORS).toEqual(projectColors);
    const { commands, saveAnnotations } = setup();
    const result = await commands.createAnnotation({
      rootId,
      quote: ' JSON',
      start: 2,
      reasoning: '  First choice.  ',
    });
    expect(result).toMatchObject({
      rootId,
      version: 2,
      annotation: { quote: ' JSON', start: 2, reasoning: 'First choice.', color: 'amber', attached: true },
    });
    expect(saveAnnotations).toHaveBeenCalledOnce();
  });

  it.each([
    { quote: ' ' },
    { quote: 'JSON' },
    { quote: 'missing' },
    { start: -1 },
    { start: 1.5 },
    { start: 4 },
    { color: 'red' },
    { review: 'pending' },
    { reasoning: '  ' },
    { annotationId: 'custom-id' },
  ])('rejects invalid input %j without saving', async (changes) => {
    const { commands, saveAnnotations } = setup();
    await expect(
      commands.createAnnotation({ rootId, quote: 'JSON or', reasoning: 'First choice.', ...changes }),
    ).rejects.toMatchObject({ code: 'invalid_input' });
    expect(saveAnnotations).not.toHaveBeenCalled();
  });

  it('creates a review comment and reports the deepest containing section on read and list', async () => {
    const text = '# Orders\n## Output\nReply with JSON';
    const { commands } = setup([], text);
    const fields = { review: 'open', quote: 'JSON', reasoning: 'Show an example.' };
    const expected = { ...fields, attached: true, sectionId: 'orders/output', sectionTitle: 'Output' };
    await expect(commands.createAnnotation({ rootId, ...fields })).resolves.toMatchObject({ annotation: expected });
    const note = { ...detached, reasoning: fields.reasoning, review: 'open' as const, start: text.indexOf('JSON') };
    const saved = setup([note, { ...detached, id: 'old' }], text).commands;
    await expect(saved.readAnnotation({ rootId, annotationId })).resolves.toMatchObject({ annotation: expected });
    await expect(saved.listAnnotations({ rootId })).resolves.toEqual({
      rootId,
      version: 1,
      annotations: [
        { ...note, ...expected },
        { ...detached, id: 'old', attached: false },
      ],
    });
  });

  it('saves status-only changes, preserves status on edits and skips identical updates', async () => {
    const open = { ...detached, review: 'open' as const };
    const resolved = { ...open, review: 'resolved' as const };
    const { commands, saveAnnotations } = setup([open]);
    await expect(commands.updateAnnotation({ rootId, annotationId, review: 'open' })).resolves.toMatchObject({
      version: 1,
    });
    expect(saveAnnotations).not.toHaveBeenCalled();
    await expect(commands.updateAnnotation({ rootId, annotationId, review: 'resolved' })).resolves.toMatchObject({
      version: 2,
      annotation: { ...resolved, attached: false },
    });
    expect(saveAnnotations).toHaveBeenCalledWith([resolved]);
    const saved = setup([resolved]).commands;
    await expect(saved.updateAnnotation({ rootId, annotationId, reasoning: 'Updated' })).resolves.toMatchObject({
      annotation: { ...resolved, reasoning: 'Updated' },
    });
    await expect(saved.updateAnnotation({ rootId, annotationId, review: 'open' })).resolves.toMatchObject({
      annotation: open,
    });
  });

  it('reads change reports and preserves the thread on reopen and reattachment', async () => {
    const replies = [
      { before: 'XML', after: 'JSON', createdAt: '2026-07-14T14:15:16.000Z' },
      { before: 'JSON', after: '', createdAt: '2026-07-14T14:16:16.000Z' },
    ];
    const note = { ...detached, review: 'resolved' as const, replies };
    const { commands, saveAnnotations } = setup([note]);
    await expect(commands.listAnnotations({ rootId })).resolves.toMatchObject({ annotations: [note] });
    await expect(commands.readAnnotation({ rootId, annotationId })).resolves.toMatchObject({ annotation: note });
    const reopened = { ...note, review: 'open', start: 3 };
    await expect(commands.updateAnnotation({ rootId, annotationId, review: 'open', start: 3 })).resolves.toMatchObject({
      annotation: reopened,
    });
    expect(saveAnnotations).toHaveBeenCalledWith([reopened]);
  });

  it('preserves a detached anchor when editing reasoning and reattaches only on request', async () => {
    const { commands, saveAnnotations } = setup([detached]);
    await expect(commands.updateAnnotation({ rootId, annotationId, reasoning: 'Updated' })).resolves.toMatchObject({
      annotation: { ...detached, reasoning: 'Updated', attached: false },
    });
    await expect(commands.updateAnnotation({ rootId, annotationId, start: 11 })).resolves.toMatchObject({
      annotation: { ...detached, start: 11, attached: true },
    });
    expect(saveAnnotations).toHaveBeenCalledTimes(2);
  });

  it('keeps the existing version for identical updates and fails closed on bad targets', async () => {
    const { commands, saveAnnotations } = setup([detached]);
    await expect(commands.updateAnnotation({ rootId, annotationId, color: 'mint' })).resolves.toMatchObject({
      version: 1,
    });
    await expect(commands.updateAnnotation({ rootId, annotationId })).rejects.toMatchObject({ code: 'invalid_input' });
    await expect(commands.deleteAnnotation({ rootId, annotationId: 'missing' })).rejects.toMatchObject({
      code: 'missing_target',
    });
    await expect(commands.deleteAnnotation({ rootId, annotationId, variantSymbol: 'OTHER' })).rejects.toMatchObject({
      code: 'command_failed',
    });
    await expect(commands.listAnnotations({ rootId: 'other' })).rejects.toMatchObject({ code: 'command_failed' });
    expect(saveAnnotations).not.toHaveBeenCalled();
  });
});
