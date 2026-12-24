import { type JsonValue, verifyStructuredJsonInput, verifyStructuredJsonOutput } from '@prompt-studio/prompts';
import { useMemo } from 'react';
import { isObject, type Schema, type SchemaPath } from './schema-operations';

// Show exactly the selected value, including the distinction between absent and explicit null.
function preview(value: unknown, path: SchemaPath): string {
  if (!path.length) return JSON.stringify(value);
  const [key, ...rest] = path;
  if (key === null && Array.isArray(value)) {
    const items = value.slice(0, 3).map((item) => preview(item, rest));
    if (value.length > 3) items.push('…');
    return '[' + items.join(', ') + ']';
  }
  if (key === null || !isObject(value) || !Object.hasOwn(value, key)) return 'Missing';
  return preview(value[key], rest);
}

export function SchemaExamples({
  axis,
  schema,
  examples,
  path,
}: {
  axis: 'Input' | 'Output';
  schema: Schema;
  examples: readonly JsonValue[];
  path: SchemaPath;
}) {
  const results = useMemo(() => {
    const contract = { kind: 'json' as const, description: axis, jsonSchema: schema, examples };
    const verify = axis === 'Input' ? verifyStructuredJsonInput : verifyStructuredJsonOutput;
    return examples.map((example) => verify(contract, JSON.stringify(example)));
  }, [axis, schema, examples]);
  const passed = results.filter((result) => result.valid).length;
  return (
    <div className="border-t border-border px-3 py-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          Contract examples
          {path.length > 0 && (
            <code className="ml-2 text-[11px] text-muted-foreground">{path.map((key) => key ?? '[]').join('.')}</code>
          )}
        </span>
        <span
          aria-live="polite"
          className={
            passed && passed === results.length
              ? 'shrink-0 text-emerald-700 dark:text-emerald-300'
              : 'shrink-0 text-destructive'
          }
        >
          {results.length ? `${passed} of ${results.length} pass` : 'Example required'}
        </span>
      </div>
      {results.map((result, index) => (
        <div key={index} className="mt-1.5">
          <details>
            <summary className="cursor-pointer rounded py-1 text-muted-foreground">
              <span className="inline-flex w-[calc(100%-1.25rem)] items-center justify-between gap-2 align-middle">
                <span className="shrink-0">Example {index + 1}</span>
                <code className="min-w-0 flex-1 truncate text-[11px]">{preview(examples[index], path)}</code>
                <span
                  className={
                    result.valid ? 'shrink-0 text-emerald-700 dark:text-emerald-300' : 'shrink-0 text-destructive'
                  }
                >
                  {result.valid ? '✓ Pass' : '× Fail'}
                </span>
              </span>
            </summary>
            <pre className="my-1 whitespace-pre-wrap rounded-md bg-muted p-2 text-[11px] [overflow-wrap:anywhere]">
              {JSON.stringify(examples[index], null, 2)}
            </pre>
          </details>
          {!result.valid && (
            <p className="whitespace-pre-wrap text-destructive [overflow-wrap:anywhere]">{result.errors.join('\n')}</p>
          )}
        </div>
      ))}
    </div>
  );
}
