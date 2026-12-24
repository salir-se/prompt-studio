import { describe, expect, it } from 'vitest';
import { schemaProblem } from './schema-problem';

describe('schema editor constraints', () => {
  it.each([
    [{ type: 'string', minLength: -1 }, 'minLength'],
    [{ type: 'array', maxItems: 1.2 }, 'maxItems'],
    [{ type: 'integer', minimum: 4, maximum: 2 }, 'maximum'],
    [{ type: 'string', pattern: '[' }, 'pattern'],
    [{ type: 'bool' }, 'type'],
    [{ required: 'id' }, 'required'],
  ])('reports %j even if no example exercises the nested field', (schema, keyword) => {
    // Given: an optional array that the example may omit.
    const root = { type: 'object', properties: { customers: { type: 'array', items: schema } } };
    // When: checking the edited rules, then the error leads back to the affected path.
    expect(schemaProblem(root)).toMatch(new RegExp('customers.*items.*' + keyword, 'i'));
  });

  it('leaves advanced and boolean schemas intact', () => {
    // Given: rules outside the inspector.
    const schema = {
      propertyNames: { pattern: '^[a-z]' },
      type: ['object', 'null'],
      properties: { disabled: false, user: { $ref: '#/$defs/User' } },
      additionalProperties: { type: 'string' },
    };
    // When: checking common constraints, then only supported rules are inspected.
    expect(schemaProblem(schema)).toBeNull();
  });
});
