// @vitest-environment node
// @module-tag integration
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { StudioMcpRegistry } from '../server/mcp/registry';
import { LocalRunStore } from '../server/run/local-store';
import { CliUsageError, parseArgs } from './commands';
import { runCli } from './main';
import { manageMcpServers } from './mcp';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const url = 'http://127.0.0.1:5274/mcp';

it('registers via Studio settings, refreshes the same record and never prints credentials', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'studio-cli-mcp-'));
  try {
    const connect = vi.fn(async () => [{ serverId: 'fixture', name: 'lookup', inputSchema: { type: 'object' } }]);
    const registry = new StudioMcpRegistry(new LocalRunStore(directory), () => ({
      connect,
      callTool: vi.fn(),
      disconnectAll: vi.fn(),
    }));
    const request = vi.fn(async (endpoint: string, init: RequestInit) => {
      expect(endpoint).toBe('http://127.0.0.1:6199/__studio/run/mcp-servers');
      expect(init.headers).toMatchObject({ 'x-studio-token': 'studio-access' });
      expect(init.redirect).toBe('error');
      const body = init.body && JSON.parse(String(init.body));
      if (!body) return Response.json({ servers: await registry.list() });
      expect(init.method).toBe('POST');
      const servers = body.action === 'save' ? await registry.save(body.server) : await registry.discover(body.id);
      return Response.json({ servers });
    });
    vi.stubGlobal('fetch', request);
    vi.stubEnv('FIXTURE_MCP_TOKEN', 'separate-bearer');
    const io = { out: vi.fn(), err: vi.fn() };
    const run = (...args: string[]) =>
      runCli(['mcp', ...args, '--port', '6199', '--token', 'studio-access', '--json'], io);
    expect(await run('register', 'Demo', url, '--bearer-env', 'FIXTURE_MCP_TOKEN')).toBe(0);
    const [registered] = JSON.parse(io.out.mock.calls[0][0]);
    expect(registered).toMatchObject({ name: 'Demo', url, credentialAvailable: true, toolCount: 1 });
    expect(await run('register', 'Demo', url)).toBe(0);
    expect(await run('discover', registered.id)).toBe(0);
    expect(await run('discover', 'Demo')).toBe(0);
    expect(await run('list')).toBe(0);
    expect(JSON.parse(io.out.mock.lastCall![0])).toEqual([registered]);
    expect(connect).toHaveBeenCalledTimes(4);
    expect(connect).toHaveBeenLastCalledWith(expect.objectContaining({ apiKey: 'separate-bearer' }));
    expect(await run('register', 'Demo', 'https://other.example.test')).not.toBe(0);
    expect(await run('register', 'Other', url, '--bearer-env', 'UNDEFINED_CLI_TEST_TOKEN')).not.toBe(0);
    expect(await registry.list()).toHaveLength(1);
    expect(JSON.stringify([io.out.mock.calls, io.err.mock.calls])).not.toMatch(/studio-access|separate-bearer/);
    expect(await readFile(path.join(directory, 'mcp/servers.json'), 'utf8')).not.toContain('separate-bearer');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('trims stdin and keeps discovery errors free of server-supplied secrets', async () => {
  const fetchImpl = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ servers: [] }))
    .mockResolvedValueOnce(Response.json({ servers: [] }))
    .mockResolvedValueOnce(Response.json({ error: 'invalid private-bearer' }, { status: 400 }));
  await expect(
    manageMcpServers(
      { action: 'register', name: 'Studio', url, stdin: true },
      { port: 5273, token: 'control', fetchImpl },
      async () => 'private-bearer\n',
    ),
  ).rejects.toThrow(
    'Server registered, but discovery failed. Check the URL and bearer token, then retry mcp discover.',
  );
  expect(JSON.parse(fetchImpl.mock.calls[1][1].body).server.apiKey).toBe('private-bearer');
});

it.each([
  ['register', 'Missing URL'],
  ['register', 'Studio', url, '--stdin', '--bearer-env', 'TOKEN'],
  ['register', 'Studio', url, '--bearer-env', 'bad-name'],
  ['discover'],
  ['list', '--stdin'],
])('rejects invalid mcp arguments for %s', (...args) => {
  expect(() => parseArgs(['mcp', ...args])).toThrow(CliUsageError);
});
