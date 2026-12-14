import { type } from 'arktype';
import { RUN_PROVIDERS, type RunProvider } from '../../src/run/contracts';
import { createStudioModelProvider } from './model-provider';
import { type RunSettingsStore, validateEndpoint } from './run-settings';

const connection = type({
  '+': 'reject',
  provider: 'string',
  model: 'string <= 200',
  baseUrl: 'string <= 2048',
  'apiKey?': 'string <= 4096',
});

// Provider errors can contain response bodies, request details or credentials.
function failure(message: string) {
  if (/^(Invalid API key|API error (401|403)\b)/i.test(message))
    return 'Access denied. Check the API key and model permissions.';
  if (/^API error 404\b/.test(message)) return 'Model or endpoint not found. Check the model ID and API base URL.';
  if (/^API error 429\b/.test(message)) return 'Provider limit reached. Check your quota or try again later.';
  return 'Connection failed. Check the endpoint, model ID and network, then try again.';
}

export function createConnectionTest(
  settings: RunSettingsStore,
  factory?: Parameters<typeof createStudioModelProvider>[2],
) {
  let testing = false;
  return async (raw: unknown) => {
    const input = connection(raw);
    if (input instanceof type.errors || !RUN_PROVIDERS.includes(input.provider as RunProvider))
      throw new Error('Supply valid connection settings.');
    const provider = input.provider as RunProvider;
    const model = input.model.trim();
    const baseUrl = input.baseUrl.trim();
    if (!model) throw new Error('Enter a model ID to test the connection.');
    if (provider === 'openai-compat' && !baseUrl) throw new Error('Enter the compatible API base URL.');
    validateEndpoint(baseUrl);
    const saved = settings.credential(provider);
    const apiKey = input.apiKey?.trim() || (saved?.baseUrl === baseUrl ? saved.apiKey : undefined);
    if (!apiKey) throw new Error('Enter an API key for this provider and endpoint.');
    if (testing) throw new Error('A connection test is already running.');
    testing = true;
    try {
      const client = createStudioModelProvider(provider, { apiKey, baseUrl }, factory, 15_000);
      const result = await client.testConnection(model);
      if (!result.ok) return { ok: false, message: failure(result.message) };
      return { ok: true, latencyMs: result.latencyMs, modelMismatch: result.modelMismatch === true };
    } catch {
      return { ok: false, message: failure('') };
    } finally {
      testing = false;
    }
  };
}
