// @module-tag dom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { studioJson } from '../prompt-repo/prompt-repo-client';
import { ProjectDefinitionsPanel } from '../prompt-repo/ProjectDefinitionsPanel';
import { emptyProjectDefinitions } from '../prompt-repo/project-definitions';
import { RUN_SETTINGS_CHANGED } from '../run/run-settings-events';
import { McpToolImport } from './McpToolImport';
import { MCP_SERVER } from './mcp-fixtures';
import { useMcpCatalog } from './use-mcp-catalog';

vi.mock('../prompt-repo/prompt-repo-client', () => ({ studioJson: vi.fn() }));
afterEach(() => vi.resetAllMocks());

it('keeps linked MCP schemas read-only and edits a separate copy before saving', async () => {
  // Given a server-owned definition linked to the project.
  const tool = MCP_SERVER.tools[0];
  const originalSchema = structuredClone(tool.inputSchema);
  const linked = { name: tool.name, mcp: { serverId: MCP_SERVER.id, toolName: tool.name } };
  const definitions = { ...emptyProjectDefinitions('Research'), tools: [linked] };
  vi.mocked(studioJson).mockResolvedValue({ servers: [MCP_SERVER] });
  const save = vi.fn(async () => {});
  render(<ProjectDefinitionsPanel kind="tools" definitions={definitions} onSave={save} onClose={vi.fn()} />);
  fireEvent.click(await screen.findByText('Input schema'));
  expect(screen.getByText(/"query"/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Export schema' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Edit lookup_company' })).toBeNull();
  // When the author imports a copy, only the draft receives schema edits.
  fireEvent.click(screen.getByRole('button', { name: 'Browse MCP tools' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Use lookup_company definition' }));
  const schema = within(screen.getByRole('region', { name: 'Input schema editor' }));
  fireEvent.change(schema.getByLabelText('Field name'), { target: { value: 'company' } });
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Save tool' }));
  // Then saving preserves the original link and discovery cache.
  await waitFor(() =>
    expect(save).toHaveBeenCalledExactlyOnceWith({
      ...definitions,
      tools: [
        linked,
        {
          name: 'lookup_company_2',
          description: tool.description,
          inputSchema: { type: 'object', properties: { company: { type: 'string' } }, required: ['company'] },
        },
      ],
    }),
  );
  expect(tool.inputSchema).toEqual(originalSchema);
});

it('shows the linked source without a conflict and imports an independent copy on request', async () => {
  const tool = MCP_SERVER.tools[0];
  const linked = { name: tool.name, mcp: { serverId: MCP_SERVER.id, toolName: tool.name } };
  vi.mocked(studioJson).mockResolvedValue({ servers: [MCP_SERVER] });
  const choose = vi.fn(() => true);
  function Import() {
    return <McpToolImport catalog={useMcpCatalog(true)} projectTools={[linked]} onChoose={choose} disabled={false} />;
  }
  render(<Import />);
  fireEvent.click(await screen.findByRole('button', { name: 'Browse MCP tools' }));
  expect(await screen.findByText(/Already linked as/)).toHaveTextContent('Already linked as lookup_company');
  expect(screen.queryByText(/name conflict/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use lookup_company definition' }));
  expect(choose).toHaveBeenCalledWith({
    name: 'lookup_company_2',
    description: tool.description,
    inputSchema: tool.inputSchema,
  });
});
it('searches discovered tools, normalizes the model alias and collapses the catalog after acceptance', async () => {
  vi.mocked(studioJson).mockResolvedValue({
    servers: [
      {
        ...MCP_SERVER,
        tools: [
          ...MCP_SERVER.tools,
          { ...MCP_SERVER.tools[0], name: 'documents.fetch', description: 'Fetch a document' },
        ],
      },
    ],
  });
  const choose = vi.fn(() => true);
  function Import() {
    return <McpToolImport catalog={useMcpCatalog(true)} projectTools={[]} onChoose={choose} disabled={false} />;
  }
  render(<Import />);
  fireEvent.click(await screen.findByRole('button', { name: 'Browse MCP tools' }));
  const query = await screen.findByLabelText('Find an MCP tool');
  fireEvent.change(query, { target: { value: 'document' } });
  expect(screen.queryByRole('button', { name: 'Use lookup_company definition' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Use documents.fetch definition' }));
  expect(choose).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'documents_fetch', description: 'Fetch a document' }),
  );
  expect(screen.queryByLabelText('Find an MCP tool')).not.toBeInTheDocument();
});

it('flags conflicts after discovery, proposes a free alias and keeps the existing tools intact', async () => {
  const projectTool = { name: 'list_targets', description: 'Existing tool', inputSchema: { type: 'object' } };
  const definitions = {
    ...emptyProjectDefinitions('Tools'),
    tools: [projectTool, { ...projectTool, name: 'list_targets_2' }],
  };
  const save = vi.fn(async () => {});
  const tool = { ...MCP_SERVER.tools[0], name: 'list_targets', description: 'List editor tabs' };
  vi.mocked(studioJson).mockResolvedValue({ servers: [] });
  render(<ProjectDefinitionsPanel kind="tools" definitions={definitions} onSave={save} onClose={vi.fn()} />);
  await screen.findByRole('button', { name: 'Browse MCP tools' });
  expect(screen.queryByText('Name conflict')).not.toBeInTheDocument();

  vi.mocked(studioJson).mockResolvedValue({ servers: [{ ...MCP_SERVER, tools: [tool] }] });
  fireEvent(window, new Event(RUN_SETTINGS_CHANGED));
  await screen.findByText('1 tool name conflict with MCP');
  const [first, second] = screen.getAllByRole('listitem');
  expect(first).toHaveTextContent('Name conflict · Research tools / list_targets');
  expect(second).not.toHaveTextContent('Name conflict');
  fireEvent.click(screen.getByRole('button', { name: 'Browse MCP tools' }));
  const catalog = within(screen.getByRole('region', { name: 'Import MCP tool' }));
  await catalog.findByText('Name conflict');
  expect(catalog.getByText('list_targets_3')).toBeVisible();
  fireEvent.click(catalog.getByRole('button', { name: 'Use list_targets definition' }));
  const name = screen.getByLabelText('Name');
  expect(name).toHaveValue('list_targets_3');
  expect(save).not.toHaveBeenCalled();
  fireEvent.change(name, { target: { value: 'list_targets' } });
  expect(screen.getByRole('button', { name: 'Save tool' })).toBeDisabled();
  fireEvent.change(name, { target: { value: 'list_tabs' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save tool' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith({
      ...definitions,
      tools: [
        ...definitions.tools,
        { name: 'list_tabs', description: tool.description, inputSchema: tool.inputSchema },
      ],
    }),
  );
});

it('detects an alias shared by several MCP sources without repeating an exact match', async () => {
  const tools = [{ ...MCP_SERVER.tools[0], name: 'lookup.company' }];
  vi.mocked(studioJson).mockResolvedValue({
    servers: [MCP_SERVER, { ...MCP_SERVER, id: 'other', name: 'Other', tools }],
  });
  const definitions = {
    ...emptyProjectDefinitions('Tools'),
    tools: [{ name: 'lookup_company', description: 'Existing tool', inputSchema: {} }],
  };
  render(<ProjectDefinitionsPanel kind="tools" definitions={definitions} onSave={vi.fn()} onClose={vi.fn()} />);
  await screen.findByText('1 tool name conflict with MCP');
  expect(screen.getByRole('listitem')).toHaveTextContent(
    'Name conflict · Research tools / lookup_company, Other / lookup.company',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Browse MCP tools' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Use lookup.company definition' }));
  expect(screen.getByLabelText('Name')).toHaveValue('lookup_company_2');
});

it('links the chosen raw name and follows rediscovery without rewriting the project', async () => {
  const local = { name: 'lookup_company', description: 'Local copy', inputSchema: {} };
  const definitions = { ...emptyProjectDefinitions('Research'), tools: [local] };
  const raw = { ...MCP_SERVER.tools[0], name: 'lookup.company', description: 'Original description' };
  const other = { ...MCP_SERVER, id: 'other', name: 'Directory', tools: [raw] };
  vi.mocked(studioJson).mockResolvedValue({ servers: [MCP_SERVER, other] });
  const save = vi.fn(async () => {});
  const props = { kind: 'tools' as const, definitions, onSave: save, onClose: vi.fn() };
  const { rerender } = render(<ProjectDefinitionsPanel {...props} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Follow MCP' }));
  expect(screen.queryByRole('button', { name: 'Follow MCP in bulk' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Follow MCP' }));
  fireEvent.click(screen.getByRole('button', { name: 'Use Directory / lookup.company' }));
  const linked = { ...definitions, tools: [{ name: local.name, mcp: { serverId: other.id, toolName: raw.name } }] };
  await waitFor(() => expect(save).toHaveBeenCalledWith(linked));
  rerender(<ProjectDefinitionsPanel {...props} definitions={linked} />);
  expect(screen.queryByText('Name conflict')).toBeNull();
  expect(screen.getByText('Original description')).toBeVisible();
  vi.mocked(studioJson).mockResolvedValue({
    servers: [MCP_SERVER, { ...other, tools: [{ ...raw, description: 'Updated by server' }] }],
  });
  fireEvent(window, new Event(RUN_SETTINGS_CHANGED));
  expect(await screen.findByText('Updated by server')).toBeVisible();
  expect(save).toHaveBeenCalledTimes(1);
});

it('follows selected MCP tools in one save and requires an explicit source for ambiguous names', async () => {
  const tool = MCP_SERVER.tools[0];
  const server = {
    ...MCP_SERVER,
    tools: [tool, ...['documents.fetch', 'list_targets', 'already_linked'].map((name) => ({ ...tool, name }))],
  };
  const directory = { ...MCP_SERVER, id: 'other', name: 'Directory', tools: [{ ...tool, name: 'lookup.company' }] };
  vi.mocked(studioJson).mockResolvedValue({ servers: [server, directory] });
  const local = (name: string) => ({ name, description: 'Local copy', inputSchema: {} });
  const linked = { name: 'already_linked', mcp: { serverId: server.id, toolName: 'already_linked' } };
  const definitions = {
    ...emptyProjectDefinitions('Research'),
    tools: [local('documents_fetch'), local('lookup_company'), linked, local('list_targets'), local('local_only')],
  };
  const save = vi.fn(async () => {});
  render(<ProjectDefinitionsPanel kind="tools" definitions={definitions} onSave={save} onClose={vi.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Follow MCP in bulk' }));
  const dialog = within(await screen.findByRole('dialog'));
  const documents = dialog.getByRole('checkbox', { name: 'Follow documents_fetch' });
  const targets = dialog.getByRole('checkbox', { name: 'Follow list_targets' });
  const source = dialog.getByRole('combobox', { name: 'Source for lookup_company' });
  expect(documents).toBeChecked();
  expect(targets).toBeChecked();
  expect(source).toHaveValue('');
  expect(dialog.getByRole('button', { name: 'Follow 2 tools' })).toBeEnabled();
  fireEvent.click(dialog.getByRole('button', { name: 'Clear selection' }));
  expect(documents).not.toBeChecked();
  expect(targets).not.toBeChecked();
  fireEvent.click(dialog.getByRole('button', { name: 'Select all' }));
  expect(documents).toBeChecked();
  expect(targets).toBeChecked();
  expect(source).toHaveValue('');
  fireEvent.click(targets);
  expect(dialog.getByRole('button', { name: 'Follow 1 tool' })).toBeEnabled();
  const option = within(source).getByRole('option', { name: 'Directory / lookup.company' });
  fireEvent.change(source, { target: { value: option.getAttribute('value') } });
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole('button', { name: 'Follow 2 tools' }));
  await waitFor(() =>
    expect(save).toHaveBeenCalledExactlyOnceWith({
      ...definitions,
      tools: [
        { name: 'documents_fetch', mcp: { serverId: server.id, toolName: 'documents.fetch' } },
        { name: 'lookup_company', mcp: { serverId: directory.id, toolName: 'lookup.company' } },
        linked,
        local('list_targets'),
        local('local_only'),
      ],
    }),
  );
});
