// @vitest-environment node
// @module-tag integration
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const workflow = JSON.parse(
  execFileSync(
    'bun',
    ['--eval', 'console.log(JSON.stringify(Bun.YAML.parse(await Bun.file(".github/workflows/release.yml").text())))'],
    { cwd: root, encoding: 'utf8' },
  ),
);

it('allows verified npm publication independently of Docker with short-lived OIDC authentication', () => {
  const job = workflow.jobs.npm;
  expect(job).toBeDefined();
  expect(job.needs).toBe('verify');
  expect(job.permissions).toEqual({ contents: 'read', 'id-token': 'write' });
  const steps = job.steps;
  expect(
    steps.findIndex((step: { name?: string }) => step.name === 'Smoke-test the npm package under Bun'),
  ).toBeLessThan(steps.findIndex((step: { name?: string }) => step.name === 'Publish to npm with OIDC'));
  expect(JSON.stringify(job)).not.toMatch(/NPM_TOKEN|NPM_CONFIG_TOKEN|bun publish|secrets\./);
  expect(steps.at(-1).run).toContain('npm publish');
  expect(steps.at(-1).run).toContain('.tgz');
  expect(steps.at(-1).env.NPM_CONFIG_PROVENANCE).toBe("${{ github.event_name == 'push' }}");
  expect(workflow.jobs.publish.if).toBe("${{ github.event_name == 'push' }}");
});

it.each([
  ['v1.2.1', true],
  ['v2.0.0', true],
  ['main', false],
  ['v1.2.1-rc.0', false],
  ['v01.2.1', false],
  ['refs/heads/main', false],
  ['v1.2.1; exit 0', false],
  ['v1.2.1\nexit 0', false],
])('rejects unsupported npm release input %j', (tag, valid) => {
  const validation = workflow.jobs.npm.steps[0];
  const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', validation.run], {
    cwd: root,
    env: { ...process.env, RELEASE_TAG: tag },
    encoding: 'utf8',
  });
  expect(result.status === 0, result.stderr).toBe(valid);
});
