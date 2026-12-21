import { createLoader, createSerializer, parseAsString as id, parseAsStringLiteral as oneOf } from 'nuqs';

const disclosure = oneOf(['open', 'closed']);
const flag = oneOf(['1']);

// Share only navigation state. Keep the query in the fragment so project and
// document identifiers aren't sent to the HTTP server on each page load.
const links = {
  project: id,
  configuration: id,
  doc: id,
  variant: id,
  node: id,
  edit: id,
  file: id,
  sourceFile: id,
  filePreview: flag,
  readPrompt: id,
  readFile: id,
  readFinal: id,
  view: oneOf(['write', 'graph']),
  explorer: disclosure,
  outline: oneOf(['actions', 'add', 'child']),
  dialog: oneOf(['new', 'adopt', 'adapt', 'export', 'edit', 'context', 'startup']),
  sequence: id,
  launch: id,
  instruction: id,
  effects: oneOf(['Host', 'Parent', 'Delegated', 'Disabled']),
  panel: oneOf([
    'design',
    'final-prompt',
    'tools',
    'variables',
    'verify',
    'history',
    'help',
    'prompts',
    'run',
    'evaluate',
  ]),
  section: id,
  scope: id,
  tab: oneOf(['findings', 'checks', 'ai']),
  profile: id,
  rule: id,
  coverage: disclosure,
  resultDetails: disclosure,
  projectTab: oneOf(['project', 'versions', 'share']),
  versions: oneOf(['automatic', 'named']),
  versionDocument: id,
  otherProjects: disclosure,
  githubAccess: disclosure,
  publishBranch: disclosure,
  preview: flag,
  notes: flag,
  note: id,
  selection: id,
  anchor: id,
  compose: oneOf(['edit', 'comment', 'annotate', 'jump', 'insert', 'workflow']),
  workflow: id,
  workflowDesign: disclosure,
  sampleAxis: oneOf(['input']),
  final: oneOf(['source']),
  designJson: disclosure,
  dependencies: disclosure,
  inputs: disclosure,
  request: disclosure,
  definition: id,
  variableOptions: disclosure,
  filter: oneOf(['used']),
  mcpBrowser: disclosure,
  followBatch: disclosure,
  follow: id,
  config: oneOf(['list', 'create', 'duplicate', 'rename']),
  configId: id,
  settings: oneOf(['appearance', 'execution', 'mcp']),
  server: id,
  shortcuts: oneOf(['guide']),
  menu: oneOf(['help', 'file', 'more']),
  helpGuide: disclosure,
  runTab: oneOf(['single', 'suites', 'compare', 'settings']),
  dock: oneOf(['minimized', 'expanded']),
  runId: id,
  evaluationId: id,
  suiteId: id,
  testId: id,
  results: oneOf(['attention']),
  attachments: disclosure,
  responses: disclosure,
  tag: disclosure,
  capturedSetup: disclosure,
  capturedTools: disclosure,
  systemInstructions: disclosure,
};
export type LinkKey = keyof typeof links;
const load = createLoader(links);
const serialize = createSerializer(links);
export function linkParams(input: URLSearchParams) {
  const params = new URLSearchParams(serialize(load(input)));
  params.sort();
  return params;
}

// Short paths are shorthand for the same nuqs fields. Put secondary UI
// state in the query so a panel can be opened over either editor view.
export function readLink(hash: string) {
  if (hash.startsWith('#studio?')) return linkParams(new URLSearchParams(hash.slice(8)));
  if (!hash.startsWith('#/')) return new URLSearchParams();
  const [path, query] = hash.slice(2).split('?');
  const params = new URLSearchParams(query);
  let parts: string[];
  try {
    parts = path.split('/').map(decodeURIComponent);
  } catch {
    return new URLSearchParams();
  }
  if (parts[0] === 'doc' && parts[1]) {
    params.set('doc', parts[1]);
    parts = parts.slice(2);
  }
  const [page, detail] = parts;
  if (page === 'mcp' || page === 'models') params.set('settings', page === 'mcp' ? 'mcp' : 'execution');
  else if (page === 'checks' || page === 'tests') {
    params.set('panel', page === 'checks' ? 'verify' : 'evaluate');
    if (page === 'checks') params.set('tab', 'checks');
    else params.set('runTab', 'suites');
  } else if (page === 'settings') params.set('settings', detail || 'appearance');
  else if (page === 'shortcuts') params.set('shortcuts', 'guide');
  else if (
    page === 'new' ||
    page === 'adopt' ||
    page === 'adapt' ||
    page === 'export' ||
    page === 'context' ||
    page === 'startup'
  )
    params.set('dialog', page);
  else if (page === 'project' || page === 'versions' || page === 'share') {
    params.set('panel', 'prompts');
    params.set('projectTab', page);
  } else if (page === 'write' || page === 'graph') {
    params.set('view', page);
    if (detail) params.set('node', 'section:' + detail);
  } else if (page === 'edit' && detail) {
    params.set('dialog', 'edit');
    params.set('edit', 'section:' + detail);
  } else if (page === 'notes') {
    params.set('notes', '1');
    if (detail) params.set('note', detail);
  } else if (page) {
    params.set('panel', page);
    if (page === 'verify' && detail) params.set('tab', detail);
    if (page === 'design' && detail) params.set('section', detail);
    if ((page === 'run' || page === 'evaluate') && detail) params.set('runTab', detail);
  }
  return linkParams(params);
}

export function formatLink(input: URLSearchParams) {
  const params = linkParams(input);
  const parts: string[] = [];
  function take(key: LinkKey) {
    const value = params.get(key);
    params.delete(key);
    return value;
  }
  function append(key: LinkKey) {
    const value = take(key);
    if (value) parts.push(value);
  }
  const panel = params.get('panel');
  const edit = params.get('edit');
  if (params.has('settings')) {
    parts.push('settings');
    append('settings');
  } else if (take('shortcuts')) parts.push('shortcuts');
  else {
    if (params.has('doc')) {
      parts.push('doc');
      append('doc');
    }
    if (edit?.startsWith('section:') && params.get('dialog') === 'edit') {
      parts.push('edit', edit.slice(8));
      take('edit');
      take('dialog');
      if (params.get('node') === edit) take('node');
    } else if (params.has('dialog') && params.get('dialog') !== 'edit') append('dialog');
    else if (panel === 'prompts' && params.has('projectTab')) {
      take('panel');
      append('projectTab');
    } else if (panel) {
      append('panel');
      if (panel === 'verify') append('tab');
      if (panel === 'design') append('section');
      if (panel === 'run' || panel === 'evaluate') append('runTab');
    } else if (take('notes')) {
      parts.push('notes');
      append('note');
    } else if (params.has('view')) {
      append('view');
      const node = params.get('node');
      if (node?.startsWith('section:')) {
        parts.push(node.slice(8));
        take('node');
      }
    }
  }
  return '#/' + parts.map(encodeURIComponent).join('/') + (params.size ? '?' + params : '');
}
