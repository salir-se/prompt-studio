import type { JsonValue } from '@prompt-studio/prompts';
import { useId, useState } from 'react';
import { SchemaExamples } from './SchemaExamples';
import { SchemaFields } from './SchemaFields';
import { isObject, type Schema, type SchemaPath } from './schema-operations';

import { ExportSchemaButton } from './ExportSchemaButton';
import { parseJson, type TransferMode } from './schema-transfer';
import { SchemaTransfer } from './SchemaTransfer';

type View = 'Fields' | 'Canvas' | 'JSON';
interface EditorProps {
  initialMode?: View;
  tool?: boolean;
  filename?: string;
  testSample?: string;
  onPendingChange?: (pending: boolean) => void;
  axis: 'Input' | 'Output';
  schema: Schema;
  examples?: readonly JsonValue[];
  error?: string | null;
  problem?: string | null;
  onChange: (schema: Schema, examples?: readonly JsonValue[]) => void;
  onError: (error: string | null) => void;
}

export function JsonSchemaEditor({
  axis,
  schema,
  examples,
  error,
  problem,
  onChange,
  onError,
  tool,
  filename,
  testSample,
  initialMode = 'Fields',
  onPendingChange,
}: EditorProps) {
  const [mode, setMode] = useState<View>(initialMode);
  const [transfer, setTransfer] = useState<TransferMode | null>(null);
  function review(next: TransferMode | null) {
    setTransfer(next);
    onPendingChange?.(next !== null);
  }
  const [source, setSource] = useState<string | null>(null);
  const errorId = useId();

  function editSource(value: string) {
    // Preserve unfinished text and the caret. Only complete objects update the shared Design draft.
    setSource(value);
    let parsed: unknown;
    try {
      parsed = parseJson(value);
    } catch {
      return onError('Enter a valid JSON object before saving.');
    }
    if (!isObject(parsed)) return onError('Enter a valid JSON object before saving.');
    onError(null);
    onChange(parsed);
  }

  function examplesFor(path: SchemaPath) {
    if (!examples || error || problem) return null;
    return <SchemaExamples axis={axis} schema={schema} examples={examples} path={path} />;
  }

  return (
    <section
      aria-label={`${axis} schema editor`}
      className="@container min-w-0 rounded-lg border border-border bg-card text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <h4 className="font-semibold">{axis} schema</h4>
        <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label={`${axis} schema view`}>
          {(['Fields', 'Canvas', 'JSON'] as const).map((view) => (
            <button
              type="button"
              key={view}
              aria-pressed={mode === view}
              disabled={!!transfer || (!!error && mode !== view)}
              className="rounded-md px-3 py-1.5 font-medium text-muted-foreground hover:text-foreground disabled:opacity-50 aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-sm"
              onClick={() => {
                setMode(view);
                if (view !== 'JSON') setSource(null);
              }}
            >
              {view}
            </button>
          ))}
        </div>
      </div>
      {transfer ? (
        <SchemaTransfer
          mode={transfer}
          axis={axis}
          examples={examples}
          testSample={testSample}
          onCancel={() => review(null)}
          onApply={(next, samples) => {
            setSource(null);
            setMode('Fields');
            onChange(next, samples);
            review(null);
          }}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-1 border-b border-border px-1.5 py-1">
            <button
              type="button"
              className="rounded px-2 py-1.5 font-medium hover:bg-muted disabled:opacity-50"
              disabled={!!error}
              onClick={() => review('infer')}
            >
              Infer from sample
            </button>
            <button
              type="button"
              className="rounded px-2 py-1.5 font-medium hover:bg-muted disabled:opacity-50"
              disabled={!!error}
              onClick={() => review('import')}
            >
              Import schema
            </button>
            <ExportSchemaButton
              schema={schema}
              filename={filename ?? axis.toLowerCase() + '.schema.json'}
              disabled={!!error || !!problem}
            />
          </div>
          {mode !== 'JSON' ? (
            <SchemaFields
              schema={schema}
              onChange={onChange}
              onError={onError}
              canvas={mode === 'Canvas' ? { axis, problem } : undefined}
            >
              {examplesFor}
            </SchemaFields>
          ) : (
            <div className="p-3">
              <textarea
                aria-label={tool ? 'Input JSON Schema' : `${axis} JSON schema`}
                aria-invalid={!!(error || problem)}
                aria-describedby={error || problem ? errorId : undefined}
                className="block min-h-28 w-full rounded-md border border-input bg-background px-2 py-1.5 font-mono text-xs leading-relaxed"
                rows={tool ? 6 : 12}
                spellCheck={false}
                value={source ?? JSON.stringify(schema, null, 2)}
                onChange={(event) => editSource(event.target.value)}
                onBlur={() => {
                  if (!error) setSource(null);
                }}
              />
            </div>
          )}
          {(error ? mode === 'JSON' : problem) && (
            <p id={errorId} role="alert" className="px-3 pb-3 text-destructive [overflow-wrap:anywhere]">
              {error ?? problem}
            </p>
          )}
          {mode === 'JSON' && examplesFor([])}
        </>
      )}
    </section>
  );
}
