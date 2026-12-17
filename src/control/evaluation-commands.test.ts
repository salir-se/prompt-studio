// @module-tag dom
import { expect, it, vi } from 'vitest';
import { studioJson } from '../prompt-repo/prompt-repo-client';
import { buildEvaluationCommands } from './evaluation-commands';

vi.mock('../prompt-repo/prompt-repo-client', () => ({ studioJson: vi.fn() }));

it('keeps per-case tool overrides local when an agent updates the suite', async () => {
  const scope = {
    projectId: 'demo',
    revision: 4,
    rootId: 'hello',
    promptPath: 'prompts/hello.md',
    source: 'hello',
    draft: false,
  };
  const item = { id: 'one', name: 'Greeting', userMessage: 'Hi', inputs: {}, checks: {} };
  const input = { rootId: 'hello', suiteId: 'tests', name: 'Tests', cases: [item] };
  const tools = [{ mode: 'mock', mock: 'private response' }];
  const suite = { id: 'tests', name: 'Tests', promptPath: scope.promptPath, cases: [{ ...item, tools }] };
  const request = vi.mocked(studioJson);
  await expect(buildEvaluationCommands({ ...scope, projectPending: true }).saveSuite(input)).rejects.toThrow(/wait/i);
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce({ suites: [suite] }).mockResolvedValueOnce({ suite });
  const result = await buildEvaluationCommands(scope).saveSuite(input);
  expect(result).toEqual({ id: 'tests', name: 'Tests', caseCount: 1, revision: 4 });
  expect(JSON.parse(request.mock.calls[1][1]!.body!)).toEqual({ projectId: 'demo', revision: 4, suite });
});
