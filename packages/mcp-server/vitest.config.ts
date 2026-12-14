import { defineConfig } from 'vitest/config';
import { TEST_KIND_TAGS } from '../../vitest.kinds.ts';

export default defineConfig({
  // Vite equivalent of Bun’s text import attribute.
  resolve: { alias: [{ find: /SKILL\.md$/, replacement: 'SKILL.md?raw' }] },
  test: {
    // Persist transformed modules across runs (per-project cache; see vitest.monorepo.ts).
    fsModuleCache: true,
    tags: TEST_KIND_TAGS,
  },
});
