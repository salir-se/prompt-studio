import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ProjectArchive } from '../../src/prompt-repo/prompt-repo-client';

// Extract only this example's files into a new directory for review. Never use an archive path as a destination.
const [, , source, destination] = process.argv;
if (!source || !destination) throw new Error('Usage: bun examples/prompt-studio/unpack.ts <export.json> <new-folder>');
const archive: ProjectArchive = JSON.parse(await readFile(source, 'utf8'));
if (archive?.format !== 'prompt-studio-project-files@1' || !Array.isArray(archive.files)) {
  throw new Error('Choose a Prompt Studio project export.');
}
const files = [
  '.prompt-studio/project.json',
  'skills/prompt-studio/SKILL.md',
  'skills/prompt-studio/SKILL.design.json',
].map((path) => {
  const matches = archive.files.filter((file) => file?.path === path);
  if (matches.length !== 1 || typeof matches[0].base64 !== 'string') {
    throw new Error(`Expected one copy of ${path} in the exported project.`);
  }
  return { path, data: Buffer.from(matches[0].base64, 'base64') };
});
await mkdir(destination);
for (const file of files) {
  const target = join(destination, file.path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, file.data, { flag: 'wx' });
}
