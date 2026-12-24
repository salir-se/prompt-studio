/** Keep the author's schema intact. A path segment is a property name, or null for array items. */
export type Schema = Record<string, unknown>;
export type SchemaPath = readonly (string | null)[];

export const schemaTypes = ['object', 'array', 'string', 'number', 'integer', 'boolean', 'null'];
const complex = ['$ref', '$dynamicRef', 'anyOf', 'oneOf', 'allOf', 'not', 'if', 'const'];

export function isObject(value: unknown): value is Schema {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function fieldType(schema: Schema): string {
  if (complex.some((key) => Object.hasOwn(schema, key))) return 'unknown';
  const { type } = schema;
  if (type === undefined) {
    if (schema.enum !== undefined) return 'enum';
    if (isObject(schema.properties)) return 'object';
    if (schema.items !== undefined) return 'array';
    return 'any';
  }
  const list = Array.isArray(type) ? type : [type];
  if (!list.length || list.some((t) => !schemaTypes.includes(t))) return 'unknown';
  if (list.length === 1) return list[0];
  return list.length === 2 && list.includes('null') ? (list.find((t) => t !== 'null') ?? 'unknown') : 'unknown';
}

export function isNullable(schema: Schema): boolean {
  return Array.isArray(schema.type) && schema.type.includes('null');
}

export function childrenOf(schema: Schema): SchemaPath {
  const type = fieldType(schema);
  if (type === 'array') return [null];
  return type === 'object' && isObject(schema.properties) ? Object.keys(schema.properties) : [];
}

function child(schema: Schema, key: string | null): Schema | undefined {
  if (key === null) {
    if (fieldType(schema) !== 'array') return undefined;
    // Omitted items behaves like an empty schema. Materialize it only when edited.
    return schema.items === undefined ? {} : isObject(schema.items) ? schema.items : undefined;
  }
  const props = schema.properties;
  if (!isObject(props) || !Object.hasOwn(props, key)) return undefined;
  return isObject(props[key]) ? props[key] : undefined;
}

export function schemaAt(root: Schema, path: SchemaPath): Schema | undefined {
  let node: Schema | undefined = root;
  for (const key of path) {
    node = child(node, key);
    if (!node) return undefined;
  }
  return node;
}

/** Copy only the edited branch. An undefined patch value clears a keyword. */
export function updateField(root: Schema, path: SchemaPath, patch: Schema): Schema {
  if (!path.length) {
    const updated = { ...root, ...patch };
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) delete updated[key];
    }
    return updated;
  }
  const [key, ...rest] = path;
  const current = child(root, key);
  if (!current) return root;
  const next = updateField(current, rest, patch);
  if (next === current) return root;
  return key === null
    ? { ...root, items: next }
    : { ...root, properties: { ...(root.properties as Schema), [key]: next } };
}

export function setFieldType(root: Schema, path: SchemaPath, type: string): Schema {
  const node = schemaAt(root, path);
  if (!node || fieldType(node) === 'unknown' || (!schemaTypes.includes(type) && type !== 'any')) return root;
  // Keep constraints for other types, including any nested fields, even when temporarily inapplicable.
  const next = type !== 'null' && isNullable(node) ? [type, 'null'] : type;
  return updateField(root, path, { type: type === 'any' ? undefined : next });
}

export function setNullable(root: Schema, path: SchemaPath, nullable: boolean): Schema {
  const node = schemaAt(root, path);
  if (!node || node.type === undefined || nullable === isNullable(node)) return root;
  const type = fieldType(node);
  if (!schemaTypes.includes(type) || type === 'null') return root;
  const patch: Schema = { type: nullable ? [type, 'null'] : type };
  if (Array.isArray(node.enum)) {
    const values = node.enum.filter((v) => v !== null);
    if (!nullable && !values.length) return root;
    patch.enum = nullable ? [...values, null] : values;
  }
  return updateField(root, path, patch);
}

export function isRequired(root: Schema, path: SchemaPath): boolean {
  const key = path.at(-1);
  if (typeof key !== 'string') return false;
  const required = schemaAt(root, path.slice(0, -1))?.required;
  return Array.isArray(required) && required.includes(key);
}

export function setRequired(root: Schema, path: SchemaPath, required: boolean): Schema {
  const key = path.at(-1);
  const parent = path.slice(0, -1);
  const node = schemaAt(root, parent);
  if (typeof key !== 'string' || !node || !child(node, key) || required === isRequired(root, path)) return root;
  const names = node.required ?? [];
  if (!Array.isArray(names)) return root;
  const next = required ? [...names, key] : names.filter((name) => name !== key);
  return updateField(root, parent, { required: next.length ? next : undefined });
}

export function addField(root: Schema, parent: SchemaPath, name: string): Schema {
  const node = schemaAt(root, parent);
  if (!node || fieldType(node) !== 'object' || !name.trim()) return root;
  const props = node.properties === undefined ? {} : node.properties;
  if (!isObject(props) || Object.hasOwn(props, name)) return root;
  return updateField(root, parent, { properties: { ...props, [name]: { type: 'string' } } });
}

export function renameField(root: Schema, path: SchemaPath, name: string): Schema {
  return name.trim() ? changeName(root, path, name) : root;
}

export function removeField(root: Schema, path: SchemaPath): Schema {
  return changeName(root, path, null);
}

function changeName(root: Schema, path: SchemaPath, replacement: string | null): Schema {
  const key = path.at(-1);
  const parent = path.slice(0, -1);
  const node = schemaAt(root, parent);
  const props = node?.properties;
  if (!node || typeof key !== 'string' || !isObject(props) || !Object.hasOwn(props, key)) return root;
  if (replacement !== null && Object.hasOwn(props, replacement)) return root;
  const entries = Object.entries(props)
    .filter(([name]) => name !== key || replacement !== null)
    .map(([name, value]) => [name === key ? replacement : name, value]);
  const patch: Schema = { properties: Object.fromEntries(entries) };
  if (Array.isArray(node.required) && node.required.includes(key)) {
    const names = node.required.filter((name) => name !== replacement && (name !== key || replacement !== null));
    patch.required = names.length ? names.map((name) => (name === key ? replacement : name)) : undefined;
  }
  return updateField(root, parent, patch);
}
