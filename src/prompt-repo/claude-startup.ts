export interface StartupFile {
  path: string;
  reason: string;
  local?: boolean;
  metadata?: boolean;
}

export interface ClaudeStartup {
  folders: string[];
  folder: string;
  configuration: string[];
  startup: StartupFile[];
  later: StartupFile[];
  warnings: string[];
  preview?: { path: string; text: string };
}
