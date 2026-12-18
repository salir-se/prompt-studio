import { lstat, readFile, readdir } from 'node:fs/promises';
import { posix } from 'node:path';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { parseDocument } from 'yaml';
import { checkout, verifiedFile } from './source-paths';
import type { MemoryRepository } from '../src/prompt-repo/memory-repository';
import type { ClaudeStartup, StartupFile } from '../src/prompt-repo/claude-startup';
import { rulePatterns } from '../src/prompt-repo/claude-context';
import { isContextMarkdown } from '../src/prompt-repo/project-definitions';
import { projectFileIndex, readProjectFile } from '../src/prompt-repo/project-files';

const main = ['CLAUDE.md', '.claude/CLAUDE.md', 'CLAUDE.local.md'];
const fallback = ['AGENTS.md', '.claude/AGENTS.md'];
const instruction = /^(?:(.*)\/)?(?:\.claude\/)?(?:CLAUDE(?:\.local)?|AGENTS)\.md$/;
const rule = /^(?:(.*)\/)?\.claude\/rules\/.+\.md$/;
const agent = /^(.*\/)?\.claude\/agents\/.+\.md$/;
const skill = /^(?:(.*)\/)?\.claude\/(?:skills\/[^/]+\/SKILL|commands\/.+)\.md$/;

function imports(text: string) {
  const paths: string[] = [];
  function visit(node: ReturnType<typeof fromMarkdown> | ReturnType<typeof fromMarkdown>['children'][number]) {
    if (node.type === 'text') {
      for (const match of node.value.matchAll(/(?:^|\s)@([^\s<>]+?\.md)(?=$|[\s,;:!?.)])/gi)) paths.push(match[1]);
    } else if ('children' in node) node.children.forEach(visit);
  }
  visit(fromMarkdown(text.replace(/<!--[\s\S]*?-->/g, '')));
  return paths;
}

// Local instructions stay outside the Git working copy, project exports and recovery snapshots.
// Only inspect known instruction names and rule directories. Never let a Markdown import authorize a disk read.
async function localInstructions(root: string, prefixes: string[], indexed: Set<string>) {
  const local = new Map<string, string>();
  async function add(path: string) {
    if (indexed.has(path) || !isContextMarkdown(path)) return;
    const verified = await verifiedFile(root, path);
    if (verified) local.set(path, verified);
  }
  for (const prefix of prefixes) {
    for (const name of [...main, ...fallback]) await add(prefix + name);
    const dir = prefix + '.claude/rules';

    const pending = [dir];
    let remaining = 2000;
    while (pending.length && remaining > 0) {
      const current = pending.pop()!;
      const absolute = await verifiedFile(root, current, true);
      if (!absolute) continue;
      for (const entry of await readdir(absolute, { withFileTypes: true })) {
        if (--remaining < 0) break;
        const path = current + '/' + entry.name;
        if (entry.isDirectory() && !entry.name.startsWith('.')) pending.push(path);
        else if (entry.isFile() && entry.name.endsWith('.md')) await add(path);
      }
    }
  }
  return local;
}

export async function claudeStartup(
  repo: MemoryRepository,
  localAccess: boolean,
  directory: string | null,
  preview: string | null,
  snapshot?: { files: string[]; read: (path: string) => Promise<string> },
): Promise<ClaudeStartup> {
  const files = snapshot?.files ?? (await projectFileIndex(repo));
  const indexed = new Set(files);
  const dirs = new Set(['']);
  for (const file of files) {
    const parts = file.split('/');
    let current = '';
    for (const part of parts.slice(0, -1)) {
      if (part.startsWith('.')) break;
      current += part + '/';
      dirs.add(current);
    }
  }
  const folder = directory && dirs.has(directory) ? directory : '';
  const prefixes = [''];
  for (const part of folder.split('/').filter(Boolean)) prefixes.push(prefixes.at(-1)! + part + '/');
  const root = localAccess && repo.openedWorktree && repo.sourcePath ? await checkout(repo.sourcePath) : undefined;
  const warnings = new Set<string>();
  const local = root
    ? await localInstructions(root, prefixes, indexed).catch(() => {
        warnings.add('Some local instructions could not be checked.');
        return new Map<string, string>();
      })
    : new Map<string, string>();
  const all = new Set([...files, ...local.keys()]);
  const result: ClaudeStartup = {
    folder,
    folders: [...dirs].sort(),
    configuration: [],
    startup: [],
    later: [],
    warnings: [],
  };
  const item = (path: string, reason: string): StartupFile => ({
    path,
    reason,
    ...(local.has(path) && { local: true }),
  });
  let budget = 8 * 1024 * 1024;
  const cache = new Map<string, string>();
  async function read(path: string) {
    if (cache.has(path)) return cache.get(path)!;
    if (budget <= 0 && path !== preview) throw new Error('Review limit');
    const disk = local.get(path);
    let text: string;
    if (disk) {
      if (!root || (await verifiedFile(root, path)) !== disk || (await lstat(disk)).size > 1024 * 1024)
        throw new Error('Unavailable');
      text = new TextDecoder('utf-8', { fatal: true }).decode(await readFile(disk));
      if (text.includes('\0')) throw new Error('Binary');
    } else text = snapshot ? await snapshot.read(path) : (await readProjectFile(repo, path)).text;
    budget -= Buffer.byteLength(text);
    cache.set(path, text);
    return text;
  }
  const seen = new Set<string>();
  async function include(path: string, reason: string, depth = 0) {
    if (seen.has(path)) return;
    seen.add(path);
    result.startup.push(item(path, reason));
    try {
      const text = await read(path);
      for (const target of imports(text)) {
        const resolved = posix.join(posix.dirname(path), target);
        if (target.startsWith('/') || target.startsWith('~') || !isContextMarkdown(resolved) || !all.has(resolved)) {
          warnings.add(path + ' has a missing or external Markdown import.');
        } else if (depth >= 4) warnings.add(path + ' exceeds four import levels.');
        else await include(resolved, 'Imported by ' + path, depth + 1);
      }
    } catch {
      warnings.add('Could not inspect imports in ' + path);
    }
  }
  const names = prefixes.some((prefix) => main.some((name) => all.has(prefix + name))) ? main : fallback;
  for (const prefix of prefixes) {
    for (const name of names)
      if (all.has(prefix + name))
        await include(
          prefix + name,
          name === 'CLAUDE.local.md'
            ? 'Local instructions'
            : names === fallback
              ? 'AGENTS fallback'
              : 'Project instructions',
        );
    for (const path of [...all].filter((p) => p.startsWith(prefix + '.claude/rules/') && rule.test(p)).sort()) {
      try {
        const patterns = rulePatterns(await read(path), path);
        if (patterns.length) result.later.push(item(path, 'When a file matches ' + patterns.join(', ')));
        else await include(path, 'Rule for all files');
      } catch {
        warnings.add('Check the rule or its paths in ' + path);
      }
    }
  }
  for (const path of files) {
    if (seen.has(path)) continue;
    if (['.claude/settings.json', '.claude/settings.local.json', '.mcp.json'].includes(path)) {
      result.configuration.push(path);
      continue;
    }
    if (!isContextMarkdown(path) || path.split('/').includes('.agents')) continue;
    const owner = agent.exec(path);
    if (owner) {
      // Only the launch folder and its ancestors contribute agent descriptions.
      if (prefixes.includes(owner[1] ?? '')) {
        result.later.push({ ...item(path, 'Full instructions when delegated'), metadata: true, delegated: true });
      }
      continue;
    }
    const leaf = instruction.test(path);
    const pattern = rule.test(path);
    const command = skill.test(path);
    if (leaf || pattern || command) {
      const marker = path.lastIndexOf('/.claude/');
      const prefix = path.startsWith('.claude/')
        ? ''
        : path.slice(0, marker >= 0 ? marker + 1 : path.lastIndexOf('/') + 1);
      if (!prefixes.includes(prefix)) {
        if (prefix.startsWith(folder)) {
          const applies =
            !leaf ||
            pattern ||
            !path.endsWith('AGENTS.md') ||
            (names === fallback && !main.some((name) => all.has(prefix + name)));
          if (applies)
            result.later.push(
              item(
                path,
                'When working in ' +
                  prefix +
                  (command ? ' · Full instructions on invocation' : pattern ? ' · Subject to rule paths' : ''),
              ),
            );
        }
      } else if (command) {
        const row = item(path, 'Full instructions when invoked');
        try {
          const body = await read(path);
          const header = body.match(/^\uFEFF?---\r?\n([\s\S]*?)\n---[ \t]*(?:\r?\n|$)/);
          const doc = header && parseDocument(header[1]);
          if (doc && doc.errors.length) throw new Error('Invalid frontmatter');
          const data = doc ? doc.toJS({ maxAliasCount: 0 }) : {};
          row.metadata = data?.['disable-model-invocation'] !== true;
          if (!row.metadata) row.reason = 'Explicit invocation only';
          if (data?.context === 'fork') {
            row.fork = true;
            row.reason += ' · Isolated session';
          }
        } catch {
          warnings.add('Could not inspect skill metadata in ' + path);
        }
        result.later.push(row);
      }
    } else if (/^\.claude\/output-styles\/.+\.md$/.test(path))
      result.later.push(item(path, 'When this style is selected'));
  }
  result.later = result.later.filter((row) => !seen.has(row.path));
  result.warnings = [...warnings];
  if (preview && [...result.startup, ...result.later].some((row) => row.path === preview)) {
    result.preview = { path: preview, text: await read(preview) };
  }
  return result;
}
