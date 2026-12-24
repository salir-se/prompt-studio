import { useState } from 'react';
import { downloadProjectJson } from '../prompt-repo/project-download';
import type { Schema } from './schema-operations';

export function ExportSchemaButton({
  schema,
  filename,
  disabled,
}: {
  schema: Schema;
  filename: string;
  disabled?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  function download() {
    setFailed(false);
    try {
      downloadProjectJson(schema, filename.replace(/[^\w.-]/g, '_'));
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <button
        type="button"
        className="rounded px-2 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
        onClick={download}
        disabled={disabled}
      >
        Export schema
      </button>
      {failed && (
        <span role="alert" className="text-xs text-destructive">
          Could not download the schema. Try again.
        </span>
      )}
    </>
  );
}
