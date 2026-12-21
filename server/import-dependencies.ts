import type { MemoryRepository } from '../src/prompt-repo/memory-repository';
import { readProjectFile } from '../src/prompt-repo/project-files';
import { DIR, MAX_BYTES, MAX_FILES, writableProjectPath } from '../src/prompt-repo/repository-policy';
import { claudeImports, MAX_IMPORT_DEPTH } from './claude-imports';
import { adoptedSource, allowedReference, checkoutReader, copyReference } from './source-references';

type Source = { source: string; path: string; importDepth?: number };

/** Walk the saved Studio texts, never the outdated source version of an edited copy.
 * New files belong to the caller's transaction and do not advance the revision on their own. */
export async function importDependencies(
  repo: MemoryRepository,
  options: { initial?: { source: MemoryRepository; mapping: Source[] }; edited?: string[] } = {},
) {
  const mapping = options.initial?.mapping ?? repo.startupSource?.files;
  if (!mapping || (!options.initial && !repo.sourcePath)) return false;
  const source = options.initial?.source;
  const read = source
    ? async (path: string) => (await readProjectFile(source, path)).text
    : checkoutReader(repo.sourcePath!);
  const copies = new Map(mapping.map((file) => [file.source, file.path]));
  const originals = new Map(mapping.map((file) => [file.path, file]));
  const { documents, definitions } = await repo.describe();
  for (const { id, path } of documents) {
    if (originals.has(path)) continue;
    const origin = adoptedSource(definitions.documentSources?.[id]);
    if (!origin) continue;
    originals.set(path, { source: origin, path });
    if (!copies.has(origin)) copies.set(origin, path);
  }
  const roots = new Set([...documents.map((doc) => doc.path), ...(options.edited ?? [])]);
  let pending = [...roots].map((path) => originals.get(path) ?? { source: path, path, importDepth: 0 });
  const seen = new Set<string>();
  let count = (await repo.allFiles()).length;
  let budget = MAX_BYTES;
  let changed = false;
  for (let depth = 0; depth <= MAX_IMPORT_DEPTH; depth++) {
    const next: Source[] = [];
    for (const file of pending) {
      if ((file.importDepth ?? 0) > depth) {
        next.push(file);
        continue;
      }
      if (seen.has(file.path)) continue;
      seen.add(file.path);
      if (seen.size > MAX_FILES || budget <= 0) return changed;
      const path = file.path;
      const exists = repo.vol.existsSync(DIR + '/' + path);
      if (!exists && (copies.has(file.source) || writableProjectPath(path) || count >= MAX_FILES)) continue;
      // Missing, oversized, binary and unavailable dependencies must never block saving the prompt.
      const text = await (exists ? readProjectFile(repo, path).then((result) => result.text) : read(path)).catch(
        () => undefined,
      );
      if (text === undefined) continue;
      budget -= Buffer.byteLength(text);
      if (budget < 0) return changed;
      if (!exists) {
        await copyReference(repo, path, text);
        count++;
        changed = true;
      }
      if (depth === MAX_IMPORT_DEPTH) continue;
      for (const target of claudeImports(text, file.source)) {
        if (!target || !allowedReference(target)) continue;
        const path = copies.get(target) ?? target;
        if (!seen.has(path)) next.push({ source: target, path });
      }
    }
    pending = next;
  }
  return changed;
}
