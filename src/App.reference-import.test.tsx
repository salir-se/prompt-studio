// @module-tag dom
import { expect, it, vi } from 'vitest';
import { appTests } from './App.test-harness';
import type { ProjectPatch } from './hooks/use-workspace-project';
import { emptyProjectDefinitions } from './prompt-repo/project-definitions';
import type { WorkspaceProject } from './prompt-repo/prompt-repo-client';
import { createWorkspacePrompt } from './prompt-repo/workspace-document';

appTests(
  ({
    byTestId,
    queryByTestId,
    click,
    findArticleByLabel,
    findButtonByAccessibleName,
    setTextareaValue,
    flushUntil,
    renderApp,
  }) => {
    it('updates Graph from auto-imported paths in prompt and referenced file draft responses', async () => {
      // Given two links with no project copies yet
      const guide = 'docs/ps-vocabulary.md';
      const rules = 'docs/rules.md';
      const { document: prompt } = createWorkspacePrompt({
        id: 'claude',
        title: 'Claude',
        configuration: 'Default',
        tool: '',
        variable: '',
      });
      let project: WorkspaceProject = {
        ok: true,
        open: true,
        name: 'Example',
        branch: 'main',
        projectId: 'example',
        revision: 0,
        projectRoot: '/checkout',
        refresh: { startup: true, history: [] },
        definitions: { ...emptyProjectDefinitions('Example'), documentSources: { claude: ['CLAUDE.md'] } },
        documents: [
          { id: 'claude', title: 'Claude', ...prompt, text: `# Mission\n[Guide](${guide}) [Rules](${rules})` },
        ],
        files: [prompt.path],
      };
      document.head.insertAdjacentHTML('beforeend', '<meta name="studio-workspace" content="true">');
      vi.stubGlobal(
        'fetch',
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = new URL(String(input), 'http://localhost');
          if (url.pathname.endsWith('/source-references')) {
            // After the second save, the UI must be able to rely on the returned project files alone.
            if (project.revision === 2) return Response.json({ error: 'Checkout unavailable' }, { status: 503 });
            return Response.json({ source: 'CLAUDE.md', files: [guide, rules] });
          }
          if (url.pathname.endsWith('/file'))
            return Response.json({ path: guide, text: 'Vocabulary', hash: 'baseline' });
          if (url.pathname.endsWith('/draft')) {
            const patch: ProjectPatch = JSON.parse(String(init?.body));
            const edited = patch.documents?.find((file) => file.path === prompt.path);
            const text = edited?.text ?? patch.files?.[0]?.text;
            const imported = [guide, rules].filter((path) => text?.includes('@' + path));
            project = {
              ...project,
              revision: project.revision + 1,
              files: [...(project.files ?? []), ...imported],
              documents: project.documents.map((doc) => ({ ...doc, ...edited })),
            };
          }
          return Response.json(project);
        }),
      );
      renderApp();
      await flushUntil(() => !!queryByTestId('prompt-root-claude'));
      click(byTestId('prompt-root-claude'));
      click(findButtonByAccessibleName(document.body, 'Graph'));
      const node = (path: string) => document.querySelector(`.react-flow__node[data-id="file:${path}"]`);
      await flushUntil(() => node(guide)?.textContent === `Source: ${guide}`);
      const canvas = byTestId('prompt-graph-canvas');

      // When the user applies an explicit load in the prompt
      click(findButtonByAccessibleName(findArticleByLabel('Mission'), 'Edit section'));
      setTextareaValue(
        document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Mission markdown"]')!,
        `[PS vocabulary, feature names](@${guide}) [Rules](${rules})`,
      );
      click(findButtonByAccessibleName(document.body, 'Apply'));
      await flushUntil(
        () => node(guide)?.textContent === `Found: ${guide}` && node(rules)?.textContent === `Source: ${rules}`,
      );

      // Then saving a second dependency from the project copy updates the same canvas
      click(node(guide)!);
      const field = 'textarea[aria-label="Referenced file contents"]';
      await flushUntil(() => !!document.querySelector(field));
      setTextareaValue(document.querySelector<HTMLTextAreaElement>(field)!, `Read @${rules}`);
      click(findButtonByAccessibleName(document.body, 'Save file'));
      await flushUntil(() => node(rules)?.textContent === `Found: ${rules}`);
      expect(node(guide)?.textContent).toBe(`Found: ${guide}`);
      expect(byTestId('prompt-graph-canvas')).toBe(canvas);
      expect(project.revision).toBe(2);
    });
  },
);
