import { describe, expect, it } from 'vitest';
import { previewSchema } from './schema-transfer';

describe('schema transfer', () => {
  it('distinguishes an array from an array of independent samples', () => {
    // Given one JSON document that can describe either input.
    const data = '[{"count":3,"tag":"blue"},{"count":4}]';
    // When the author explicitly chooses multiple samples, then only common fields are required.
    const multiple = previewSchema('infer', data, true);
    expect(multiple.schema).toEqual({
      type: 'object',
      properties: { count: { type: 'integer' }, tag: { type: 'string' } },
      required: ['count'],
    });
    expect(multiple.samples).toEqual(JSON.parse(data));
    expect(previewSchema('infer', data).schema).toEqual({ type: 'array', items: multiple.schema });
    expect(() => previewSchema('infer', '{}', true)).toThrow(/array/i);
    expect(() => previewSchema('infer', '[]', true)).toThrow(/sample/i);
  });

  it('preserves metadata, extensions, pointers and boolean subschemas on import', () => {
    // Given a schema with keywords not editable in Fields.
    const schema = {
      $id: 'urn:example',
      $defs: { fee: { type: 'number' } },
      properties: { invalid: false, fee: { $ref: '#/$defs/fee' } },
      'x-team': 'Support',
    };
    // When the schema comes from a UTF-8 file, then the original structure survives.
    expect(previewSchema('import', '\ufeff' + JSON.stringify(schema))).toEqual({ schema });
  });

  it.each([
    '{',
    'null',
    'false',
    '[]',
    '{"type":"oops"}',
    '{"type":"number","maximum":1e400}',
    '{"type":"object","properties":{"name":{"type":"string","pattern":"["}}}',
    '{"additionalProperties":2}',
    '{"anyOf":[{"type":"bool"}]}',
    '{"$ref":32}',
    '{"format":"prompt-studio-tools@1","tools":[]}',
    '{"format":"prompt-studio-project-files@1","name":"support","files":[]}',
    '{"format":"prompt-studio-project@1","name":"support","tools":[],"variables":[]}',
    '{"format":"salir-prompt-design@1","input":{},"output":{}}',
    '{"name":"lookup","mcp":{"serverId":"local","toolName":"lookup"}}',
    '{"type":"number","multipleOf":0}',
    '{"type":"object","minProperties":-1}',
    '{"type":"array","maxContains":"5"}',
  ])('rejects invalid import %s', (value) => {
    // Given malformed data or the wrong file format, when previewing, then no partial schema is returned.
    expect(() => previewSchema('import', value)).toThrow();
  });
});
