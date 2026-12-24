import { type JsonValue, PROMPT_DESIGN_FORMAT } from '@prompt-studio/prompts';
import { inferSchema } from './infer-schema';
import { isObject, type Schema } from './schema-operations';
import { schemaProblem } from './schema-problem';

export type TransferMode = 'infer' | 'import';
export interface SchemaPreview {
  schema: Schema;
  samples?: readonly JsonValue[];
}

export const MAX_FILE_BYTES = 2_000_000;

export function parseJson(source: string): JsonValue {
  return JSON.parse(source.replace(/^\uFEFF/, ''), (_, item) => {
    if (typeof item === 'number' && !Number.isFinite(item)) throw new Error('Use finite numbers in JSON.');
    return item;
  });
}

export function previewSchema(mode: TransferMode, source: string, multiple = false): SchemaPreview {
  if (new TextEncoder().encode(source).length > MAX_FILE_BYTES) throw new Error('Use up to 2 MB of JSON.');
  const value = parseJson(source);
  if (mode === 'infer') {
    if (multiple && !Array.isArray(value)) throw new Error('Provide an array of samples or turn off separate samples.');
    const samples: readonly JsonValue[] = multiple && Array.isArray(value) ? value : [value];
    return { schema: inferSchema(samples), samples };
  }
  if (!isObject(value)) throw new Error('Import a JSON Schema object.');
  if (value.format === 'prompt-studio-project-files@1') {
    throw new Error('Use Import project for this archive. Choose a single JSON Schema here.');
  }
  if (value.format === 'prompt-studio-tools@1' || value.format === 'prompt-studio-variables@1') {
    throw new Error('Use the project definitions importer for this file. Choose a single JSON Schema here.');
  }
  if (
    value.format === 'prompt-studio-project@1' ||
    value.format === PROMPT_DESIGN_FORMAT ||
    (value.name && (value.inputSchema || value.mcp)) ||
    (value.kind === 'json' && value.jsonSchema) ||
    (value.design && value.configuration)
  ) {
    throw new Error('Choose the schema itself, without the surrounding definition.');
  }
  const problem = schemaProblem(value);
  if (problem) throw new Error(problem);
  return { schema: value };
}
