// @module-tag pure
import { expect, it } from 'vitest';
import { addedReleaseNote, reviewProblems } from './review-evidence';

const internal = `Closes #101
Impact: internal
Before: Isolated test received HTTP 500
After: Isolated test passed with no dist directory
Records: Test infrastructure only
UI: none`;
const visible = internal
  .replace('internal', 'user-visible')
  .replace('Test infrastructure only', '[Story](https://example.org/story)');
const screenshots = `UI: changed
Light: https://example.org/light.png
Dark: https://example.org/dark.png
375px: https://example.org/narrow.png`;
const pr = {
  body: internal,
  subjects: ['test(release): isolate startup'],
  files: ['src/release/loopback.outcome.test.ts'],
  addedNotes: false,
};

it('allows focused internal work with a reason and verifies each commit', () => {
  // Given a test change without a product change
  expect(reviewProblems(pr)).toEqual([]);
  // When one commit lacks a conventional subject
  const issues = reviewProblems({ ...pr, subjects: ['feat!: change interface', 'oops'] });
  // Then only that commit needs correction
  expect(issues).toHaveLength(1);
  expect(issues[0]).toContain('commit 2');
});

it('ignores template comments and identifies missing evidence', () => {
  // Given an unfilled template, when the author leaves its hints in place
  const issues = reviewProblems({ ...pr, body: '<!--\n' + internal + '\n-->' }).join(' ');
  // Then hints cannot satisfy any required field
  for (const field of ['issue', 'Impact', 'Before', 'After', 'Records', 'UI']) expect(issues).toContain(field);
});

it('checks documentation and actual release note additions for visible changes', () => {
  // Given a product change, when the changelog only changes older sections
  const change = { ...pr, body: visible, files: ['CHANGELOG.md'] };
  // Then both Unreleased and usage documentation still need attention
  expect(reviewProblems(change)).toHaveLength(2);
  expect(reviewProblems({ ...change, addedNotes: true, files: ['CHANGELOG.md', 'docs/user-guide.md'] })).toEqual([]);
});

it('requires each screenshot for a UI change and an explanation for nonvisual component work', () => {
  // Given a component edit, when the author declares no visual change
  const component = { ...pr, files: ['src/components/Sidebar.tsx'] };
  // Then explain why or supply all three links
  expect(reviewProblems(component)).toHaveLength(1);
  expect(reviewProblems({ ...component, body: internal + ' — refactor only' })).toEqual([]);
  const ui = {
    ...component,
    body: visible.replace('UI: none', screenshots),
    addedNotes: true,
    files: [...component.files, 'README.md'],
  };
  expect(reviewProblems(ui)).toEqual([]);
  expect(reviewProblems({ ...ui, body: ui.body.replace('https://example.org/narrow.png', 'pending') })).toEqual([
    expect.stringContaining('375px'),
  ]);
});

it('only counts new bullets in Unreleased', () => {
  // Given a changelog with multiple sections
  const notes = '## [Unreleased]\n\n### Fixed\n\n- Prior change\n\n## [1.5.0]\n\n- Old change';
  // When the author edits history or the current release
  const history = notes.replace('Old change', 'Previous change');
  // Then only a new or revised Unreleased bullet counts
  expect(addedReleaseNote(notes, history)).toBe(false);
  expect(addedReleaseNote(notes, notes.replace('Prior change', 'New change'))).toBe(true);
  expect(addedReleaseNote(notes, '## [1.5.0]\n- A change')).toBe(false);
});
