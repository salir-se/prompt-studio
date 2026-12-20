// @module-tag integration
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { expect, it } from 'vitest';

const docs = resolve(import.meta.dirname, '../docs');
const collections = ['adr', 'jtbd', 'prd', 'user-stories', 'user-journeys'];

function links(file: string) {
  const tree = fromMarkdown(readFileSync(file, 'utf8'));
  const titles = tree.children.filter((node) => node.type === 'heading' && node.depth === 1);
  expect(titles, `${file} needs one top-level heading`).toHaveLength(1);
  const targets = new Set<string>();
  function visit(node: typeof tree | (typeof tree.children)[number]) {
    if (node.type === 'link' || node.type === 'definition') {
      const path = node.url.split(/[?#]/)[0];
      if (!path || /^(?:[a-z]+:|\/\/)/i.test(path)) return;
      const target = resolve(dirname(file), decodeURIComponent(path));
      expect(statSync(target, { throwIfNoEntry: false }), `${file} links to missing ${path}`).toBeDefined();
      targets.add(target);
    } else if ('children' in node) node.children.forEach(visit);
  }
  visit(tree);
  return targets;
}

it.each(collections)('keeps the %s collection discoverable and its record links intact', (folder) => {
  // Given the documentation hub and the collection it points to
  const dir = resolve(docs, folder);
  const index = resolve(dir, 'README.md');
  expect(links(resolve(docs, 'README.md'))).toContain(index);

  // When a contributor adds or moves a record
  const indexed = links(index);
  for (const name of readdirSync(dir).filter((name) => name.endsWith('.md') && name !== 'README.md')) {
    // Then the date and slug identify the record. Other records may share its date.
    expect(name).toMatch(/^\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/);
    const date = `${name.slice(0, 4)}-${name.slice(4, 6)}-${name.slice(6, 8)}`;
    expect(new Date(date).toJSON()?.slice(0, 10), `Invalid creation date in ${name}`).toBe(date);
    const record = resolve(dir, name);
    expect(indexed, `Add ${name} to ${folder}/README.md`).toContain(record);
    links(record);
  }
});

function records(folder: string) {
  const dir = resolve(docs, folder);
  return readdirSync(dir)
    .filter((name) => name.endsWith('.md') && name !== 'README.md')
    .map((name) => resolve(dir, name));
}

it('connects each journey to the requirements that deliver its stories', () => {
  // Given the actual records, excluding collection indexes
  const jobs = new Map(records('jtbd').map((file) => [file, links(file)]));
  const requirements = records('prd');
  const stories = records('user-stories');
  const delivery = new Map(requirements.map((file) => [file, links(file)]));
  const evidence = new Map(stories.map((file) => [file, links(file)]));
  const reached = new Set<string>();

  for (const [prd, refs] of delivery) {
    expect(
      stories.some((story) => refs.has(story) && evidence.get(story)!.has(prd)),
      prd,
    ).toBe(true);
  }

  // When a reader follows a job through a journey to its delivery stories
  for (const journey of records('user-journeys')) {
    const targets = links(journey);
    const scope = requirements.filter((file) => targets.has(file));
    const steps = stories.filter((file) => targets.has(file));
    expect(
      [...jobs].some(([job, refs]) => targets.has(job) && refs.has(journey)),
      journey,
    ).toBe(true);
    expect(steps.length, journey).toBeGreaterThan(0);

    // Then every step has a direct path through a PRD that links back to the story
    for (const story of steps) {
      const refs = evidence.get(story)!;
      expect(refs, story).toContain(journey);
      expect(
        scope.some((prd) => refs.has(prd) && delivery.get(prd)!.has(story)),
        `Link ${journey} to the requirement for ${story}`,
      ).toBe(true);
      reached.add(story);
    }
  }
  expect(reached).toEqual(new Set(stories));
});

it('requires executable evidence for implemented stories', () => {
  // Given a story with an explicit delivery status
  for (const story of records('user-stories')) {
    const text = readFileSync(story, 'utf8');
    const status = text.match(/^\*\*Status\*\* (.+)$/m)?.[1];
    expect(['Proposed', 'In progress', 'Implemented'], story).toContain(status);

    // When delivery is claimed, then a linked test must exist
    if (status === 'Implemented') {
      expect(
        [...links(story)].some((path) => /\.(test|spec)\.tsx?$/.test(path) && statSync(path).isFile()),
        story,
      ).toBe(true);
    }
  }
});
