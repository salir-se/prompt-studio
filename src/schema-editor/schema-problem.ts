import { isObject, type Schema, schemaTypes } from './schema-operations';

// Check the structure of editable and imported rules even when examples omit a field.
// Leave extension keywords intact. Studio's validator checks actual data against the schema.
export function schemaProblem(schema: Schema, path = 'Root'): string | null {
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.length || new Set(types).size !== types.length || types.some((type) => !schemaTypes.includes(type))) {
      return `${path} needs a valid type or a list of unique types.`;
    }
  }
  if (
    schema.required !== undefined &&
    (!Array.isArray(schema.required) ||
      schema.required.some((name) => typeof name !== 'string') ||
      new Set(schema.required).size !== schema.required.length)
  ) {
    return `${path} requires a list of unique field names in required.`;
  }
  if (schema.enum !== undefined && (!Array.isArray(schema.enum) || !schema.enum.length)) {
    return `${path} needs a nonempty enum array.`;
  }
  if (
    schema.multipleOf !== undefined &&
    (typeof schema.multipleOf !== 'number' || !Number.isFinite(schema.multipleOf) || schema.multipleOf <= 0)
  ) {
    return `${path} needs a positive number for multipleOf.`;
  }
  for (const [low, high] of [
    ['minimum', 'maximum'],
    ['exclusiveMinimum', 'exclusiveMaximum'],
    ['minLength', 'maxLength'],
    ['minItems', 'maxItems'],
    ['minProperties', 'maxProperties'],
    ['minContains', 'maxContains'],
  ]) {
    const min = schema[low];
    const max = schema[high];
    for (const key of [low, high]) {
      const bound = schema[key];
      if (bound === undefined) continue;
      if (!Number.isFinite(bound)) return `${path} needs a number for ${key}.`;
      if (low !== 'minimum' && low !== 'exclusiveMinimum' && (!Number.isInteger(bound) || Number(bound) < 0)) {
        return `${path} needs a nonnegative integer for ${key}.`;
      }
    }
    if (typeof min === 'number' && typeof max === 'number' && min > max) {
      return `${path} has a ${high} below ${low}.`;
    }
  }
  if (schema.pattern !== undefined) {
    if (typeof schema.pattern !== 'string') return `${path} needs a string pattern.`;
    try {
      new RegExp(schema.pattern, 'u');
    } catch {
      return `${path} has an invalid regular expression in pattern.`;
    }
  }
  for (const key of ['$ref', '$id', '$schema', 'description', 'title', 'format']) {
    if (schema[key] !== undefined && typeof schema[key] !== 'string') return `${path} needs a string for ${key}.`;
  }
  if (schema.uniqueItems !== undefined && typeof schema.uniqueItems !== 'boolean') {
    return `${path} needs a boolean for uniqueItems.`;
  }

  function child(field: unknown, key: string): string | null {
    if (typeof field === 'boolean') return null;
    const location = `${path}.${key}`;
    return isObject(field) ? schemaProblem(field, location) : `${location} needs a schema.`;
  }
  for (const key of ['properties', 'patternProperties', '$defs', 'dependentSchemas']) {
    const fields = schema[key];
    if (fields === undefined) continue;
    if (!isObject(fields)) return `${path} needs an object for ${key}.`;
    for (const [name, field] of Object.entries(fields)) {
      const problem = child(field, key === 'properties' ? name : key + '.' + name);
      if (problem) return problem;
    }
  }
  for (const key of [
    'items',
    'additionalProperties',
    'unevaluatedProperties',
    'propertyNames',
    'contains',
    'unevaluatedItems',
    'not',
    'if',
    'then',
    'else',
  ]) {
    if (schema[key] === undefined) continue;
    const problem = child(schema[key], key);
    if (problem) return problem;
  }
  for (const key of ['anyOf', 'oneOf', 'allOf', 'prefixItems']) {
    const options = schema[key];
    if (options === undefined) continue;
    if (!Array.isArray(options) || !options.length) return `${path} needs a nonempty array for ${key}.`;
    for (const [index, option] of options.entries()) {
      const problem = child(option, `${key}[${index}]`);
      if (problem) return problem;
    }
  }
  return null;
}
