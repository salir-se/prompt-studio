import { describe, expect, it } from 'vitest';
import {
  addField,
  childrenOf,
  fieldType,
  isNullable,
  isRequired,
  removeField,
  renameField,
  schemaAt,
  setFieldType,
  setNullable,
  setRequired,
  updateField,
} from './schema-operations';

describe('JSON schema field operations', () => {
  it('changes one nested constraint without rewriting the surrounding schema', () => {
    // Given: the array item has a nullable string, plus rules outside the visual editor.
    const field = { type: ['null', 'string'], minLength: 2, pattern: '^ORD-', 'x-ui': 'inline' };
    const items = { type: 'object', properties: { 'a/b': field }, propertyNames: { minLength: 1 } };
    const root = { type: 'array', items, $id: 'https://example.org/orders', $defs: { id: false } };
    // When: the minimum changes and the pattern is cleared.
    const next = updateField(root, [null, 'a/b'], { minLength: 4, pattern: undefined });
    // Then: null stays first and untouched branches retain their value.
    expect(next).toStrictEqual({
      ...root,
      items: { ...items, properties: { 'a/b': { type: ['null', 'string'], minLength: 4, 'x-ui': 'inline' } } },
    });
    expect(schemaAt(root, [null, 'a/b'])).toEqual({ ...field, minLength: 2, pattern: '^ORD-' });
    expect(next.$defs).toBe(root.$defs);
  });

  it('keeps array items virtual until the first edit and maintains required names', () => {
    // Given: an array without an items rule.
    const root = { type: 'array' };
    expect(childrenOf(root)).toEqual([null]);
    expect(schemaAt(root, [null])).toEqual({});
    expect(root).toEqual({ type: 'array' });
    // When: the author adds a property whose name has special meaning to JavaScript.
    const item = setFieldType(root, [null], 'object');
    const named = addField(addField(item, [null], '__proto__'), [null], 'constructor');
    const required = setRequired(named, [null, '__proto__'], true);
    const renamed = renameField(required, [null, '__proto__'], 'label');
    // Then: only own properties are accessed, order and required flags survive, and delete cleans up.
    expect(schemaAt(item, [null, 'constructor'])).toBeUndefined();
    expect(schemaAt(named, [null, '__proto__'])).toEqual({ type: 'string' });
    expect(isRequired(required, [null, '__proto__'])).toBe(true);
    expect(isRequired(renamed, [null, 'label'])).toBe(true);
    expect(childrenOf(schemaAt(renamed, [null])!)).toEqual(['label', 'constructor']);
    expect(removeField(renamed, [null, 'label'])).toEqual({
      type: 'array',
      items: { type: 'object', properties: { constructor: { type: 'string' } } },
    });
  });

  it('keeps required and nullable independent and synchronizes a typed enum', () => {
    // Given: two required properties, one of which allows null.
    const state = { type: ['string', 'null'], enum: ['active', null] };
    const root = { type: 'object', required: ['id', 'state'], properties: { state } };
    // When: the property becomes optional, then disallows null.
    const optional = setRequired(root, ['state'], false);
    const strict = setNullable(optional, ['state'], false);
    // Then: the required list and enum reflect only the requested changes.
    expect(isNullable(schemaAt(optional, ['state'])!)).toBe(true);
    expect(strict.required).toEqual(['id']);
    expect(schemaAt(strict, ['state'])).toEqual({ type: 'string', enum: ['active'] });
    expect(setNullable(strict, ['state'], true)).toEqual(optional);
  });

  it('protects collisions, boolean schemas and unsupported types', () => {
    // Given: advanced keywords and one ordinary property.
    const root = { properties: { a: { type: 'integer' }, b: false, c: { $ref: '#/$defs/t' } } };
    // When: the tree inspects this object and invalid edits are attempted.
    expect(childrenOf(root)).toEqual(['a', 'b', 'c']);
    expect(schemaAt(root, ['b'])).toBeUndefined();
    expect(fieldType(schemaAt(root, ['c'])!)).toBe('unknown');
    expect(fieldType({ type: ['string', 'number'] })).toBe('unknown');
    expect(fieldType({ enum: ['foo'] })).toBe('enum');
    expect(fieldType({})).toBe('any');
    // Then: no data is silently overwritten.
    expect(addField(root, [], 'b')).toBe(root);
    expect(renameField(root, ['a'], 'b')).toBe(root);
    expect(removeField(root, [])).toBe(root);
    expect(updateField(root, ['b'], { type: 'string' })).toBe(root);
    expect(setFieldType(root, ['c'], 'object')).toBe(root);
    expect(updateField(root, ['missing'], { type: 'string' })).toBe(root);
  });
});
