// @vitest-environment node
// @module-tag integration
import { ControlClient } from '@prompt-studio/control-protocol';
import { afterEach, expect, it, vi } from 'vitest';
import { CliUsageError, formatTargets, parseArgs } from './commands';
import { runCli } from './main';

const reviews = {
  comments: [{ rootId: 'orders', sectionId: 'format', id: 'a1', quote: 'JSON', reasoning: 'Specify fields.' }],
};
const io = { out: vi.fn(), err: vi.fn() };
const auth = ['--token', 'fake'];
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('creates and resolves reviews and reports counts per target', () => {
  expect(
    parseArgs(['create-annotation', 'orders', '--quote', 'JSON', '--stdin', '--review', 'open']).args,
  ).toMatchObject({ review: 'open' });
  expect(parseArgs(['update-annotation', 'orders', 'a1', '--review', 'resolved']).args).toEqual({
    rootId: 'orders',
    annotationId: 'a1',
    review: 'resolved',
  });
  expect(() => parseArgs(['update-annotation', 'orders', 'a1', '--review', 'done'])).toThrow(CliUsageError);
  expect(() => parseArgs(['reviews', '--review', 'open'])).toThrow(CliUsageError);
  expect(
    formatTargets([
      { browserId: 'tab', ready: true, projectName: null, documentId: null, view: null, unresolvedComments: 2 },
    ]),
  ).toContain('2 unresolved');
});

function mockWs() {
  const command = vi.fn();
  const close = vi.fn();
  vi.spyOn(ControlClient, 'connect').mockResolvedValue({ command, close } as unknown as ControlClient);
  return { command, close };
}

it('shows full comments once for reviews', async () => {
  const { command } = mockWs();
  command.mockResolvedValue({ state: 'completed', data: reviews, target: { browserId: 'tab' } });
  expect(await runCli(['reviews', ...auth], io)).toBe(0);
  expect(command).toHaveBeenCalledExactlyOnceWith({ action: 'readEditorResource', params: { resource: 'reviews' } });
  expect(io.out).toHaveBeenCalledWith('orders/format  a1\n> JSON\nSpecify fields.');
  expect(io.err).not.toHaveBeenCalled();
});

it('pins the WS summary to the actual editor and keeps JSON clean', async () => {
  const { command } = mockWs();
  command
    .mockResolvedValueOnce({ state: 'completed', unresolvedComments: 1, data: [], target: { browserId: 'tab' } })
    .mockResolvedValueOnce({ state: 'completed', data: reviews });
  expect(await runCli(['docs', '--json', ...auth], io)).toBe(0);
  expect(command).toHaveBeenLastCalledWith({
    action: 'readEditorResource',
    params: { resource: 'reviews' },
    target: { browserId: 'tab' },
    timeoutMs: 750,
  });
  expect(io.out).toHaveBeenCalledExactlyOnceWith('[]');
  expect(io.err).toHaveBeenCalledExactlyOnceWith(
    '1 unresolved review comment in orders/format. Run "ps reviews" for details.',
  );
});

it('closes the socket promptly if the follow-up hangs', async () => {
  vi.useFakeTimers();
  const { command, close } = mockWs();
  command
    .mockResolvedValueOnce({ state: 'completed', unresolvedComments: 1, data: [], target: { browserId: 'tab' } })
    .mockImplementationOnce(() => new Promise(() => {}));
  const result = runCli(['docs', '--timeout', '20', ...auth], io);
  await vi.advanceTimersByTimeAsync(21);
  expect(await result).toBe(0);
  expect(close).toHaveBeenCalledOnce();
  expect(io.err).not.toHaveBeenCalled();
});

it('uses the HTTP response target and skips unidentifiable legacy responses', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ok: true, result: [], target: { browserId: 'tab' } }))
    .mockResolvedValueOnce(Response.json({ ok: true, result: reviews }))
    .mockResolvedValueOnce(Response.json({ ok: true, result: [] }));
  vi.stubGlobal('fetch', request);
  const args = ['docs', '--json', '--transport', 'http', ...auth];
  expect(await runCli(args, io)).toBe(0);
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    command: 'readEditorResource',
    args: { resource: 'reviews' },
    browserId: 'tab',
  });
  expect(io.out).toHaveBeenCalledExactlyOnceWith('[]');
  expect(io.err).toHaveBeenCalledWith(expect.stringContaining('orders/format'));
  expect(await runCli(args, io)).toBe(0);
  expect(request).toHaveBeenCalledTimes(3);
});
