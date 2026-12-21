import { expect, it } from 'vitest';
import { formatLink, readLink } from '../hooks/link-schema';
import type { WorkspaceProject } from '../prompt-repo/prompt-repo-client';
import { decodeTrail, encodeTrail, nextVisit } from './reader-trail';

const root = 'prompts/claude.md';
const project = {
  documents: [
    { id: 'claude', path: root },
    { id: 'terms', path: 'prompts/terms.md' },
  ],
} as WorkspaceProject;

it('restores relative links and heading fragments from a Studio URL without serializing DOM or file contents', () => {
  const guide = nextVisit(project, root, undefined, root, '@docs/guide.md#setup')!;
  const readme = nextVisit(project, root, guide, 'docs/guide.md', '../README.md#overview')!;
  const value = encodeTrail([guide, readme])!;
  const link = formatLink(new URLSearchParams({ doc: 'claude', readPrompt: value }));
  const visits = decodeTrail(readLink(link).get('readPrompt'), project, root)!;
  expect(visits).toEqual([guide, readme]);
  expect(visits[1].via).toEqual(['docs/guide.md']);
  const back = decodeTrail(encodeTrail([guide]), project, root, visits);
  expect(back?.[0]).toBe(visits[0]);
});

it('uses the new document as the base after following a link to another prompt', () => {
  const first = nextVisit(project, root, undefined, 'docs/guide.md', 'terms.md')!;
  const next = nextVisit(project, root, first, 'prompts/terms.md', '../README.md')!;
  expect(decodeTrail(encodeTrail([first, next]), project, root)?.at(-1)).toMatchObject({
    documentId: 'terms',
    via: [],
  });
});

it.each([
  'https://example.com/',
  'C:\\private',
  '../file.md?token=secret',
  '/tmp/file',
  '@~/private',
  '%2Fprivate',
  'a%0Ab',
  'bad%',
  'a|b',
  'a>b',
])('keeps unsafe or malformed targets out of links (%s)', (href) => {
  expect(encodeTrail([nextVisit(project, root, undefined, root, href)!])).toBeUndefined();
  expect(decodeTrail(root + '>' + href, project, root)).toBeUndefined();
});

it('rejects malformed or oversized trails before opening any readers', () => {
  expect(decodeTrail('no target', project, root)).toBeUndefined();
  expect(decodeTrail('a>' + 'b'.repeat(8192), project, root)).toBeUndefined();
  expect(decodeTrail(Array(33).fill('a>b').join('|'), project, root)).toBeUndefined();
});
