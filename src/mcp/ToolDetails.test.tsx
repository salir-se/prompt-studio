// @module-tag dom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { studioJson } from '../prompt-repo/prompt-repo-client';
import { MCP_SERVER } from './mcp-fixtures';
import { ToolDetails } from './ToolDetails';

vi.mock('../prompt-repo/prompt-repo-client', () => ({ studioJson: vi.fn() }));
afterEach(() => vi.resetAllMocks());

const link = { name: 'lookup_company', mcp: { serverId: MCP_SERVER.id, toolName: 'lookup.company' } };
const linkedTool = { ...MCP_SERVER.tools[0], name: 'lookup.company', description: 'Linked directory' };

it('shows only the linked server and raw tool even when other names normalize to the same alias', async () => {
  vi.mocked(studioJson).mockResolvedValue({
    servers: [
      { ...MCP_SERVER, id: 'other', name: 'Other', tools: [linkedTool] },
      { ...MCP_SERVER, tools: [...MCP_SERVER.tools, linkedTool] },
    ],
  });
  render(<ToolDetails name={link.name} projectTools={[link]} />);
  expect(await screen.findByText('MCP · Research tools / lookup.company')).toBeVisible();
  expect(screen.getByText('Linked directory')).toBeVisible();
  expect(screen.getAllByText('Input schema')).toHaveLength(1);
  expect(screen.queryByText('MCP name conflict')).not.toBeInTheDocument();
});

it('warns when the exact link disappears and never substitutes another tool or server', async () => {
  vi.mocked(studioJson).mockResolvedValue({
    servers: [MCP_SERVER, { ...MCP_SERVER, id: 'other', name: 'Other', tools: [linkedTool] }],
  });
  render(<ToolDetails name={link.name} projectTools={[link]} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Linked MCP tool “lookup.company” is unavailable');
  expect(screen.queryByText('Input schema')).not.toBeInTheDocument();
  expect(screen.queryByText('MCP name conflict')).not.toBeInTheDocument();
});

it('identifies each server behind a shared tool name without invoking any tool', async () => {
  vi.mocked(studioJson).mockResolvedValue({
    servers: [MCP_SERVER, { ...MCP_SERVER, id: 'second', name: 'Directory' }],
  });
  render(<ToolDetails name="lookup_company" projectTools={[]} />);
  expect(await screen.findByText('MCP name conflict')).toBeVisible();
  expect(screen.getByText('MCP · Research tools')).toBeVisible();
  expect(screen.getByText('MCP · Directory')).toBeVisible();
  expect(screen.getAllByText('Input schema')).toHaveLength(2);
  fireEvent.click(screen.getAllByText('Input schema')[0]);
  expect(screen.getAllByText('Export schema')).toHaveLength(2);
  expect(screen.queryByText('Import schema')).toBeNull();
  expect(studioJson).toHaveBeenCalledExactlyOnceWith('/__studio/run/mcp-servers');
});

it('keeps the project definition visible when discovery is unavailable and supports retry', async () => {
  vi.mocked(studioJson)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ servers: [MCP_SERVER] });
  render(
    <ToolDetails
      name="lookup_company"
      projectTools={[{ name: 'lookup_company', description: 'Local directory', inputSchema: {} }]}
    />,
  );
  const retry = await screen.findByRole('button', { name: 'Retry' });
  expect(screen.getByText('Local directory')).toBeVisible();
  fireEvent.click(retry);
  expect(await screen.findByText('MCP name conflict')).toBeVisible();
  expect(screen.getByText('Local directory')).toBeVisible();
});
