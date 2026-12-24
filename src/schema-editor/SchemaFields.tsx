import { useLayoutEffect, useRef, useState } from 'react';
import { CHECK, FieldConstraints, INPUT } from './FieldConstraints';
import { SchemaCanvas } from './SchemaCanvas';
import { SchemaTree } from './SchemaTree';
import {
  addField,
  childrenOf,
  fieldType,
  isNullable,
  isRequired,
  removeField,
  renameField,
  type Schema,
  schemaAt,
  type SchemaPath,
  schemaTypes,
  setFieldType,
  setNullable,
  setRequired,
  updateField,
} from './schema-operations';

type InvalidEdit = { field: 'name' | 'enum'; value: string; message: string };

function initialPath(schema: Schema): SchemaPath {
  const first = childrenOf(schema)[0];
  return typeof first === 'string' ? [first] : [];
}

export function SchemaFields({
  schema,
  canvas,
  children,
  onChange,
  onError,
}: {
  schema: Schema;
  canvas?: { axis: 'Input' | 'Output'; problem?: string | null };
  children?: (selection: SchemaPath) => React.ReactNode;
  onChange: (schema: Schema) => void;
  onError: (message: string | null) => void;
}) {
  const [selected, select] = useState<SchemaPath>(() => initialPath(schema));
  // The complete-design JSON editor can replace an ancestor of the selected field.
  const path = selected.every((part, depth) => {
    const ancestor = schemaAt(schema, selected.slice(0, depth));
    return ancestor && childrenOf(ancestor).includes(part);
  })
    ? selected
    : initialPath(schema);
  const [invalid, setInvalid] = useState<InvalidEdit>();
  const nameInput = useRef<HTMLInputElement>(null);
  const focusNewName = useRef(false);
  useLayoutEffect(() => {
    if (focusNewName.current) {
      nameInput.current?.focus();
      nameInput.current?.select();
      focusNewName.current = false;
    }
  }, [selected]);

  const node = schemaAt(schema, path);
  const key = path.at(-1);
  const type = node ? fieldType(node) : 'unknown';
  const property = typeof key === 'string';
  const parent = path.slice(0, -1);
  const container = type === 'object' ? path : parent;
  const object = schemaAt(schema, container);

  function report(edit?: InvalidEdit) {
    setInvalid(edit);
    onError(edit?.message ?? null);
  }
  function add() {
    if (!object) return;
    const siblings = new Set(childrenOf(object));
    let name = 'field';
    for (let i = 2; siblings.has(name); i++) name = 'field' + i;
    const next = addField(schema, container, name);
    if (next === schema) return;
    onChange(next);
    focusNewName.current = true;
    select([...container, name]);
  }
  function rename(name: string) {
    const next = renameField(schema, path, name);
    if (next === schema && name !== key) {
      report({
        field: 'name',
        value: name,
        message: name.trim() ? 'A field with this name already exists.' : 'Enter a field name.',
      });
      return;
    }
    report();
    if (next !== schema) {
      onChange(next);
      select([...parent, name]);
    }
  }

  const addButton = object && fieldType(object) === 'object' && (
    <button
      type="button"
      aria-label="Add field"
      disabled={!!invalid}
      onClick={add}
      className={
        canvas
          ? 'flex max-w-full items-center gap-1 rounded-md border border-input px-2 py-1 font-medium hover:bg-muted'
          : 'mt-1 flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-input px-2 py-1.5 font-medium hover:bg-card'
      }
    >
      <span aria-hidden="true" className="text-base leading-none">
        +
      </span>
      <span className="truncate">Add field{container.length ? ' to ' + (container.at(-1) ?? 'Items') : ''}</span>
    </button>
  );
  const inspector = (
    <div className="min-w-0 space-y-2 bg-card p-3">
      <div
        className={property && type !== 'unknown' ? 'grid gap-2 @[460px]:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]' : ''}
      >
        {property && (
          <label className="grid gap-1">
            Field name
            <input
              ref={nameInput}
              className={INPUT + ' font-mono'}
              aria-invalid={invalid?.field === 'name'}
              disabled={invalid?.field === 'enum'}
              value={invalid?.field === 'name' ? invalid.value : key}
              onChange={({ target }) => rename(target.value)}
            />
          </label>
        )}
        {node && type !== 'unknown' && (
          <label className="grid gap-1">
            Type
            <select
              className={INPUT}
              value={node.type === undefined ? 'any' : type}
              disabled={!!invalid}
              onChange={({ target }) => onChange(setFieldType(schema, path, target.value))}
            >
              <option value="any">Unspecified</option>
              {schemaTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {node && type !== 'unknown' ? (
        <>
          {(property || (node.type !== undefined && type !== 'null')) && (
            <div className="flex flex-wrap gap-x-4">
              {property && (
                <label className={CHECK}>
                  <input
                    type="checkbox"
                    checked={isRequired(schema, path)}
                    onChange={({ target }) => onChange(setRequired(schema, path, target.checked))}
                  />
                  Required
                </label>
              )}
              {node.type !== undefined && type !== 'null' && (
                <label className={CHECK}>
                  <input
                    type="checkbox"
                    checked={isNullable(node)}
                    onChange={({ target }) => onChange(setNullable(schema, path, target.checked))}
                  />
                  Allow null
                </label>
              )}
            </div>
          )}
          <label className="grid gap-1">
            Description
            <textarea
              rows={1}
              className={INPUT}
              value={typeof node.description === 'string' ? node.description : ''}
              placeholder="Optional"
              onChange={({ target }) => onChange(updateField(schema, path, { description: target.value || undefined }))}
            />
          </label>
          <fieldset disabled={invalid?.field === 'name'} className="min-w-0 space-y-2">
            <FieldConstraints
              node={node}
              type={type}
              patch={(values) => onChange(updateField(schema, path, values))}
              invalidEnum={invalid?.field === 'enum' ? invalid.value : undefined}
              onEnumError={(value) =>
                report(
                  value === undefined
                    ? undefined
                    : { field: 'enum', value, message: 'Enter one distinct, non-empty value per line.' },
                )
              }
            />
          </fieldset>
        </>
      ) : (
        <p className="text-muted-foreground">Edit this schema in JSON to keep its advanced rules intact.</p>
      )}
      {invalid && (
        <p role="alert" className="text-destructive">
          {invalid.message}{' '}
          <button type="button" className="underline" onClick={() => report()}>
            Revert
          </button>
        </p>
      )}
      {property && (
        <button
          type="button"
          disabled={!!invalid}
          className="rounded px-1 py-1 text-destructive hover:underline"
          onClick={() => {
            onChange(removeField(schema, path));
            select(parent);
          }}
        >
          Delete field
        </button>
      )}
    </div>
  );
  if (canvas) {
    return (
      <SchemaCanvas
        {...canvas}
        schema={schema}
        selected={path}
        onSelect={select}
        disabled={!!invalid}
        addButton={addButton}
        inspector={inspector}
        examples={children?.(path)}
      />
    );
  }
  return (
    <>
      <div className="grid min-w-0 text-xs @[460px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <fieldset
          disabled={!!invalid}
          className="min-w-0 rounded-none! border-b border-border bg-muted/35 p-2 @[460px]:border-r @[460px]:border-b-0"
        >
          <SchemaTree schema={schema} selected={path} onSelect={select} />
          {addButton}
        </fieldset>
        {inspector}
      </div>
      {children?.(path)}
    </>
  );
}
