import { Button } from '@prompt-studio/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@prompt-studio/ui/dialog';
import { useEffect, useState } from 'react';
import { effectScope } from '../prompt-repo/context-graph';
import { isContextPath, isHostEffect, type FileEffect } from '../prompt-repo/project-definitions';
import { studioJson, type WorkspaceProject } from '../prompt-repo/prompt-repo-client';

const kinds = {
  configuration: 'Configuration',
  discovery: 'Discovery',
  execution: 'Execution',
  metadata: 'Metadata in context',
  'full-text': 'Full text in context',
  output: 'Returned output',
} satisfies Record<FileEffect['kind'], string>;

const control = 'mt-1 h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm font-normal';

// The local-only path endpoint verifies declared sources. Retain only the logical names here.
export function useVerifiedSources(project: WorkspaceProject, referenced: Set<string>) {
  const { projectId, revision, documents, definitions } = project;
  const ids = documents
    .filter(
      ({ id }) =>
        definitions.documentSources &&
        Object.hasOwn(definitions.documentSources, id) &&
        definitions.documentSources[id].some((path) => referenced.has(path)),
    )
    .map((doc) => doc.id)
    .join(',');
  const [verified, setVerified] = useState(new Set<string>());
  useEffect(() => {
    let current = true;
    async function check() {
      const paths = new Set<string>();
      for (const id of ids.split(',').filter(Boolean)) {
        if (!current) return;
        const query = new URLSearchParams({ projectId, revision: String(revision), id });
        try {
          const result = await studioJson<{ paths: Record<string, string> }>(
            '/__studio/prompt-repo/source-paths?' + query,
          );
          for (const name of Object.keys(result.paths)) paths.add(name);
        } catch {
          // A declared reference remains usable when local verification is unavailable.
        }
      }
      if (current) setVerified(paths);
    }
    void check();
    return () => {
      current = false;
    };
  }, [projectId, revision, ids]);
  return verified;
}

export function EffectDialog({
  project,
  initial,
  onSave,
  onClose,
}: {
  project: WorkspaceProject;
  initial?: FileEffect;
  onSave: (effect: FileEffect) => void;
  onClose: () => void;
}) {
  const files = [
    ...new Set([
      ...(project.files ?? []),
      ...project.documents.map((doc) => doc.path),
      ...Object.values(project.definitions.documentSources ?? {}).flat(),
    ]),
  ]
    .filter(isContextPath)
    .sort();
  const [custom, setCustom] = useState((!!initial && !files.includes(initial.path)) || !files.length);
  const [file, setFile] = useState(initial?.path ?? '');
  const [kind, setKind] = useState<FileEffect['kind']>(initial?.kind ?? 'configuration');
  const [delegated, setDelegated] = useState(!!initial?.agent);
  const host = isHostEffect(kind);
  const [error, setError] = useState('');
  function submit(form: HTMLFormElement) {
    if (!isContextPath(file)) {
      setError('Use a relative path inside the project, outside .git and .prompt-studio.');
      return;
    }
    const data = new FormData(form);
    const text = (key: string) => String(data.get(key) ?? '').trim();
    if (
      !text('profile') ||
      !text('trigger') ||
      (delegated && !host && !text('agent')) ||
      (kind === 'output' && !text('output'))
    ) {
      setError('Fill in the required labels.');
      return;
    }
    onSave({
      path: file,
      kind,
      profile: text('profile'),
      trigger: text('trigger'),
      ...(!host && delegated && { agent: text('agent') }),
      ...(kind === 'output' && { output: text('output') }),
      ...(text('run') && { observedRun: text('run') }),
      ...(data.has('disabled') && { disabled: true }),
    });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent nativeScroll className="studio sm:max-w-lg">
        <div>
          <DialogTitle>{initial ? 'Edit file effect' : 'Add file effect'}</DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            Record one use of a file. Studio stores labels only. It never reads or runs the file for this step.
          </DialogDescription>
        </div>
        <form
          className="grid min-w-0 gap-3 text-xs font-medium"
          onSubmit={(event) => {
            event.preventDefault();
            submit(event.currentTarget);
          }}
        >
          <label className="min-w-0">
            File
            <select
              required
              aria-label="Effect file"
              className={control}
              value={custom ? ':custom' : file}
              onChange={(event) => {
                const value = event.target.value;
                setCustom(value === ':custom');
                setFile(value === ':custom' ? '' : value);
                setError('');
              }}
            >
              <option disabled value="">
                Choose a file
              </option>
              <option value=":custom">Enter a relative path…</option>
              {files.map((path) => (
                <option key={path} value={path}>
                  {path}
                </option>
              ))}
            </select>
          </label>
          {custom && (
            <label>
              Relative path
              <input
                required
                value={file}
                onChange={(e) => {
                  setError('');
                  setFile(e.target.value);
                }}
                className={control}
                placeholder="generated/result.json"
              />
            </label>
          )}
          <label>
            Effect
            <select
              className={control}
              aria-label="Effect type"
              value={kind}
              onChange={(event) => setKind(event.target.value as FileEffect['kind'])}
            >
              {Object.entries(kinds).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {host ? (
            <p className="text-muted-foreground">Host only · No text enters the model.</p>
          ) : (
            <label>
              Context
              <select
                className={control}
                aria-label="Target context"
                value={delegated ? 'agent' : 'parent'}
                onChange={(event) => setDelegated(event.target.value === 'agent')}
              >
                <option value="parent">Parent</option>
                <option value="agent">Delegated agent</option>
              </select>
            </label>
          )}
          {!host && delegated && (
            <label>
              Agent name
              <input className={control} name="agent" defaultValue={initial?.agent} required />
            </label>
          )}
          {kind === 'output' && (
            <label>
              Result field
              <input
                className={control}
                name="output"
                defaultValue={initial?.output}
                placeholder="Field name only, e.g. summary"
                required
              />
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label>
              Profile
              <input className={control} name="profile" defaultValue={initial?.profile ?? 'Default'} required />
            </label>
            <label>
              Trigger
              <input className={control} name="trigger" defaultValue={initial?.trigger ?? 'Startup'} required />
            </label>
          </div>
          <label>
            Observed run ID (optional)
            <input
              className={control}
              name="run"
              defaultValue={initial?.observedRun}
              placeholder="Only if verified in a run"
            />
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="disabled" defaultChecked={initial?.disabled} />
            Disabled in this profile
          </label>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">{initial ? 'Update step' : 'Add to sequence'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EffectCard({
  effect,
  availability,
  onEdit,
  disabled,
}: {
  effect: FileEffect;
  availability?: 'In local copy' | 'Verified in checkout';
  onEdit: () => void;
  disabled: boolean;
}) {
  const scope = effectScope(effect);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onEdit}
      aria-label={'Edit ' + kinds[effect.kind] + ' for ' + effect.path}
      className="grid min-w-0 flex-1 gap-1 text-left text-xs [overflow-wrap:anywhere] hover:underline"
    >
      <strong>
        {kinds[effect.kind]}
        {effect.output && ' · ' + effect.output}
      </strong>
      <code className="text-[11px]">{effect.path}</code>
      <span>
        {scope}
        {effect.agent && ' · ' + effect.agent}
        {(scope === 'Host' || scope === 'Disabled') && ' · No model text'}
      </span>
      <span>
        {effect.profile} · {effect.trigger}
      </span>
      <span className="text-muted-foreground">
        {availability ?? (effect.observedRun ? 'Outside local copy' : 'Declared only')}
        {effect.observedRun && ' · Observed in ' + effect.observedRun}
      </span>
    </button>
  );
}
