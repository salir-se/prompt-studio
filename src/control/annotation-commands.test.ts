// @vitest-environment node
// @module-tag pure
import { ANNOTATION_COLORS } from '@prompt-studio/control-protocol';
import {
  ANNOTATION_COLORS as projectColors,
  createBlankPromptDesign,
  type PromptAnnotation,
} from '@prompt-studio/prompts';
import { describe, expect, it, vi } from 'vitest';
import { buildAnnotationCommands } from './annotation-commands';

const rootId = 'orders';
const loadedDocument = { rootId, text: '📦 JSON or JSON' };
const annotationId = 'note-1';
const detached: PromptAnnotation = {
  id: annotationId,
  quote: 'JSON',
  start: null,
  reasoning: 'For the parser.',
  color: 'mint',
};

function setup(annotations: PromptAnnotation[] = []) {
  const { design } = createBlankPromptDesign({ id: rootId, title: 'Orders' });
  const saveAnnotations = vi.fn(async () => {});
  const commands = buildAnnotationCommands({
    loadedDocument,
    design: {
      loadedDocument,
      design: { ...design, annotations },
      tree: null,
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
    { reasoning: '  ' },
    { annotationId: 'custom-id' },
  ])('rejects invalid input %j without saving', async (changes) => {
    const { commands, saveAnnotations } = setup();
    await expect(
      commands.createAnnotation({ rootId, quote: 'JSON or', reasoning: 'First choice.', ...changes }),
    ).rejects.toMatchObject({ code: 'invalid_input' });
    expect(saveAnnotations).not.toHaveBeenCalled();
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
