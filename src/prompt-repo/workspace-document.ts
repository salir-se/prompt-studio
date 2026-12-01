import {
  createBlankPromptDesign,
  parsePromptDesign,
  type PromptDesign,
  type PromptRootRequestField,
} from '@prompt-studio/prompts';
import { initializeSectionMetadata } from '../design/section-metadata';
import type { ProjectVariable } from './project-definitions';

/**
 * Prompt Markdown is always clean. Design and configuration travel as JSON
 * alongside it and are persisted in a separate .design.json file.
 */

const MARKER = '<!-- prompt-studio-design:';

export interface WorkspaceFile {
  readonly path: string;
  readonly text: string;
  readonly designText?: string;
}

export function promptDesignPath(path: string): string {
  if (!path.endsWith('.md')) throw new Error('A prompt design needs a Markdown document.');
  return `${path.slice(0, -3)}.design.json`;
}

/** Expand a document mutation into its actual project files. */
export function workspaceFiles(documents: readonly WorkspaceFile[]): { path: string; text: string }[] {
  return documents.flatMap((document) => [
    { path: document.path, text: document.text },
    ...(document.designText === undefined
      ? []
      : [{ path: promptDesignPath(document.path), text: document.designText }]),
  ]);
}

export interface WorkspacePrompt {
  readonly design: PromptDesign;
  readonly text: string;
  readonly configuration: string;
  readonly document: WorkspaceFile;
}

export function createWorkspacePrompt(input: {
  readonly id: string;
  readonly title: string;
  readonly requestField?: PromptRootRequestField;
  readonly configuration: string;
  readonly tool: string;
  readonly variable: string;
  readonly variableDefinition?: ProjectVariable;
}): WorkspacePrompt {
  const blank = createBlankPromptDesign({
    id: input.id,
    title: input.title,
    requestField: input.requestField,
  });
  const configuration = input.configuration.trim();
  const tool = input.tool.trim();
  const variable = input.variable.trim();
  const design = parsePromptDesign(
    JSON.stringify({
      ...blank.design,
      tools: tool.length > 0 ? [tool] : [],
      variables: [
        ...(variable.length > 0
          ? [
              input.variableDefinition ?? {
                name: variable,
                purpose: `Value supplied for ${variable}.`,
                sample: '',
                required: true,
                lifecycle: 'runtime',
                encoding: 'xml-text',
                presentation: 'placeholder',
              },
            ]
          : []),
        ...(configuration.length > 0
          ? [
              {
                name: 'configuration',
                purpose: 'Active configuration for this prompt.',
                sample: configuration,
                required: true,
                lifecycle: 'configuration',
                encoding: 'xml-text',
                presentation: 'resolved',
              },
            ]
          : []),
      ],
    }),
  );
  return {
    design,
    text: blank.text,
    configuration,
    document: workspaceFileForDesign(design, blank.text, configuration),
  };
}

export function workspaceFileForDesign(design: PromptDesign, text: string, configuration: string): WorkspaceFile {
  return {
    path: `prompts/${design.id}.md`,
    text,
    designText: `${JSON.stringify({ design: initializeSectionMetadata(design, text), configuration }, null, 2)}\n`,
  };
}

export function readWorkspacePrompt(fileText: string, designText?: string): Omit<WorkspacePrompt, 'document'> | null {
  if (designText !== undefined) {
    const payload = JSON.parse(designText) as { design?: unknown; configuration?: unknown };
    if (typeof payload.configuration !== 'string') throw new TypeError('Prompt configuration must be a string.');
    const design = parsePromptDesign(JSON.stringify(payload.design));
    return { design, text: fileText, configuration: payload.configuration };
  }
  // Read old projects and Git versions for migration; never write metadata into Markdown.
  const start = fileText.indexOf(MARKER);
  if (start < 0) return null;
  const end = fileText.indexOf('-->', start);
  if (end < 0 || fileText.slice(end + 3).trim()) throw new TypeError('Invalid legacy prompt design comment.');
  const encoded = fileText.slice(start + MARKER.length, end).trim();
  return readWorkspacePrompt(fileText.slice(0, start), decodeBase64(encoded));
}

function decodeBase64(value: string): string {
  const binary = atob(value);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Retain the open document's location, including a skill entrypoint. */
export function workspaceFileForRoot(
  root: { id: string; design?: PromptDesign },
  text: string,
  existing?: WorkspaceFile,
): WorkspaceFile {
  const configuration = existing
    ? (readWorkspacePrompt(existing.text, existing.designText)?.configuration ?? 'Default')
    : 'Default';
  const file = root.design
    ? workspaceFileForDesign(root.design, text, configuration)
    : { path: `prompts/${root.id}.md`, text };
  return { ...file, path: existing?.path ?? file.path };
}
