import { expect, it } from 'vitest';
import { formatLink, readLink } from './link-schema';
import { linkedSession } from './editor-links';

it.each([
  '/settings/mcp',
  '/shortcuts',
  '/versions',
  '/share',
  '/tools',
  '/variables',
  '/new',
  '/adopt',
  '/context',
  '/startup',
  '/doc/order-status/context',
  '/doc/order-status/graph/output',
  '/doc/order-status/edit/output',
  '/doc/order-status/notes/review-1',
  '/doc/order-status/verify/checks',
  '/doc/order-status/design/output',
  '/doc/order-status/run/single',
  '/doc/order-status/evaluate/suites',
  '/doc/a%2Fb%20%26%20c/write',
  '/doc/order-status/final-prompt',
])('round trips #%s without losing nested state', (path) => {
  const hash = '#' + path + '?project=example';
  expect(formatLink(readLink(hash))).toBe(hash);
});

it('ignores unknown keys, invalid views, action requests and malformed encodings', () => {
  expect(readLink('#/tools?token=secret&action=delete&settings=bad&view=bad').toString()).toBe('panel=tools');
  expect(readLink('#/doc/%xy/graph').size).toBe(0);
});

it('targets the current document for short panel links and preserves private session metadata', () => {
  const saved = linkedSession(readLink('#/doc/example/graph'), undefined, true)!;
  const next = linkedSession(readLink('#/verify/checks'), saved, true);
  expect(next).toMatchObject({ documentId: 'example', panel: 'verify', verification: { tab: 'checks' } });
  expect(next?.events).toBe(saved.events);
  expect(linkedSession(readLink('#/tools?project=other'), saved, true)?.documentId).toBeUndefined();
});

it.each([
  ['mcp', 'settings/mcp'],
  ['models', 'settings/execution'],
  ['checks', 'verify/checks'],
  ['tests', 'evaluate/suites'],
])('expands the short #%s route', (alias, path) => {
  expect(formatLink(readLink('#/' + alias))).toBe('#/' + path);
});
