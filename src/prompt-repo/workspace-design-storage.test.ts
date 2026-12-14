// @vitest-environment node
// @module-tag pure
import * as git from 'isomorphic-git';
import { expect, it } from 'vitest';
import { MemoryRepository } from './memory-repository';
import {
  createWorkspacePrompt,
  promptDesignPath,
  readWorkspacePrompt,
  workspaceFileForDesign,
} from './workspace-document';

const prompt = () =>
  createWorkspacePrompt({ id: 'summary', title: 'Summary', configuration: 'Team A', tool: '', variable: '' });
const legacyFile = (text: string, design: unknown, configuration = 'Team A') =>
  `${text}<!-- prompt-studio-design:${Buffer.from(JSON.stringify({ design, configuration }), 'utf8').toString('base64')}-->\n`;

it('versions clean Markdown and JSON together, including metadata-only history and restores', async () => {
  const repo = new MemoryRepository('Design storage');
  await repo.initialize();
  const created = prompt();
  const plainText = '<mission>\r\nSummarize café notes.\r\n</mission>\r\n';
  await repo.patch([{ path: created.document.path, text: plainText }]);
  const plainVersion = await repo.commit('Plain prompt');
  expect((await repo.history(created.document.path)).map((item) => item.commit)).toEqual([plainVersion]);
  const first = workspaceFileForDesign(created.design, plainText, 'Team A');
  await repo.patch([first]);
  const firstVersion = await repo.commit('Add design');
  const second = workspaceFileForDesign(
    { ...created.design, title: 'Updated summary', version: 2 },
    '<mission>Updated body.</mission>\n',
    'Team B',
  );
  await repo.patch([second]);
  const secondVersion = await repo.commit('Change body and design');
  const third = workspaceFileForDesign({ ...created.design, title: 'Third design', version: 3 }, second.text, 'Team C');
  await repo.patch([third]);
  const thirdVersion = await repo.commit('Change design only');
  expect((await repo.history(first.path)).map((item) => item.commit)).toEqual([
    thirdVersion,
    secondVersion,
    firstVersion,
    plainVersion,
  ]);
  const { blob } = await git.readBlob({ fs: repo.fs, dir: '/repo', oid: firstVersion, filepath: first.path });
  expect(new TextDecoder().decode(blob)).toBe(plainText);
  expect(await repo.read(promptDesignPath(first.path))).toBe(third.designText);
  await repo.restore(first.path, firstVersion);
  expect(await repo.read(first.path)).toBe(plainText);
  expect(await repo.read(promptDesignPath(first.path))).toBe(first.designText);
  const restored = await MemoryRepository.importArchive(await repo.archive());
  expect((await restored.describe()).documents[0]).toMatchObject({ text: plainText, designText: first.designText });
  await repo.restore(first.path, plainVersion);
  expect(await repo.read(first.path)).toBe(plainText);
  expect((await repo.describe()).documents[0].designText).toBeUndefined();
  expect((await repo.history(first.path)).map((item) => item.commit)).toContain(thirdVersion);
});

it('checkpoints design-only edits and removals without changing the named version or staging the draft', async () => {
  const repo = new MemoryRepository('Local drafts');
  await repo.initialize();
  const { document } = prompt();
  const { path, text } = document;
  await repo.patch([{ path, text }]);
  const named = await repo.commit('Plain prompt');
  const plain = await repo.checkpoint();
  await repo.patch([document]);
  const projectGit = { fs: repo.fs, dir: '/repo' };
  const dirty = await git.statusMatrix(projectGit);
  const added = await repo.checkpoint();
  expect(await repo.checkpoint()).toBe(added);
  expect(await git.statusMatrix(projectGit)).toEqual(dirty);
  const { commit: removed } = await repo.restore(path, plain);
  expect((await repo.describe()).documents[0].designText).toBeUndefined();
  expect((await repo.history(path, true)).map((item) => item.commit)).toEqual([removed, added, plain]);
  expect((await repo.history(path)).map((item) => item.commit)).toEqual([named]);
  expect((await repo.archive()).files.map((file) => file.path)).toEqual(['.prompt-studio/project.json', path]);
});

it('migrates legacy archives without losing designs, configuration, Unicode or prompt bytes', async () => {
  const created = prompt();
  const text = '<mission>\r\nRésumé 🚀\r\n</mission>\r\n';
  const legacy = legacyFile(text, created.design);
  const repo = await MemoryRepository.importArchive({
    format: 'prompt-studio-project-files@1',
    name: 'Legacy',
    files: [{ path: created.document.path, base64: Buffer.from(legacy).toString('base64') }],
  });
  const document = (await repo.describe()).documents[0];
  const [imported] = await repo.history();
  const { blob } = await git.readBlob({
    fs: repo.fs,
    dir: '/repo',
    oid: imported.commit,
    filepath: promptDesignPath(created.document.path),
  });
  expect(new TextDecoder().decode(blob)).toBe(document.designText);
  expect(document.text).toBe(text);
  expect(readWorkspacePrompt(document.text, document.designText)).toEqual({
    text,
    design: created.design,
    configuration: 'Team A',
  });
  const archive = await repo.archive();
  expect(archive.files.map((file) => file.path).sort()).toEqual(['prompts/summary.design.json', 'prompts/summary.md']);
  expect(Buffer.from(archive.files.find((file) => file.path.endsWith('.md'))!.base64, 'base64').toString()).toBe(text);
});

it('migrates restored legacy Git versions and keeps clean source in the new restore commit', async () => {
  const repo = new MemoryRepository('Legacy history');
  await repo.initialize();
  const created = prompt();
  await repo.fs.promises.mkdir('/repo/prompts');
  await repo.fs.promises.writeFile(`/repo/${created.document.path}`, legacyFile(created.text, created.design));
  const old = await repo.commit('Legacy prompt');
  await repo.describe();
  await repo.patch([workspaceFileForDesign({ ...created.design, version: 2 }, 'New prompt', 'Team B')]);
  await repo.commit('New design');
  await repo.restore(created.document.path, old);
  expect(await repo.read(created.document.path)).toBe(created.text);
  const saved = (await repo.describe()).documents[0];
  expect(readWorkspacePrompt(saved.text, saved.designText)?.design).toEqual(created.design);
});

it('preserves conflicting or invalid legacy metadata instead of silently discarding it', async () => {
  const repo = new MemoryRepository('Conflict');
  await repo.initialize();
  const created = prompt();
  await repo.patch([created.document]);
  const legacy = legacyFile(created.text, { ...created.design, version: 2 });
  await repo.fs.promises.writeFile(`/repo/${created.document.path}`, legacy);
  await expect(repo.describe()).rejects.toThrow('Conflicting');
  expect(await repo.read(created.document.path)).toBe(legacy);
  expect(await repo.read(promptDesignPath(created.document.path))).toBe(created.document.designText);
  await repo.fs.promises.writeFile(`/repo/${created.document.path}`, '<!-- prompt-studio-design:broken-->\n');
  await expect(repo.describe()).rejects.toThrow();
  expect(await repo.read(created.document.path)).toBe('<!-- prompt-studio-design:broken-->\n');
});

it('keeps adopted skill Markdown clean and rejects duplicate sidecar destinations', async () => {
  const repo = new MemoryRepository('Skill');
  await repo.initialize();
  const created = prompt();
  const skill = { ...created.document, path: 'skills/summary/SKILL.md' };
  await repo.patch([skill]);
  await repo.commit('Adopt skill');
  expect(await repo.read(skill.path)).toBe(created.text);
  expect(await repo.read('skills/summary/SKILL.design.json')).toBe(created.document.designText);
  expect((await repo.describe()).documents[0]).toMatchObject({ id: 'summary', group: 'skills' });
  await expect(repo.patch([skill, { path: 'skills/summary/SKILL.design.json', text: '{}' }])).rejects.toThrow('unique');
  expect(await repo.read('skills/summary/SKILL.design.json')).toBe(created.document.designText);
});
