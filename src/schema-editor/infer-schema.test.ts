import { type JsonValue, verifyStructuredJsonInput, verifyStructuredJsonOutput } from '@prompt-studio/prompts';
import { describe, expect, it } from 'vitest';
import { inferSchema } from './infer-schema';
import { schemaProblem } from './schema-problem';

function checkSamples(samples: readonly JsonValue[]) {
  const jsonSchema = inferSchema(samples);
  const contract = { kind: 'json' as const, description: 'Sample', jsonSchema, examples: samples };
  expect(schemaProblem(jsonSchema)).toBeNull();
  for (const sample of samples) {
    const source = JSON.stringify(sample);
    expect(verifyStructuredJsonInput(contract, source).errors).toEqual([]);
    expect(verifyStructuredJsonOutput(contract, source).errors).toEqual([]);
  }
  return jsonSchema;
}

describe('inferSchema', () => {
  it('distinguishes omitted properties from nulls across nested objects and array items', () => {
    // Given multiple replies with varying contents and a missing optional field.
    const samples = [
      { order: { id: null, lines: [{ price: 2, promo: true }, { price: 1.5 }] } },
      { order: { id: 'ORD-10423', lines: [{ price: 3, promo: null }] } },
      { order: { id: 'ORD-10571', lines: [] } },
      {},
    ] as const;
    // When all observations contribute to a single schema.
    const schema = checkSamples(samples);
    // Then only consistently present fields are required, with no sample data embedded.
    expect(schema).toEqual({
      type: 'object',
      properties: {
        order: {
          type: 'object',
          required: ['id', 'lines'],
          properties: {
            id: { type: ['string', 'null'] },
            lines: {
              type: 'array',
              items: {
                type: 'object',
                required: ['price'],
                properties: { price: { type: 'number' }, promo: { type: ['boolean', 'null'] } },
              },
            },
          },
        },
      },
    });
  });

  it('treats a single JSON array as a sample and handles heterogeneous items', () => {
    // Given a root array containing nested arrays and objects.
    const sample = [null, { id: 1 }, ['private value'], { id: 2 }, [], true];
    // When inferring this array, then each shape contributes only its applicable rules.
    expect(checkSamples([sample])).toEqual({
      type: 'array',
      items: {
        type: ['object', 'array', 'boolean', 'null'],
        properties: { id: { type: 'integer' } },
        required: ['id'],
        items: { type: 'string' },
      },
    });
  });

  it('leaves unknown array items open and preserves empty objects and primitive roots', () => {
    // Given samples with no further structural evidence.
    // When inferring each sample, then only its observed shape is constrained.
    expect(checkSamples([[]])).toEqual({ type: 'array', items: {} });
    expect(checkSamples([{}])).toEqual({ type: 'object', properties: {} });
    expect(checkSamples([null])).toEqual({ type: 'null' });
    expect(checkSamples([1, 2])).toEqual({ type: 'integer' });
    expect(checkSamples(['secret', 'secret'])).toEqual({ type: 'string' });
  });

  it('preserves arbitrary property names as data', () => {
    // Given JSON keys that can collide with object internals or JSON Pointer syntax.
    const sample = JSON.parse('{"__proto__":1,"constructor":"value","a/b~":false,"":null}');
    // When inferring properties, then all keys are own properties and the prototype stays unchanged.
    const schema = checkSamples([sample]);
    expect(schema.required).toEqual(Object.keys(sample));
    expect(Object.keys(schema.properties as object)).toEqual(Object.keys(sample));
    expect(Object.getPrototypeOf(schema.properties)).toBe(Object.prototype);
  });

  it('rejects empty input, overflow and excessive work without partial guesses', () => {
    // Given unrepresentable or excessively large observations.
    let deep: JsonValue = null;
    for (let i = 0; i < 100; i++) deep = [deep];
    // When inferring, then the user gets an actionable error.
    expect(() => inferSchema([])).toThrow(/at least one/i);
    expect(() => inferSchema([JSON.parse('1e400')])).toThrow(/finite/i);
    expect(() => inferSchema([deep])).toThrow(/nest/i);
    expect(() => inferSchema([Array(100_001).fill(0)])).toThrow(/values/i);
    const wide = Object.fromEntries(Array.from({ length: 2000 }, (_, i) => ['k' + i, 0]));
    expect(() => inferSchema([wide])).toThrow(/fields/i);
  });
});
