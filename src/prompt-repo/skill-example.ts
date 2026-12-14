import project from '../../examples/prompt-studio/.prompt-studio/project.json?raw';
import design from '../../examples/prompt-studio/skills/prompt-studio/SKILL.design.json?raw';
import markdown from '../../examples/prompt-studio/skills/prompt-studio/SKILL.md?raw';
import type { ProjectArchive } from './prompt-repo-client';

// Only the Markdown is also shipped to MCP clients. Studio keeps the design and definitions alongside it.
export function skillExample(): ProjectArchive {
  const files = {
    '.prompt-studio/project.json': project,
    'skills/prompt-studio/SKILL.md': markdown,
    'skills/prompt-studio/SKILL.design.json': design,
  };
  return {
    format: 'prompt-studio-project-files@1',
    name: 'Prompt Studio skill',
    files: Object.entries(files).map(([path, text]) => ({
      path,
      base64: btoa(String.fromCharCode(...new TextEncoder().encode(text))),
    })),
  };
}
