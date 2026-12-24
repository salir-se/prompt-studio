import type { JsonValue } from '@prompt-studio/prompts';
import { type Schema, schemaTypes } from './schema-operations';

// Bound both input work and the number of distinct fields rendered by the tree.
// A long list of records can still produce a small, editable schema.
const MAX_VALUES = 100_000;
const MAX_FIELDS = 1_500;
const MAX_DEPTH = 50;

export function inferSchema(samples: readonly JsonValue[]): Schema {
  if (!samples.length) throw new Error('Provide at least one JSON sample.');
  let valueCount = 0;
  let fieldCount = 0;

  function countValues(count: number) {
    valueCount += count;
    if (valueCount > MAX_VALUES)
      throw new Error(`Use smaller samples (${MAX_VALUES.toLocaleString()} values maximum).`);
  }

  function infer(values: readonly JsonValue[], depth: number): Schema {
    if (depth > MAX_DEPTH) throw new Error(`Reduce nesting to ${MAX_DEPTH} levels or fewer.`);
    const types = new Set<string>();
    const fields = new Map<string, JsonValue[]>();
    const items: JsonValue[] = [];
    let objects = 0;

    for (const value of values) {
      if (value === null) {
        types.add('null');
      } else if (Array.isArray(value)) {
        types.add('array');
        countValues(value.length);
        for (const item of value) items.push(item);
      } else if (typeof value === 'object') {
        types.add('object');
        objects++;
        for (const [key, child] of Object.entries<JsonValue>(value)) {
          countValues(1);
          let observed = fields.get(key);
          if (!observed) {
            if (++fieldCount > MAX_FIELDS)
              throw new Error(`Reduce the samples to at most ${MAX_FIELDS.toLocaleString()} distinct fields.`);
            observed = [];
            fields.set(key, observed);
          }
          observed.push(child);
        }
      } else if (typeof value === 'number') {
        if (!Number.isFinite(value)) throw new Error('Use finite numbers in JSON samples.');
        types.add(Number.isInteger(value) ? 'integer' : 'number');
      } else {
        types.add(typeof value);
      }
    }

    if (types.has('number')) types.delete('integer');
    const ordered = schemaTypes.filter((type) => types.has(type));
    const schema: Schema = { type: ordered.length === 1 ? ordered[0] : ordered };
    if (objects) {
      // Only objects participate in required checks. A null value still counts as a present key.
      const required: string[] = [];
      schema.properties = Object.fromEntries(
        Array.from(fields, ([name, observed]) => {
          if (observed.length === objects) required.push(name);
          return [name, infer(observed, depth + 1)];
        }),
      );
      if (required.length) schema.required = required;
    }
    if (types.has('array')) schema.items = items.length ? infer(items, depth + 1) : {};
    return schema;
  }

  countValues(samples.length);
  return infer(samples, 0);
}
