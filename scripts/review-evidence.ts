import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

interface Review {
  body: string;
  subjects: string[];
  files: string[];
  addedNotes: boolean;
}

export function reviewProblems({ body, subjects, files, addedNotes }: Review) {
  const issues: string[] = [];
  const text = body.replace(/<!--[\s\S]*?-->/g, '').replaceAll('\r', '');
  const lines = text.split('\n').map((line) => line.trim());
  const field = (name: string) =>
    lines
      .find((line) => line.startsWith(name + ':'))
      ?.slice(name.length + 1)
      .trim() ?? '';
  subjects.forEach((subject, index) => {
    if (!/^[a-z][a-z0-9-]*(\([^()]+\))?!?: \S/.test(subject))
      issues.push(`Use a Conventional Commit subject for commit ${index + 1}.`);
  });

  if (!/(?:^|\s)#\d+\b|github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+\b/.test(text))
    issues.push('Link the issue with #123 or its URL.');
  for (const name of ['Before', 'After', 'Records']) {
    if (!field(name)) issues.push(`Fill in ${name}.`);
  }
  const impact = field('Impact');
  if (impact === 'user-visible') {
    if (!addedNotes) issues.push('Add a bullet under Unreleased in CHANGELOG.md.');
    if (!files.includes('README.md') && !files.includes('docs/user-guide.md'))
      issues.push('Update README.md or docs/user-guide.md.');
  } else if (impact !== 'internal') issues.push('Set Impact to internal or user-visible.');

  const ui = field('UI');
  if (ui === 'changed') {
    if (impact !== 'user-visible') issues.push('Set Impact to user-visible for UI changes.');
    for (const label of ['Light', 'Dark', '375px']) {
      if (!/https?:\/\/[^\s)]+/.test(field(label))) issues.push(`Link the ${label} screenshot.`);
    }
  } else if (!/^none(?:\s+\S.*)?$/.test(ui)) {
    issues.push('Set UI to changed or none.');
  } else if (ui === 'none' && files.some((path) => /(?<!\.test)\.(tsx|css)$/.test(path))) {
    issues.push('Explain why the component or style change has no visual effect on the UI line.');
  }
  return issues;
}

export function addedReleaseNote(before: string, after: string) {
  const bullets = (text: string) =>
    text
      .split(/^## \[Unreleased\]\s*$/m)[1]
      ?.split(/^## /m)[0]
      .match(/^- \S.*$/gm) ?? [];
  const previous = new Set(bullets(before));
  return bullets(after).some((line) => !previous.has(line));
}

if (import.meta.main) {
  const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH!, 'utf8'));
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });
  const head = pr.head.sha;
  const base = git('merge-base', pr.base.sha, head).trim();
  const problems = reviewProblems({
    body: pr.body ?? '',
    subjects: git('log', '--reverse', '--no-merges', '--format=%s', base + '..' + head)
      .split('\n')
      .filter(Boolean),
    files: git('diff', '--name-only', '-z', base, head).split('\0'),
    addedNotes: addedReleaseNote(git('show', base + ':CHANGELOG.md'), git('show', head + ':CHANGELOG.md')),
  });
  for (const problem of problems) console.error('::error::' + problem);
  if (problems.length) process.exitCode = 1;
}
