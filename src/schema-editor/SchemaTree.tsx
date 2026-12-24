import {
  childrenOf,
  fieldType,
  isNullable,
  isRequired,
  type Schema,
  type SchemaPath,
  schemaAt,
} from './schema-operations';

export function SchemaTree({
  schema,
  selected,
  onSelect,
}: {
  schema: Schema;
  selected: SchemaPath;
  onSelect: (path: SchemaPath) => void;
}) {
  function branch(path: SchemaPath): React.JSX.Element {
    const node = schemaAt(schema, path);
    const key = path.at(-1);
    const isRoot = key === undefined;
    const label = isRoot ? 'Root' : key === null ? 'Items' : key || '""';
    const type = node ? fieldType(node) : 'unknown';
    const children = node ? childrenOf(node) : [];
    const required = isRequired(schema, path);
    const active = selected.length === path.length && path.every((part, index) => selected[index] === part);
    return (
      <li key={JSON.stringify(path)}>
        <button
          type="button"
          aria-label={isRoot ? 'Root' : key === null ? 'Edit array items' : `Edit ${label}`}
          aria-pressed={active}
          className="group flex w-full flex-wrap items-baseline justify-between gap-x-1.5 rounded-md px-2 py-2 text-left hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          onClick={() => onSelect(path)}
        >
          <span className={isRoot ? 'font-semibold' : 'font-mono [overflow-wrap:anywhere]'}>
            {isRoot && (
              <span aria-hidden="true" className="mr-1.5 font-mono">
                {'{}'}
              </span>
            )}
            {label}
            {required && (
              <span aria-hidden="true" className="ml-0.5">
                *
              </span>
            )}
          </span>
          <span className="font-mono text-[11px] text-muted-foreground group-aria-pressed:text-primary-foreground">
            {type === 'unknown' ? 'JSON' : type}
            {node && isNullable(node) && ' | null'}
          </span>
        </button>
        {children.length > 0 && (
          <ul className={path.length < 5 ? 'ml-3 border-l border-border pl-1.5' : ''}>
            {children.map((child) => branch([...path, child]))}
          </ul>
        )}
      </li>
    );
  }
  return (
    <ul aria-label="Schema fields" className="max-h-80 overflow-y-auto p-1">
      {branch([])}
    </ul>
  );
}
