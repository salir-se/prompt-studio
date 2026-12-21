export interface StartupFile {
  path: string;
  importDepth?: number;
  reason: string;
  local?: boolean;
  metadata?: boolean;
  fork?: boolean;
  delegated?: boolean;
}

export interface ClaudeStartup {
  folders: string[];
  folder: string;
  configuration: string[];
  startup: StartupFile[];
  later: StartupFile[];
  warnings: string[];
  preview?: { path: string; text: string; references?: string[] };
}

export function startupImportFiles(plan: ClaudeStartup) {
  function shareable(file: StartupFile) {
    return !file.local && !/(^|\/)CLAUDE\.local\.md$/i.test(file.path);
  }
  return { startup: plan.startup.filter(shareable), later: plan.later.filter(shareable) };
}
