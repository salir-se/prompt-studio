import type { BlockChange } from './refresh-blocks';

export interface RefreshDecision {
  source: string;
  choice: 'keep' | 'source' | 'manual' | 'remove';
  text?: string;
}

export interface RefreshRequest {
  action: 'preview' | 'apply' | 'rollback';
  prefix?: string;
  previous?: string;
  token?: string;
  decisions?: RefreshDecision[];
}

export interface RefreshEntry {
  prefix: string;
  previous: string;
  incoming: string;
  checkpoint: string;
  revision: number;
  token: string;
  decisions: { source: string; path: string; choice: RefreshDecision['choice']; digest: string | null }[];
  rolledBack?: boolean;
}

export interface RefreshDocument {
  source: string;
  path: string;
  previous: string | null;
  incoming: string | null;
  draft: string | null;
  hashes: { previous: string | null; incoming: string | null; draft: string | null; metadata: string | null };
  conflict: boolean;
  blocks: BlockChange[];
  localChanges: BlockChange[];
  review: {
    tools: string[];
    graph: string[];
    checks: string[];
    detached: string[];
    suites: string[];
    evaluations: string[];
  };
}

export interface RefreshReport {
  token: string;
  previous: string;
  incoming: string;
  revision: number;
  prefix: string;
  documents: RefreshDocument[];
  unmatched: { path: string; previous: string | null; incoming: string | null }[];
  dependencies: { path: string; previous: string | null; incoming: string | null; draft: string | null }[];
  unsaved: boolean;
}
