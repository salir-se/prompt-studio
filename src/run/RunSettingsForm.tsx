import { Button } from '@prompt-studio/ui/button';
import { Input } from '@prompt-studio/ui/input';
import { Label } from '@prompt-studio/ui/label';
import { useEffect, useId, useState } from 'react';
import { ModelFields } from './RunFields';
import type { RunProvider, RunSettings } from './contracts';
import { runPost } from './run-client';

export function RunSettingsForm({
  settings,
  savedKey,
  busy,
  onSave,
  onDirtyChange,
}: {
  settings: RunSettings;
  savedKey?: (provider: RunProvider, id: string) => string | undefined;
  busy: boolean;
  onSave: (value: Omit<RunSettings, 'skills' | 'connected'> & { apiKey?: string }) => Promise<boolean>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [value, setValue] = useState(() => ({
    skillsFolder: settings.skillsFolder,
    provider: settings.provider,
    model: settings.model,
    baseUrl: settings.baseUrl,
  }));
  const [apiKey, setApiKey] = useState('');
  const keyId = useId();
  const [visible, setVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<{ ok: boolean; message: string }>();
  const preview = settings.keyPreviews?.[value.provider];
  const current = preview?.baseUrl === value.baseUrl.trim() ? preview : undefined;
  const revealable = current && savedKey?.(value.provider, current.id);
  const showingSaved = visible && !apiKey && !!revealable;
  const [advancedOpen, setAdvancedOpen] = useState(Boolean(settings.baseUrl));
  const [message, setMessage] = useState('');
  const saved = {
    skillsFolder: settings.skillsFolder,
    provider: settings.provider,
    model: settings.model,
    baseUrl: settings.baseUrl,
  };
  const dirty = JSON.stringify(value) !== JSON.stringify(saved) || Boolean(apiKey);
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  async function testConnection() {
    setTesting(true);
    setVisible(false);
    setMessage('');
    setTest(undefined);
    try {
      const result = await runPost<
        { ok: true; latencyMs: number; modelMismatch: boolean } | { ok: false; message: string }
      >('/test-connection', {
        provider: value.provider,
        model: value.model.trim(),
        baseUrl: value.baseUrl.trim(),
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      });
      setTest(
        result.ok
          ? {
              ok: true,
              message: `Connected in ${result.latencyMs} ms.${result.modelMismatch ? ' The provider returned a different model.' : ''}`,
            }
          : result,
      );
    } catch (error) {
      setTest({ ok: false, message: error instanceof Error ? error.message : 'Unable to test the connection.' });
    } finally {
      setTesting(false);
    }
  }
  async function save() {
    if (busy || testing) return;
    setVisible(false);
    setTest(undefined);
    setMessage('');
    if (await onSave({ ...value, ...(apiKey ? { apiKey } : {}) })) {
      setApiKey('');
      setValue({
        ...value,
        model: value.model.trim(),
        baseUrl: value.baseUrl.trim(),
        skillsFolder: value.skillsFolder.trim(),
      });
      setMessage('Settings saved. Skills were scanned from this folder.');
    }
  }
  const endpoint = (
    <Label className="grid gap-1.5 text-sm">
      API base URL{' '}
      <span className="text-xs text-muted-foreground">
        {value.provider === 'openai-compat'
          ? 'Enter the URL for your compatible provider.'
          : 'Leave blank to use the provider’s predefined endpoint.'}
      </span>
      <Input
        value={value.baseUrl}
        onChange={(event) => {
          setVisible(false);
          setTest(undefined);
          setValue({ ...value, baseUrl: event.target.value });
        }}
        placeholder="https://…"
      />
    </Label>
  );
  return (
    <form
      className="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-6"
      autoComplete="off"
      onChange={() => setMessage('')}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div>
        <h3 className="text-lg font-semibold">Execution settings</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Shared by prompt runs, evaluation tests, AI review and Help. Help can use a separate model. Changes apply
          after saving.
        </p>
      </div>
      <fieldset disabled={busy || testing} className="grid min-w-0 gap-4 rounded-lg border p-4">
        <legend className="px-1 font-medium">Model connection</legend>
        <p className="text-xs text-muted-foreground">
          Shared provider and model for prompt runs, test suites and version comparisons.
        </p>
        <ModelFields
          value={value}
          onChange={(model) => {
            setTest(undefined);
            if (model.provider !== value.provider) {
              setVisible(false);
              setApiKey('');
              if (value.baseUrl) setAdvancedOpen(true);
            }
            setValue({ ...value, ...model });
          }}
        />
        {value.provider === 'openai-compat' && endpoint}
        <div className="grid gap-1.5">
          <Label htmlFor={keyId}>API key</Label>
          <div className="flex items-center gap-2">
            <Input
              id={keyId}
              type={visible ? 'text' : 'password'}
              autoComplete="new-password"
              spellCheck={false}
              autoCapitalize="none"
              className="min-w-0 flex-1 font-mono placeholder:text-foreground"
              placeholder={current?.masked ?? 'Enter API key'}
              value={showingSaved ? revealable : apiKey}
              readOnly={showingSaved}
              onChange={(event) => {
                if (!event.target.value) setVisible(false);
                setApiKey(event.target.value);
                setTest(undefined);
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!apiKey && !revealable}
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              {visible ? 'Hide key' : 'Show key'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {showingSaved
              ? 'Hide the saved key to replace it.'
              : current && !apiKey
                ? revealable
                  ? 'Key saved. Enter a new key to replace it.'
                  : 'Key saved. Only keys entered on this page can be revealed.'
                : 'Keys stay in memory and are excluded from project exports. Reconnect after restarting Studio.'}
          </p>
        </div>
        {value.provider !== 'openai-compat' && (
          <details
            open={advancedOpen}
            onToggle={(event) => setAdvancedOpen(event.currentTarget.open)}
            className="rounded-lg border bg-muted/15 p-3"
          >
            <summary className="cursor-pointer text-sm font-medium">
              <span>Advanced connection settings</span>
              {value.baseUrl && <span className="ml-2 text-xs text-muted-foreground">Custom endpoint</span>}
            </summary>
            <div className="mt-3">{endpoint}</div>
          </details>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={
              !value.model.trim() ||
              (!apiKey.trim() && !current) ||
              (value.provider === 'openai-compat' && !value.baseUrl.trim())
            }
            onClick={() => void testConnection()}
          >
            {testing ? 'Testing…' : 'Test connection'}
          </Button>
          <p className="min-w-44 flex-1 text-xs text-muted-foreground">
            Sends a short model request without saving changes. Provider charges may apply.
          </p>
        </div>
        {test && (
          <p
            role={test.ok ? 'status' : 'alert'}
            className={test.ok ? 'text-sm text-emerald-700 dark:text-emerald-400' : 'text-sm text-destructive'}
          >
            {test.message}
          </p>
        )}
      </fieldset>
      <fieldset disabled={busy} className="grid min-w-0 gap-3 rounded-lg border p-4">
        <legend className="px-1 font-medium">Skills folder</legend>
        <Label className="grid gap-1.5 text-sm">
          Local folder path
          <Input
            value={value.skillsFolder}
            onChange={(event) => setValue({ ...value, skillsFolder: event.target.value })}
            placeholder="/home/you/skills"
          />
        </Label>
        <p className="text-xs text-muted-foreground">
          Studio discovers SKILL.md files inside this folder. Attach skills in Single run, Test suites or Compare.
        </p>
        {settings.skillsError && (
          <p role="alert" className="break-words text-sm text-destructive">
            {settings.skillsError} Choose an available folder and save to scan again.
          </p>
        )}
        <p className="text-sm">{settings.skills.length} skills discovered</p>
      </fieldset>
      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t bg-background px-4 py-3 sm:-mx-6 sm:px-6">
        <Button type="submit" disabled={busy || testing}>
          {busy ? 'Saving…' : 'Save settings & scan skills'}
        </Button>
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
      </div>
    </form>
  );
}
