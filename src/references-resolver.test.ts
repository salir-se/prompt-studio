// @module-tag pure
import { describe, expect, it } from 'vitest';
import { projectReferenceCandidates, resolveProjectReference } from './references-resolver';

describe('project reference lookup', () => {
  it('uses the original document location for source paths and subsequent imports', () => {
    // Given a skill moved up one directory during startup import
    const checkout = { source: '.claude/skills/task/SKILL.md', files: ['docs/user guide.md'] };
    const link = '../../../docs/user%20guide.md#overview';
    const doc = 'skills/task/SKILL.md';
    // When only the source checkout contains the target
    expect(resolveProjectReference(link, doc, [], checkout)).toEqual({ state: 'Source', path: 'docs/user guide.md' });
    // Then the same link opens the project copy after import, even without the original file
    expect(resolveProjectReference(link, doc, checkout.files, { ...checkout, files: [] })).toEqual({
      state: 'Found',
      path: 'docs/user guide.md',
    });
  });
  it('prefers project files and asks before choosing between two checkout paths', () => {
    const checkout = { source: 'guides/CLAUDE.md', files: ['docs/a.md', 'guides/docs/a.md'] };
    expect(resolveProjectReference('docs/a.md', 'prompts/claude.md', [], checkout)).toEqual({
      state: 'Ambiguous',
      candidates: checkout.files,
      source: true,
    });
    expect(resolveProjectReference('docs/a.md', 'prompts/claude.md', ['docs/a.md'], checkout)).toEqual({
      state: 'Found',
      path: 'docs/a.md',
    });
    expect(resolveProjectReference('docs/b.md', 'prompts/claude.md', [], checkout)).toEqual({ state: 'Missing' });
  });
  it('returns only project-relative candidates, including when a link is encoded', () => {
    expect(projectReferenceCandidates('docs/a.md#start', 'CLAUDE.md')).toEqual(['docs/a.md']);
    for (const raw of [
      '../leak',
      '%2e%2e%5cleak',
      '%2Fetc%2Fpasswd',
      '%2egit/config',
      'bad%',
      'a%00b',
      'https://example.test/a',
    ]) {
      expect(projectReferenceCandidates(raw, 'CLAUDE.md')).toEqual([]);
    }
  });
  const paths = ['docs/rules.md', 'skills/task/docs/rules.md', 'shared/a.txt', 'skills/task/notes.txt'];
  it('resolves relative and Windows paths without changing the source', () => {
    expect(resolveProjectReference('../../shared/a.txt', 'skills/task/SKILL.md', paths)).toEqual({
      state: 'Found',
      path: 'shared/a.txt',
    });
    expect(resolveProjectReference('.\\notes.txt', 'skills/task/SKILL.md', paths)).toEqual({
      state: 'Found',
      path: 'skills/task/notes.txt',
    });
    expect(resolveProjectReference('docs/rules.md', 'skills/task/SKILL.md', paths)).toEqual({
      state: 'Ambiguous',
      candidates: ['docs/rules.md', 'skills/task/docs/rules.md'],
    });
  });
  it('reports missing and outside-project paths without guessing host mappings', () => {
    expect(resolveProjectReference('missing.md', 'prompts/a.md', paths).state).toBe('Missing');
    for (const file of ['C:\\Users\\a.txt', '\\\\host\\a.txt', '/etc/passwd', '../../../secret', '.git/config'])
      expect(resolveProjectReference(file, 'prompts/a.md', paths).state).toBe('Outside project');
  });
});

it('opens an @ import at its editable Studio path even when another file has the same name', () => {
  const checkout = { source: 'app/CLAUDE.md', files: ['docs/a.md', 'app/docs/a.md'] };
  const copies = new Map([['app/docs/a.md', 'prompts/a.md']]);
  expect(
    resolveProjectReference('docs/a.md#one', 'prompts/claude.md', ['docs/a.md', 'prompts/a.md'], checkout, {
      copies,
      explicit: true,
    }),
  ).toEqual({ state: 'Found', path: 'prompts/a.md' });
  expect(
    resolveProjectReference('a.md', 'prompts/claude.md', ['prompts/a.md'], checkout, { copies, explicit: true }),
  ).toEqual({ state: 'Missing' });
});
