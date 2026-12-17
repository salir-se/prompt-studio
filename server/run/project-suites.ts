import { type } from 'arktype';
import type { MemoryRepository } from '../../src/prompt-repo/memory-repository';
import { readWorkspacePrompt } from '../../src/prompt-repo/workspace-document';
import type { EvalSuite } from '../../src/run/contracts';
import { digest, type StoredSuite, type createEvalStore } from './eval-store';
import { suiteRequest, uniqueIds, validated } from './eval-validation';
import { assertPromptPath } from './eval-versions';
import type { RunEngine } from './run-engine';

const format = 'prompt-studio-suite@1';
const request = type({
  '+': 'reject',
  projectId: 'string > 0',
  revision: 'number.integer >= 0',
  promptPath: 'string > 0',
  action: "'preview' | 'list' | 'import'",
  'suiteId?': 'string > 0',
});

function folder(promptPath: string) {
  return `.prompt-studio/suites/${promptPath.slice(0, -3)}/`;
}
function filePath(suite: EvalSuite) {
  return `${folder(suite.promptPath)}${digest(suite.id)}.json`;
}

async function privateInputs(repo: MemoryRepository, promptPath: string) {
  const { documents, definitions } = await repo.describe();
  const document = documents.find((doc) => doc.path === promptPath);
  if (!document) throw new Error('Choose an existing prompt.');
  const design = readWorkspacePrompt(document.text, document.designText)?.design;
  return new Set(
    [...definitions.variables, ...(design?.variables ?? [])]
      .filter((variable) => variable.lifecycle === 'server-only' || variable.presentation === 'redacted')
      .map((variable) => variable.name),
  );
}

// Only user-authored test fields travel. Tool bindings can contain mock responses and server IDs.
function portable(suite: EvalSuite, privateNames: Set<string>): EvalSuite {
  const { id, name, promptPath } = suite;
  return {
    id,
    name,
    promptPath,
    cases: suite.cases.map((item) => {
      const { id, name, inputs, userMessage, expected, checks } = item;
      for (const key of Object.keys(inputs)) {
        if (
          privateNames.has(key) ||
          /(api[_-]?key|password|secret|access[_-]?token|authorization|private[_-]?key)/i.test(key)
        )
          throw new Error('Remove private inputs from the suite before sharing it.');
      }
      return { id, name, inputs, userMessage, ...(expected === undefined ? {} : { expected }), checks };
    }),
  };
}

export async function projectSuites(engine: RunEngine, store: ReturnType<typeof createEvalStore>, body: unknown) {
  const { projectId, revision, promptPath, action, suiteId } = validated(request, body);
  assertPromptPath(promptPath);
  const repo = await engine.assertProject(projectId, revision);
  const privateNames = await privateInputs(repo, promptPath);
  const files = (await repo.allFiles()).filter((path) => path.startsWith(folder(promptPath)) && path.endsWith('.json'));
  async function read(path: string) {
    const text = await repo.read(path);
    if (Buffer.byteLength(text) > 1024 * 1024) throw new Error('The shared suite exceeds 1 MiB.');
    const data = JSON.parse(text);
    if (data?.format !== format || Object.keys(data).some((key) => key !== 'format' && key !== 'suite'))
      throw new Error('Unsupported suite format.');
    const { suite } = validated(suiteRequest, { projectId, revision, suite: data.suite });
    uniqueIds(suite.cases);
    if (
      suite.promptPath !== promptPath ||
      filePath(suite) !== path ||
      suite.cases.some((item) => item.tools !== undefined)
    )
      throw new Error('The file has an invalid suite ID, prompt or tool settings.');
    return portable(suite, privateNames);
  }
  if (action === 'list') {
    const suites: EvalSuite[] = [];
    const invalid: string[] = [];
    for (const path of files) {
      try {
        suites.push(await read(path));
      } catch {
        invalid.push(path);
      }
    }
    return { suites, invalid };
  }
  if (!suiteId) throw new Error('Choose a suite.');
  const local = await store.read<StoredSuite>(projectId, 'suites', suiteId);
  if (action === 'preview') {
    if (!local || local.suite.promptPath !== promptPath) throw new Error('Choose a saved suite for this prompt.');
    const suite = portable(local.suite, privateNames);
    const path = filePath(suite);
    const previous = files.includes(path) ? await read(path) : null;
    const text = JSON.stringify({ format, suite }, null, 2) + '\n';
    if (Buffer.byteLength(text) > 1024 * 1024) throw new Error('The shared suite exceeds 1 MiB.');
    return { path, text, previous };
  }
  const path = folder(promptPath) + digest(suiteId) + '.json';
  if (!files.includes(path)) throw new Error('Choose a shared suite for this prompt.');
  const suite = await read(path);
  if (local) throw new Error('A local suite already uses this ID. Import stopped to protect local edits.');
  await engine.assertProject(projectId, revision);
  try {
    await store.write(projectId, 'suites', suite.id, { suite, versions: [suite] }, true);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST')
      throw new Error('The local suite changed. Review it again.', { cause: error });
    throw error;
  }
  return { suite };
}
