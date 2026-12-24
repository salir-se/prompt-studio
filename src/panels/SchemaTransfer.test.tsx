// @module-tag dom
import { createBlankPromptDesign, type PromptDesign } from '@prompt-studio/prompts';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PromptDesignPanel } from './PromptDesignPanel';

const original = { type: 'object', $comment: 'untouched', properties: { note: { type: 'string' } } };
const examples = [{ note: 'first' }, {}];
function setup(sectionId?: string) {
  const created = createBlankPromptDesign({ id: 'demo', title: 'Demo' });
  const contract = { kind: 'json' as const, description: 'A note', jsonSchema: original, examples };
  const design = {
    ...created.design,
    input: contract,
    output: contract,
    sectionDesigns: created.design.sectionDesigns.map((section) => ({ ...section, input: contract, output: contract })),
  };
  const onSave = vi.fn().mockResolvedValue(undefined);
  const dirty = vi.fn();
  render(
    <PromptDesignPanel
      design={design}
      text={created.text}
      onSave={onSave}
      onClose={vi.fn()}
      onDirtyChange={dirty}
      sectionId={sectionId}
    />,
  );
  const editor = (axis: string) => within(screen.getByRole('region', { name: axis + ' schema editor' }));
  const draft = (): PromptDesign =>
    JSON.parse((screen.getByLabelText('Prompt design JSON') as HTMLTextAreaElement).value);
  return { draft, dirty, onSave, input: editor('Input'), output: editor('Output') };
}

describe('Design schema transfer', () => {
  it('can infer from a large batch without turning every record into a live example', () => {
    // Given a batch with more than 100 rows.
    const { input, draft } = setup();
    const batch = JSON.stringify(Array.from({ length: 101 }, (_, id) => ({ id })));
    fireEvent.click(input.getByText('Infer from sample'));
    fireEvent.change(input.getByLabelText('JSON sample'), { target: { value: batch } });
    fireEvent.click(input.getByLabelText('Treat array as separate samples'));
    // When the user previews the schema, explain why examples will be preserved.
    fireEvent.click(input.getByText('Preview schema'));
    expect(input.getByText(/up to 100 samples/)).toBeInTheDocument();
    expect(input.queryByLabelText(/Replace contract examples/)).toBeNull();
    // Then the whole batch informs the schema and the original examples remain.
    fireEvent.click(input.getByText('Apply schema'));
    expect(draft().input).toMatchObject({ examples, jsonSchema: { required: ['id'] } });
  });
  it('switches between saved examples and the selected test sample without applying stale results', () => {
    // Given a test payload for the output and two saved examples.
    const { input, output, draft } = setup();
    const payload = '[{"answer":42}]';
    fireEvent.change(screen.getByLabelText('JSON sample to verify'), { target: { value: payload } });
    fireEvent.click(input.getByText('Infer from sample'));
    expect(input.queryByText('Use test sample')).toBeNull();
    fireEvent.click(output.getByText('Infer from sample'));
    fireEvent.click(output.getByText('Use contract examples'));
    fireEvent.click(output.getByText('Preview schema'));
    expect(output.getByLabelText('Treat array as separate samples')).toBeChecked();
    // When the user switches sources, an array payload means one sample again.
    fireEvent.click(output.getByText('Use test sample'));
    expect(output.queryByText('Apply schema')).toBeNull();
    expect(output.getByLabelText('Treat array as separate samples')).not.toBeChecked();
    fireEvent.click(output.getByText('Preview schema'));
    fireEvent.click(output.getByText('Apply schema'));
    // Then only the output changes and a pending input still prevents saving.
    expect(draft().output.jsonSchema).toMatchObject({ type: 'array', items: { required: ['answer'] } });
    expect(screen.getByText('Save prompt design')).toBeDisabled();
    fireEvent.click(input.getByText('Cancel'));
    expect(screen.getByLabelText('Prompt design JSON')).not.toHaveAttribute('readonly');
  });
  it('keeps a pending schema recoverable if another field would break the design', () => {
    // Given a contract import in progress.
    const { input } = setup();
    fireEvent.click(input.getByText('Import schema'));
    fireEvent.change(input.getByLabelText('Schema JSON'), { target: { value: '{}' } });
    // When a required field is cleared, the schema editor must stay mounted.
    fireEvent.change(screen.getByLabelText('Output description'), { target: { value: '' } });
    // Then the user can still review or cancel the import and edit the full design again.
    expect(input.getByLabelText('Schema JSON')).toHaveValue('{}');
    fireEvent.click(input.getByText('Cancel'));
    expect(screen.getByLabelText('Prompt design JSON')).not.toHaveAttribute('readonly');
  });
  it('recovers from oversized and unreadable files without overwriting pasted JSON', async () => {
    // Given a preview of a pasted schema.
    const { output, draft } = setup();
    fireEvent.click(output.getByText('Import schema'));
    fireEvent.change(output.getByLabelText('Schema JSON'), { target: { value: '{}' } });
    fireEvent.click(output.getByText('Preview schema'));
    const choose = output.getByLabelText('Choose JSON file');
    // When uploading fails, invalidate the preview but retain the text.
    fireEvent.change(choose, { target: { files: [{ size: 2_000_001 }] } });
    expect(output.getByRole('alert')).toHaveTextContent('2 MB');
    expect(output.queryByText('Apply schema')).toBeNull();
    fireEvent.change(choose, { target: { files: [{ size: 10, text: vi.fn().mockRejectedValue(new Error()) }] } });
    expect(await output.findByRole('alert')).toHaveTextContent('Could not read');
    // Then the previous schema is intact and the user can retry.
    expect(output.getByLabelText('Schema JSON')).toHaveValue('{}');
    expect(output.getByText('Preview schema')).toBeEnabled();
    expect(draft().output.jsonSchema).toEqual(original);
  });
  it('previews inferred fields, checks examples and replaces a section contract only with explicit consent', async () => {
    // Given a section with authored examples and multiple observations.
    const { output, input, onSave, draft } = setup('demo.mission');
    const values = [{ id: 'ORD-1', priority: 2 }, { id: null }];
    fireEvent.click(output.getByText('Infer from sample'));
    fireEvent.change(output.getByLabelText('JSON sample'), { target: { value: JSON.stringify(values) } });
    fireEvent.click(output.getByLabelText('Treat array as separate samples'));
    // When previewing, saved examples are checked but the draft is untouched.
    fireEvent.click(output.getByText('Preview schema'));
    expect(output.getByText('0 of 2 pass')).toBeInTheDocument();
    expect(input.getByText('2 of 2 pass')).toBeInTheDocument();
    expect(draft().sectionDesigns[0].output.jsonSchema).toEqual(original);
    expect(output.getByLabelText(/Replace contract examples/)).not.toBeChecked();
    // Then the approved schema and examples reach the existing save path together.
    fireEvent.click(output.getByLabelText(/Replace contract examples/));
    expect(output.getByText('2 of 2 pass')).toBeInTheDocument();
    fireEvent.click(output.getByText('Apply schema'));
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Save prompt design'));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const saved: PromptDesign = onSave.mock.calls[0][0];
    expect(saved.sectionDesigns[0].output).toMatchObject({
      examples: values,
      description: 'A note',
      jsonSchema: { required: ['id'], properties: { id: { type: ['string', 'null'] } } },
    });
    expect(saved.output.jsonSchema).toEqual(original);
    expect(saved.sectionDesigns[0].input).toEqual(saved.input);
  });
  it('keeps pasted data out of the design, invalidates a stale preview and guards pending work', () => {
    // Given a pending preview, Save cannot silently ignore the pasted sample.
    const { input, dirty, onSave, draft } = setup();
    fireEvent.click(input.getByText('Infer from sample'));
    const raw = input.getByLabelText('JSON sample');
    fireEvent.change(raw, { target: { value: '{"note":"sensitive text"}' } });
    fireEvent.click(input.getByText('Preview schema'));
    expect(dirty).toHaveBeenLastCalledWith(true);
    expect(screen.getByText('Save prompt design')).toBeDisabled();
    fireEvent.keyDown(raw, { key: 's', ctrlKey: true });
    expect(onSave).not.toHaveBeenCalled();
    // When the text changes, the old proposal cannot be applied.
    fireEvent.change(raw, { target: { value: '{' } });
    expect(input.queryByText('Apply schema')).toBeNull();
    fireEvent.click(input.getByText('Preview schema'));
    expect(input.getByRole('alert')).toHaveTextContent(/JSON/);
    fireEvent.click(input.getByText('Cancel'));
    expect(dirty).toHaveBeenLastCalledWith(false);
    expect(draft().input).toMatchObject({ jsonSchema: original, examples });
    // Then applying a valid replacement by default leaves the existing examples intact.
    fireEvent.click(input.getByText('Infer from sample'));
    fireEvent.change(input.getByLabelText('JSON sample'), { target: { value: '{"note":"sensitive text"}' } });
    fireEvent.click(input.getByText('Preview schema'));
    fireEvent.click(input.getByText('Apply schema'));
    expect(draft().input).toMatchObject({ examples, jsonSchema: { type: 'object', required: ['note'] } });
    expect(JSON.stringify(draft())).not.toContain('sensitive text');
    expect(input.getByText('1 of 2 pass')).toBeInTheDocument();
  });
  it('imports only into the selected contract, preserves unknown rules and keeps unfinished JSON safe', async () => {
    // Given unfinished JSON, replacing or exporting the last parsed value is disabled.
    const { input, draft } = setup();
    fireEvent.click(input.getByText('JSON'));
    const raw = input.getByLabelText('Input JSON schema');
    fireEvent.change(raw, { target: { value: '{' } });
    expect(input.getByText('Export schema')).toBeDisabled();
    expect(input.getByText('Import schema')).toBeDisabled();
    fireEvent.change(raw, { target: { value: '{}' } });
    // When a file is previewed, only Apply changes the contract.
    fireEvent.click(input.getByText('Import schema'));
    const incoming = { ...original, additionalProperties: false, 'x-project': 'Support' };
    const file = new File([JSON.stringify(incoming)], 'support.json');
    fireEvent.change(input.getByLabelText('Choose JSON file'), { target: { files: [file] } });
    await waitFor(() => expect(input.getByLabelText('Schema JSON')).toHaveValue(JSON.stringify(incoming)));
    fireEvent.click(input.getByText('Preview schema'));
    expect(draft().input).toMatchObject({ jsonSchema: {} });
    fireEvent.click(input.getByText('Apply schema'));
    // Then examples and the opposite contract are unchanged.
    expect(draft().input).toEqual({ kind: 'json', description: 'A note', jsonSchema: incoming, examples });
    expect(draft().output.jsonSchema).toEqual(original);
  });
});
