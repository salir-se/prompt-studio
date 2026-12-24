import { isNullable, type Schema } from './schema-operations';

export const INPUT =
  'w-full min-w-0 rounded-md border border-input bg-card px-2 py-1.5 text-xs aria-invalid:border-destructive';
export const CHECK = 'flex min-h-7 cursor-pointer items-center gap-1.5 accent-primary';

type Bound = [string, string, string, string];
const LENGTHS: Bound = ['minLength', 'Min length', 'maxLength', 'Max length'];
const ITEMS: Bound = ['minItems', 'Min items', 'maxItems', 'Max items'];
const NUMBERS: Bound = ['minimum', 'Minimum', 'maximum', 'Maximum'];

export function FieldConstraints({
  node,
  type,
  patch,
  invalidEnum,
  onEnumError,
}: {
  node: Schema;
  type: string;
  patch: (values: Schema) => void;
  invalidEnum?: string;
  onEnumError: (value: string | undefined) => void;
}) {
  const bounds =
    type === 'string' ? LENGTHS : type === 'array' ? ITEMS : type === 'number' || type === 'integer' ? NUMBERS : null;
  const allowed = node.enum;
  const strings = Array.isArray(allowed) ? allowed.filter((value) => value !== null) : [];
  const editableEnum =
    ['string', 'enum', 'any'].includes(type) &&
    (allowed === undefined ||
      (Array.isArray(allowed) &&
        strings.length > 0 &&
        strings.every((value) => typeof value === 'string' && value !== '' && !/[\r\n]/.test(value))));

  function bound(key: string, label: string) {
    return (
      <label className="grid min-w-0 gap-1">
        {label}
        <input
          type="number"
          className={INPUT}
          min={bounds === NUMBERS ? undefined : 0}
          step={bounds === NUMBERS ? 'any' : 1}
          value={typeof node[key] === 'number' ? node[key] : ''}
          placeholder="None"
          onChange={({ target }) => patch({ [key]: target.value === '' ? undefined : target.valueAsNumber })}
        />
      </label>
    );
  }
  function editEnum(value: string) {
    const values = value ? value.split('\n') : [];
    if (values.includes('') || new Set(values).size !== values.length) {
      onEnumError(value);
      return;
    }
    onEnumError(undefined);
    const keepNull = (Array.isArray(allowed) && allowed.includes(null)) || isNullable(node);
    patch({ enum: values.length === 0 ? undefined : keepNull ? [...values, null] : values });
  }
  return (
    <>
      {bounds && (
        <div className="grid grid-cols-2 gap-2">
          {bound(bounds[0], bounds[1])}
          {bound(bounds[2], bounds[3])}
        </div>
      )}
      {type === 'string' && (
        <label className="grid gap-1">
          Pattern
          <input
            className={INPUT + ' font-mono'}
            value={typeof node.pattern === 'string' ? node.pattern : ''}
            placeholder="Regular expression"
            onChange={({ target }) => patch({ pattern: target.value || undefined })}
          />
        </label>
      )}
      {type === 'array' && (
        <label className={CHECK}>
          <input
            type="checkbox"
            checked={node.uniqueItems === true}
            onChange={({ target }) => patch({ uniqueItems: target.checked || undefined })}
          />
          Unique items
        </label>
      )}
      {type === 'object' && typeof node.additionalProperties !== 'object' && (
        <label className={CHECK}>
          <input
            type="checkbox"
            checked={node.additionalProperties !== false}
            onChange={({ target }) => patch({ additionalProperties: target.checked ? undefined : false })}
          />
          Allow extra properties
        </label>
      )}
      {editableEnum ? (
        <details open={allowed !== undefined}>
          <summary className="cursor-pointer py-1">Allowed values</summary>
          <textarea
            aria-label="Allowed values"
            className={INPUT + ' mt-1 font-mono'}
            aria-invalid={invalidEnum !== undefined}
            rows={Math.min(5, Math.max(2, strings.length))}
            value={invalidEnum ?? strings.join('\n')}
            placeholder="One string per line"
            onChange={({ target }) => editEnum(target.value)}
          />
        </details>
      ) : (
        allowed !== undefined && <p className="text-muted-foreground">Edit these enum values in JSON.</p>
      )}
    </>
  );
}
