import type { JsonValue } from '@prompt-studio/prompts';
import { useEffect, useRef, useState } from 'react';
import { SchemaExamples } from './SchemaExamples';
import type { Schema } from './schema-operations';
import { MAX_FILE_BYTES, previewSchema, type SchemaPreview, type TransferMode } from './schema-transfer';

const action = 'rounded-md border border-input bg-card px-2.5 py-1.5 font-medium hover:bg-muted disabled:opacity-50';
// Saved examples are rendered and checked again on every field edit.
const MAX_LIVE_EXAMPLES = 100;

interface TransferProps {
  mode: TransferMode;
  axis: 'Input' | 'Output';
  examples?: readonly JsonValue[];
  testSample?: string;
  onApply: (schema: Schema, samples?: readonly JsonValue[]) => void;
  onCancel: () => void;
}

export function SchemaTransfer({ mode, axis, examples, testSample, onApply, onCancel }: TransferProps) {
  const infer = mode === 'infer';
  const [text, setText] = useState('');
  const [multiple, setMultiple] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<SchemaPreview | null>(null);
  const [replace, setReplace] = useState(false);
  const previewRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (preview) previewRef.current?.focus();
  }, [preview]);

  function edit(value: string, many = multiple) {
    setText(value);
    setMultiple(many);
    setPreview(null);
    setReplace(false);
    setError(null);
  }
  async function load(file: File) {
    edit(text);
    if (file.size > MAX_FILE_BYTES) {
      setError('Choose a JSON file up to 2 MB.');
      return;
    }
    setReading(true);
    try {
      edit(await file.text());
    } catch {
      setError('Could not read the file. Try another file or paste JSON.');
    } finally {
      setReading(false);
    }
  }
  function review() {
    try {
      setPreview(previewSchema(mode, text, multiple));
      setError(null);
    } catch (failure) {
      setError(
        failure instanceof SyntaxError
          ? 'Enter valid JSON before previewing.'
          : failure instanceof Error
            ? failure.message
            : 'Could not preview this JSON.',
      );
    }
  }
  const proposedExamples = replace ? preview?.samples : undefined;
  return (
    <div className="space-y-3 p-3 text-xs">
      <div className="space-y-1">
        <h5 className="font-semibold">{infer ? 'Infer from sample' : 'Import schema'}</h5>
        <p className="leading-relaxed text-muted-foreground">
          {infer
            ? 'Fields present in every object become required. Review the inferred types before applying.'
            : 'Paste a single JSON Schema or choose a JSON file.'}
        </p>
      </div>
      <fieldset disabled={reading} className="min-w-0 space-y-2">
        <div className="flex flex-wrap gap-2">
          <label className={action + ' relative cursor-pointer focus-within:ring-2 focus-within:ring-ring'}>
            {reading ? 'Reading…' : 'Choose JSON file'}
            <input
              type="file"
              accept=".json,application/json"
              aria-label="Choose JSON file"
              className="absolute inset-0 w-full cursor-pointer opacity-0"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void load(file);
              }}
            />
          </label>
          {infer && !!examples?.length && (
            <button className={action} type="button" onClick={() => edit(JSON.stringify(examples, null, 2), true)}>
              Use contract examples
            </button>
          )}
          {infer && testSample?.trim() && (
            <button className={action} type="button" onClick={() => edit(testSample, false)}>
              Use test sample
            </button>
          )}
        </div>
        <label className="grid gap-1.5 font-medium">
          {infer ? 'JSON sample' : 'Schema JSON'}
          <textarea
            aria-label={infer ? 'JSON sample' : 'Schema JSON'}
            rows={7}
            autoFocus
            spellCheck={false}
            aria-invalid={!!error}
            placeholder={infer ? '{"id": 42, "tags": ["open"]}' : '{"type": "object", "properties": {}}'}
            className="w-full min-w-0 rounded-md border border-input bg-background p-2 font-mono text-xs font-normal leading-relaxed"
            value={text}
            onChange={(event) => edit(event.target.value)}
          />
        </label>
        {infer && (
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="accent-primary"
              checked={multiple}
              onChange={(event) => edit(text, event.target.checked)}
            />
            Treat array as separate samples
          </label>
        )}
      </fieldset>
      {error && (
        <p role="alert" className="text-destructive [overflow-wrap:anywhere]">
          {error}
        </p>
      )}
      {preview && (
        <section ref={previewRef} tabIndex={-1} aria-label="Schema preview" className="space-y-2">
          <h5 className="font-semibold">Schema preview</h5>
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 text-[11px] leading-relaxed [overflow-wrap:anywhere]">
            {JSON.stringify(preview.schema, null, 2)}
          </pre>
          <p className="text-muted-foreground">Applying replaces the {axis.toLowerCase()} schema in this draft.</p>
          {examples && preview.samples && preview.samples.length > MAX_LIVE_EXAMPLES && (
            <p className="text-muted-foreground">
              All samples contributed to the schema. To replace contract examples, use up to {MAX_LIVE_EXAMPLES}{' '}
              samples.
            </p>
          )}
          {examples && preview.samples && preview.samples.length <= MAX_LIVE_EXAMPLES && (
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="accent-primary"
                checked={replace}
                onChange={(event) => setReplace(event.target.checked)}
              />
              Replace contract examples with{' '}
              {preview.samples.length === 1 ? 'this sample' : `these ${preview.samples.length} samples`}
            </label>
          )}
          {examples && (
            <SchemaExamples schema={preview.schema} axis={axis} examples={proposedExamples ?? examples} path={[]} />
          )}
        </section>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={action} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          disabled={reading || !text.trim()}
          className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground disabled:opacity-50"
          onClick={() => (preview ? onApply(preview.schema, proposedExamples) : review())}
        >
          {preview ? 'Apply schema' : 'Preview schema'}
        </button>
      </div>
    </div>
  );
}
