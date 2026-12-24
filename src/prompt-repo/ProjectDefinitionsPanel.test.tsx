// @module-tag dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StudioLinks, useLinkReady } from '../hooks/studio-links';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectDefinitionsPanel } from './ProjectDefinitionsPanel';
import { exportDefinitions } from './definition-transfer';
import type { ProjectDefinitions, ProjectVariable } from './project-definitions';

const variable: ProjectVariable = {
  name: 'company',
  purpose: 'Company name',
  sample: 'Example',
  required: true,
  lifecycle: 'runtime',
  encoding: 'xml-text',
  presentation: 'placeholder',
};
const project: ProjectDefinitions = {
  format: 'prompt-studio-project@1',
  name: 'Sales',
  variables: [variable],
  tools: [],
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const lookupTool = { name: 'lookup', description: 'Look up a company', inputSchema: { type: 'object' } };
function stubEmptyCatalog() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ servers: [] })),
  );
}

function upload(text: string, kind = 'variables') {
  const file = new File([text], `${kind}.json`, { type: 'application/json' });
  fireEvent.change(screen.getByLabelText(`Upload ${kind} JSON`), { target: { files: [file] } });
}

function Harness({
  initial = project,
  kind = 'variables',
  save = async () => {},
}: {
  initial?: ProjectDefinitions;
  kind?: 'variables' | 'tools';
  save?: (value: ProjectDefinitions) => Promise<void>;
}) {
  useLinkReady(true);
  const [definitions, setDefinitions] = useState(initial);
  return (
    <ProjectDefinitionsPanel
      kind={kind}
      definitions={definitions}
      onClose={vi.fn()}
      onSave={async (next) => {
        await save(next);
        setDefinitions(next);
      }}
    />
  );
}

describe('ProjectDefinitionsPanel', () => {
  it('links to an existing variable without saving or exposing edited fields', async () => {
    const original = location.href;
    const save = vi.fn();
    try {
      history.replaceState(null, '', '#studio?definition=edit.company&variableOptions=open');
      render(
        <StudioLinks>
          <Harness save={save} />
        </StudioLinks>,
      );
      expect(screen.getByLabelText('Name')).toHaveValue('company');
      expect(screen.getByText('Advanced settings').closest('details')).toHaveAttribute('open');
      fireEvent.change(screen.getByLabelText('Example value'), { target: { value: 'private' } });
      await waitFor(() => expect(location.hash).toBe('#/?definition=edit.company&variableOptions=open'));
      expect(save).not.toHaveBeenCalled();
    } finally {
      cleanup();
      history.replaceState(null, '', original);
    }
  });

  it('imports after preview and explicit conflict choice, saves, and exports an equivalent collection', async () => {
    const saved = vi.fn(async (_value: ProjectDefinitions) => {});
    const source = {
      ...project,
      variables: [
        { ...variable, purpose: 'Imported purpose' },
        { ...variable, name: 'region', purpose: 'Region' },
      ],
    };
    render(<Harness save={saved} />);
    upload(exportDefinitions(source, 'variables'));
    await screen.findByRole('region', { name: 'Import preview' });
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Import into project' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('When a name already exists'), { target: { value: 'replace' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import into project' }));
    await screen.findByText('Saved to this project.');
    expect(saved).toHaveBeenCalledWith(source);
    expect(exportDefinitions(saved.mock.calls[0][0], 'variables')).toBe(exportDefinitions(source, 'variables'));
    expect(screen.getByRole('heading', { name: 'region' })).toBeInTheDocument();
  });

  it('keeps existing definitions when requested and still adds new names', async () => {
    const saved = vi.fn(async (_value: ProjectDefinitions) => {});
    render(<Harness save={saved} />);
    upload(
      exportDefinitions(
        {
          ...project,
          variables: [
            { ...variable, purpose: 'Replacement' },
            { ...variable, name: 'region' },
          ],
        },
        'variables',
      ),
    );
    await screen.findByRole('region', { name: 'Import preview' });
    fireEvent.change(screen.getByLabelText('When a name already exists'), { target: { value: 'keep' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import into project' }));
    await waitFor(() => expect(saved).toHaveBeenCalledOnce());
    expect(saved.mock.calls[0][0].variables).toEqual([variable, { ...variable, name: 'region' }]);
  });

  it.each([
    '{invalid',
    JSON.stringify({ format: 'prompt-studio-variables@1', variables: [variable, variable] }),
    JSON.stringify({
      format: 'prompt-studio-variables@1',
      variables: [{ ...variable, lifecycle: 'server-only', sample: 'secret' }],
    }),
  ])('invalid uploads leave the project unchanged', async (text) => {
    const saved = vi.fn();
    render(<Harness save={saved} />);
    upload(text);
    await screen.findByRole('alert');
    if (text === '{invalid')
      expect(screen.getByRole('alert')).toHaveTextContent(
        'This file is not valid JSON. Choose a variables JSON export and try again.',
      );
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'company' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Import preview' })).not.toBeInTheDocument();
  });

  it('creates a variable with safe defaults and retains edits when saving fails', async () => {
    const saved = vi.fn().mockRejectedValueOnce(new Error('Disk is full. Try again.')).mockResolvedValueOnce(undefined);
    render(<Harness save={saved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add variable' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'region' } });
    fireEvent.change(screen.getByLabelText('Purpose'), { target: { value: 'Target region' } });
    fireEvent.change(screen.getByLabelText('Example value'), { target: { value: 'Stockholm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save variable' }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Example value')).toHaveValue('Stockholm');
    fireEvent.click(screen.getByRole('button', { name: 'Save variable' }));
    await screen.findByText('Saved to this project.');
    expect(saved.mock.calls[1][0].variables[1]).toEqual({
      ...variable,
      name: 'region',
      purpose: 'Target region',
      sample: 'Stockholm',
    });
  });

  it('imports and edits tools with their input schemas', async () => {
    stubEmptyCatalog();
    const saved = vi.fn(async (_value: ProjectDefinitions) => {});
    const tool = {
      name: 'lookup',
      description: 'Find a company',
      inputSchema: { type: 'object', properties: { name: { type: 'string' } } },
    };
    render(<Harness kind="tools" save={saved} />);
    upload(JSON.stringify({ format: 'prompt-studio-tools@1', tools: [tool] }), 'tools');
    await screen.findByRole('region', { name: 'Import preview' });
    fireEvent.click(screen.getByRole('button', { name: 'Import into project' }));
    await screen.findByText('Saved to this project.');
    expect(saved.mock.calls[0][0].tools).toEqual([tool]);
    fireEvent.click(screen.getByRole('button', { name: 'Edit lookup' }));
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Input JSON Schema/ }), {
      target: { value: '{"type":"object","required":["name"]}' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save tool' }));
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
    expect(saved.mock.calls[1][0].tools[0].inputSchema).toEqual({ type: 'object', required: ['name'] });
  });

  it('creates a project tool from fields and blocks invalid nested rules until repaired', async () => {
    // Given a local tool with a new input field.
    stubEmptyCatalog();
    const saved = vi.fn(async (_value: ProjectDefinitions) => {});
    render(<Harness kind="tools" save={saved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add tool' }));
    expect(screen.getByLabelText('Name')).toHaveFocus();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'lookup' } });
    fireEvent.change(screen.getByLabelText('Tool description'), { target: { value: 'Look up an ID' } });
    const schema = within(screen.getByRole('region', { name: 'Input schema editor' }));
    fireEvent.click(schema.getByRole('button', { name: 'Add field' }));
    fireEvent.change(schema.getByLabelText('Field name'), { target: { value: 'id' } });
    fireEvent.click(schema.getByLabelText('Required'));
    // When the pattern is invalid, even a direct form submission must not save a stale schema.
    const save = screen.getByRole('button', { name: 'Save tool' });
    fireEvent.change(schema.getByLabelText('Pattern'), { target: { value: '[' } });
    expect(save).toBeDisabled();
    fireEvent.submit(screen.getByLabelText('Name').closest('form')!);
    expect(saved).not.toHaveBeenCalled();
    // Then the repaired schema saves with the rest of the definition.
    fireEvent.change(schema.getByLabelText('Pattern'), { target: { value: '^ID-' } });
    fireEvent.click(save);
    await screen.findByText('Saved to this project.');
    expect(saved.mock.calls[0][0].tools).toEqual([
      {
        name: 'lookup',
        description: 'Look up an ID',
        inputSchema: {
          type: 'object',
          properties: { id: { type: 'string', pattern: '^ID-' } },
          required: ['id'],
          additionalProperties: false,
        },
      },
    ]);
  });

  it('protects invalid source and pending schema imports until the draft is explicitly replaced', async () => {
    // Given an existing tool with incomplete schema text.
    stubEmptyCatalog();
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal('confirm', confirm);
    const saved = vi.fn();
    render(<Harness kind="tools" save={saved} initial={{ ...project, tools: [lookupTool] }} />);
    const edit = screen.getByRole('button', { name: 'Edit lookup' });
    fireEvent.click(edit);
    expect(screen.getByLabelText('Tool description')).toHaveFocus();
    const save = screen.getByRole('button', { name: 'Save tool' });
    fireEvent.click(screen.getByRole('button', { name: 'JSON' }));
    const source = screen.getByRole('textbox', { name: 'Input JSON Schema' });
    fireEvent.change(source, { target: { value: '{' } });
    expect(save).toBeDisabled();
    // When the first replacement is declined, keep the text. Confirming a second attempt resets the editor.
    fireEvent.click(edit);
    expect(confirm).toHaveBeenCalledOnce();
    expect(source).toHaveValue('{');
    confirm.mockReturnValueOnce(true);
    fireEvent.click(edit);
    expect(screen.getByRole('button', { name: 'Root' })).toBeInTheDocument();
    expect(save).toBeEnabled();
    // Then an unfinished import also blocks saving and participates in the discard guard.
    const schema = within(screen.getByRole('region', { name: 'Input schema editor' }));
    fireEvent.click(schema.getByRole('button', { name: 'Import schema' }));
    fireEvent.change(schema.getByLabelText('Schema JSON'), { target: { value: '{"type":"object"}' } });
    expect(save).toBeDisabled();
    fireEvent.click(edit);
    expect(confirm).toHaveBeenCalledTimes(3);
    fireEvent.submit(screen.getByLabelText('Name').closest('form')!);
    expect(saved).not.toHaveBeenCalled();
    fireEvent.click(schema.getByRole('button', { name: 'Cancel' }));
    expect(save).toBeEnabled();
    expect(screen.getByText('No changes yet')).toBeInTheDocument();
  });

  it('infers a local schema and retries a failed save without retaining the sample', async () => {
    // Given a project tool and a JSON sample that stays local to the preview.
    stubEmptyCatalog();
    const saved = vi.fn().mockRejectedValueOnce(new Error('Try again.')).mockResolvedValueOnce(undefined);
    render(<Harness kind="tools" save={saved} initial={{ ...project, tools: [lookupTool] }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit lookup' }));
    const schema = within(screen.getByRole('region', { name: 'Input schema editor' }));
    fireEvent.click(schema.getByText('Infer from sample'));
    fireEvent.change(schema.getByLabelText('JSON sample'), { target: { value: '{"company":"Example Ltd"}' } });
    fireEvent.click(schema.getByText('Preview schema'));
    expect(schema.queryByLabelText(/Replace contract examples/)).toBeNull();
    // When the author applies and the project save fails, the inferred fields remain available.
    fireEvent.click(schema.getByText('Apply schema'));
    expect(saved).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Save tool'));
    await screen.findByText('Try again.');
    expect(schema.getByLabelText('Field name')).toHaveValue('company');
    // Then retry saves only the approved schema.
    fireEvent.click(screen.getByText('Save tool'));
    await screen.findByText('Saved to this project.');
    expect(saved.mock.calls[1][0].tools).toEqual([
      {
        ...lookupTool,
        inputSchema: {
          type: 'object',
          properties: { company: { type: 'string' } },
          required: ['company'],
        },
      },
    ]);
  });

  it('cancels a pending schema file read without applying its result to a later tool draft', async () => {
    // Given a clean tool that starts reading a schema file.
    stubEmptyCatalog();
    const dirty = vi.fn();
    const save = vi.fn();
    render(
      <ProjectDefinitionsPanel
        kind="tools"
        definitions={{ ...project, tools: [lookupTool] }}
        onSave={save}
        onClose={vi.fn()}
        onDirtyChange={dirty}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit lookup' }));
    const schema = within(screen.getByRole('region', { name: 'Input schema editor' }));
    fireEvent.click(schema.getByText('Import schema'));
    let finish!: (value: string) => void;
    const file = new File([], 'input.schema.json');
    vi.spyOn(file, 'text').mockReturnValue(
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
    );
    fireEvent.change(schema.getByLabelText('Choose JSON file'), { target: { files: [file] } });
    expect(dirty).toHaveBeenLastCalledWith(true);
    expect(schema.getByLabelText('Schema JSON')).toBeDisabled();
    expect(screen.getByText('Save tool')).toBeDisabled();
    // When the user cancels this transfer and opens another, the first read finishes late.
    fireEvent.click(schema.getByText('Cancel'));
    expect(dirty).toHaveBeenLastCalledWith(false);
    fireEvent.click(schema.getByText('Import schema'));
    const next = '{"type":"object","properties":{"company":{"type":"string"}}}';
    fireEvent.change(schema.getByLabelText('Schema JSON'), { target: { value: next } });
    await act(async () => finish('{"type":"object"}'));
    // Then only the current proposal can be accepted and saved.
    expect(schema.getByLabelText('Schema JSON')).toHaveValue(next);
    fireEvent.click(schema.getByText('Preview schema'));
    fireEvent.click(schema.getByText('Apply schema'));
    expect(dirty).toHaveBeenLastCalledWith(true);
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Save tool'));
    await screen.findByText('Saved to this project.');
    expect(save.mock.calls[0][0].tools).toEqual([{ ...lookupTool, inputSchema: JSON.parse(next) }]);
    await waitFor(() => expect(dirty).toHaveBeenLastCalledWith(false));
  });

  it('requires confirmation to delete a referenced definition', async () => {
    const saved = vi.fn(async () => {});
    render(
      <ProjectDefinitionsPanel
        kind="variables"
        definitions={project}
        references={{ company: ['Research prompt'] }}
        onClose={vi.fn()}
        onSave={saved}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete company' }));
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Research prompt');
    fireEvent.click(screen.getByRole('button', { name: 'Delete anyway' }));
    await act(async () => {});
    expect(saved).toHaveBeenCalledWith({ ...project, variables: [] });
  });
  it('asks before replacing an unsaved definition with Add, Edit, or import', async () => {
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal('confirm', confirm);
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Add variable' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'region' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add variable' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit company' }));
    upload(exportDefinitions(project, 'variables'));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(3));
    expect(screen.getByLabelText('Name')).toHaveValue('region');
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Edit company' }));
    expect(screen.getByLabelText('Name')).toHaveValue('company');
  });
  it('locks definition editing while an uploaded file is being read', async () => {
    let finish!: (text: string) => void;
    const file = new File([], 'variables.json', { type: 'application/json' });
    vi.spyOn(file, 'text').mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        }),
    );
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Add variable' }));
    fireEvent.change(screen.getByLabelText('Upload variables JSON'), { target: { files: [file] } });
    expect(screen.getByLabelText('Name')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add variable' })).toBeDisabled();
    await act(async () => finish(exportDefinitions(project, 'variables')));
    await screen.findByRole('region', { name: 'Import preview' });
    expect(screen.getByRole('button', { name: 'Add variable' })).toBeEnabled();
  });
});
