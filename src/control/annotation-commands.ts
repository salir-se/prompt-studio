import { ControlCommandError, findCommand, validateParams } from '@prompt-studio/control-protocol';
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { describeAnnotation, sameAnnotations } from '../design/annotations';
import type { AppCommandSurface } from './app-commands';
import type { ControlHandler } from './control-channel';

type Operation = 'listAnnotations' | 'readAnnotation' | 'createAnnotation' | 'updateAnnotation' | 'deleteAnnotation';

interface Args {
  rootId: string;
  variantSymbol?: string;
  annotationId?: string;
  quote?: string;
  start?: number;
  reasoning?: string;
  review?: PromptAnnotation['review'];
  color?: PromptAnnotation['color'];
}

function locate(text: string, quote: string, start?: number) {
  if (!quote.trim()) throw new ControlCommandError('invalid_input', 'Select a non-blank quote.');
  const offset = start ?? text.indexOf(quote);
  if (offset < 0 || !text.startsWith(quote, offset)) {
    throw new ControlCommandError(
      'invalid_input',
      'Quote does not match the applied Markdown. Read the document again.',
    );
  }
  if (start === undefined && text.lastIndexOf(quote) !== offset) {
    throw new ControlCommandError('invalid_input', 'Quote appears more than once. Supply its zero-based UTF-16 start.');
  }
  return offset;
}

/** Commands operate on the applied prompt, never a partial selection or an unsubmitted note. */
export function buildAnnotationCommands(
  surface: Pick<AppCommandSurface, 'loadedDocument' | 'design' | 'editorDraft' | 'saveAnnotations'>,
): Record<Operation, ControlHandler> {
  const handler =
    (operation: Operation): ControlHandler =>
    async (raw) => {
      const problem = validateParams(findCommand(operation)!, raw);
      if (problem) throw new ControlCommandError('invalid_input', problem);
      const args = raw as Args;
      const { rootId, annotationId } = args;
      const doc = surface.loadedDocument;
      if (doc?.rootId !== rootId || doc.variantSymbol !== args.variantSymbol) {
        throw new ControlCommandError('command_failed', `Open "${rootId}" first (openDocument).`);
      }
      const design = surface.design?.design;
      if (!design || design.id !== rootId) {
        throw new ControlCommandError('command_failed', 'Open a prompt created or adopted in Prompt Studio.');
      }
      const notes = design.annotations ?? [];
      const describe = (note: PromptAnnotation) => describeAnnotation(note, doc.text, surface.design?.tree);
      const result = { rootId, version: design.version };
      if (operation === 'listAnnotations') return { ...result, annotations: notes.map(describe) };
      const current = notes.find((note) => note.id === annotationId);
      if (!current && operation !== 'createAnnotation') {
        throw new ControlCommandError(
          'missing_target',
          `Unknown annotation "${annotationId}". Run listAnnotations for ids.`,
        );
      }
      if (operation === 'readAnnotation') return { ...result, annotation: describe(current!) };

      if (!surface.saveAnnotations)
        throw new ControlCommandError('command_failed', 'Open an editable project prompt to change annotations.');
      if (surface.editorDraft?.dirty)
        throw new ControlCommandError(
          'command_failed',
          'Apply or discard the current draft before changing annotations.',
        );
      const saved = { rootId, version: design.version + 1 };
      if (operation === 'deleteAnnotation') {
        await surface.saveAnnotations(notes.filter((note) => note.id !== annotationId));
        return { ...saved, deleted: annotationId };
      }
      if (
        args.quote === undefined &&
        args.start === undefined &&
        args.reasoning === undefined &&
        args.review === undefined &&
        args.color === undefined
      ) {
        throw new ControlCommandError('invalid_input', 'Supply reasoning, review, color, quote or start to update.');
      }
      const quote = args.quote ?? current?.quote;
      if (!quote) throw new ControlCommandError('invalid_input', 'A quote is required.');
      const reasoning = args.reasoning?.trim() ?? current?.reasoning;
      if (!reasoning) throw new ControlCommandError('invalid_input', 'Reasoning cannot be blank.');
      const review = args.review ?? current?.review;
      const note: PromptAnnotation = {
        id: current?.id ?? crypto.randomUUID(),
        quote,
        start:
          current && args.quote === undefined && args.start === undefined
            ? current.start
            : locate(doc.text, quote, args.start),
        color: args.color ?? current?.color ?? 'amber',
        reasoning,
        ...(review && { review }),
        ...(current?.replies && { replies: current.replies }),
      };
      const next = current ? notes.map((item) => (item === current ? note : item)) : [...notes, note];
      const changed = !sameAnnotations(notes, next);
      if (changed) await surface.saveAnnotations(next);
      return { ...(changed ? saved : result), annotation: describe(note) };
    };
  return {
    listAnnotations: handler('listAnnotations'),
    readAnnotation: handler('readAnnotation'),
    createAnnotation: handler('createAnnotation'),
    updateAnnotation: handler('updateAnnotation'),
    deleteAnnotation: handler('deleteAnnotation'),
  };
}
