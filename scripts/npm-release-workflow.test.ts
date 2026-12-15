// @vitest-environment node
// @module-tag integration
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
function readWorkflow(name: 'ci' | 'release') {
  return JSON.parse(
    execFileSync(
      'bun',
      ['--eval', `console.log(JSON.stringify(Bun.YAML.parse(await Bun.file(".github/workflows/${name}.yml").text())))`],
      { cwd: root, encoding: 'utf8' },
    ),
  );
}

const workflow = readWorkflow('release');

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

it('publishes the tested PR tarball only when the smoke test succeeds', () => {
  const ci = readWorkflow('ci');
  const job = ci.jobs.preview;
  expect(job.if).toBe("github.event_name == 'pull_request'");
  expect(job.needs).toBe('check');
  expect(job.permissions ?? ci.permissions).toEqual({ contents: 'read' });
  const run = (status: number) =>
    spawnSync(
      'bash',
      [
        '-e',
        '-c',
        `
      bun() {
        echo "$*"
        if [[ "$2" == smoke:npm-package ]]; then return ${status}; fi
      }
      ${job.steps.at(-1).run}
    `,
      ],
      { cwd: root, env: { ...process.env, VERSION: '0.0.0-preview.abc123' }, encoding: 'utf8' },
    );
  const failed = run(1);
  expect(failed.status).toBe(1);
  expect(failed.stdout).not.toContain('pkg-pr-new');
  const passed = run(0);
  expect(passed.status).toBe(0);
  const tarball = './.output/prompt-studio-npm/package/salir-prompt-studio-0.0.0-preview.abc123.tgz';
  expect(passed.stdout.trim().split('\n')).toEqual([
    `run smoke:npm-package -- ${tarball}`,
    expect.stringMatching(/^run pkg-pr-new publish /),
  ]);
  expect(passed.stdout.trim().endsWith(tarball)).toBe(true);
});

it('isolates GHCR pushes and limits manual recovery to the selected registry', () => {
  const { ghcr, dockerhub, publish, npm } = workflow.jobs;
  expect(workflow.on.workflow_dispatch.inputs.target).toMatchObject({ default: 'npm', options: ['npm', 'ghcr'] });
  expect(ghcr.if).toBe("${{ github.event_name == 'push' || inputs.target == 'ghcr' }}");
  expect(npm.if).toBe("${{ github.event_name == 'push' || inputs.target == 'npm' }}");
  expect(dockerhub.if).toBe(publish.if);
  expect(ghcr.permissions).toEqual({ contents: 'read', packages: 'write' });
  expect(ghcr.steps[0].run).toContain('releases/latest');
  expect(ghcr.steps[1].with.ref).toBe(workflow.jobs.verify.with.ref);
  expect(JSON.stringify(ghcr)).not.toContain('DOCKERHUB_TOKEN');
  for (const [job, image] of [
    [ghcr, 'ghcr.io/salir-se/prompt-studio'],
    [dockerhub, 'docker.io/salirse/prompt-studio'],
  ]) {
    expect(job.needs).toBe('verify');
    expect(job.steps.at(-1).with.tags.trim().split('\n')).toEqual([image + ':${{ env.VERSION }}', image + ':latest']);
  }
});
