// @module-tag dom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { JsonSchemaEditor } from './JsonSchemaEditor';
import type { Schema } from './schema-operations';
import { schemaProblem } from './schema-problem';

const order = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    lines: { type: 'array', items: { type: 'object', properties: { price: { type: 'number' } } } },
  },
  'x-unrelated': { source: 'catalog' },
};
const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => fireEvent.click(button(name));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
function setup(initial: Schema = order) {
  const change = vi.fn();
  function Editor() {
    const [schema, setSchema] = useState(initial);
    const [error, setError] = useState<string | null>(null);
    return (
      <JsonSchemaEditor
        axis="Output"
        schema={schema}
        examples={[{ lines: [{ price: 4 }] }]}
        error={error}
        problem={schemaProblem(schema)}
        onError={setError}
        onChange={(next) => {
          change(next);
          setSchema(next);
        }}
      />
    );
  }
  render(<Editor />);
  click('Canvas');
  return change;
}

describe('visual schema canvas', () => {
  it('moves cards in either direction and resets only the layout', () => {
    // Given an array card to the right of Root.
    const change = setup();
    const header = button('Select lines');
    const card = header.closest<HTMLElement>('[data-canvas-card]')!;
    const start = { x: parseFloat(card.style.left), y: parseFloat(card.style.top) };
    const pointer = { pointerId: 1, button: 0, buttons: 1, clientX: 90, clientY: 135 };
    // When the user drags the card above its original row.
    fireEvent.pointerDown(header, pointer);
    fireEvent.pointerMove(header, { ...pointer, clientX: 75, clientY: 55 });
    fireEvent.pointerUp(header, pointer);
    expect(parseFloat(card.style.left)).toBe(start.x - 15);
    expect(parseFloat(card.style.top)).toBe(start.y - 80);
    // Then auto arrange returns it to its original position with no data edits.
    click('Auto arrange');
    expect(parseFloat(card.style.top)).toBe(start.y);
    expect(parseFloat(card.style.left)).toBe(start.x);
    expect(change).not.toHaveBeenCalled();
  });
  it('shares selection, edits and live examples with Fields and JSON', () => {
    // Given a nested array and an example that satisfies the original contract.
    const change = setup();
    expect(screen.getByRole('region', { name: 'Schema canvas' })).toBeVisible();
    click('Edit price');
    expect(screen.getByLabelText('Field name')).toHaveValue('price');
    expect(change).not.toHaveBeenCalled();
    // When the user changes a bound, Fields shares the selected nested value.
    type('Minimum', '5');
    expect(screen.getByText('0 of 1 pass')).toBeVisible();
    click('Fields');
    expect(screen.getByLabelText('Minimum')).toHaveValue(5);
    click('Canvas');
    expect(button('Edit price')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByLabelText('Required'));
    type('Field name', 'amount');
    // Then the JSON draft preserves unrelated rules and the updated required entry.
    click('JSON');
    const json = JSON.parse((screen.getByLabelText('Output JSON schema') as HTMLTextAreaElement).value);
    expect(json.properties.lines.items).toMatchObject({
      properties: { amount: { type: 'number', minimum: 5 } },
      required: ['amount'],
    });
    expect(json['x-unrelated']).toEqual(order['x-unrelated']);
    type('Output JSON schema', '{"type":"object","properties":{"answer":{"type":"boolean"}}}');
    click('Canvas');
    expect(button('Edit answer')).toBeVisible();
    expect(screen.queryByText('price')).toBeNull();
  });

  it('protects invalid edits in the expanded inspector and can return to the same draft', () => {
    // Given an expanded canvas with an added field.
    const change = setup();
    click('Expand canvas');
    const dialog = screen.getByRole('dialog', { name: 'Output schema canvas' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Select Root' }));
    click('Add field');
    expect(screen.getByLabelText('Field name')).toHaveFocus();
    // When the new name is a duplicate, returning inline keeps the error.
    type('Field name', 'id');
    expect(button('Edit lines')).toBeDisabled();
    click('Restore canvas');
    expect(screen.getByLabelText('Field name')).toHaveValue('id');
    expect(button('Fields')).toBeDisabled();
    expect(button('JSON')).toBeDisabled();
    // Then correcting it permits deleting the new field without changing other data.
    type('Field name', 'note');
    click('Delete field');
    expect(change.mock.lastCall?.[0]).toEqual(order);
    expect(button('Fields')).toBeEnabled();
  });

  it('shows linked definitions without editing or copying the target', () => {
    // Given a circular reference through an escaped local pointer.
    const schema = {
      type: 'object',
      properties: { owner: { $ref: '#/$defs/A~1B' } },
      $defs: { 'A/B': { type: 'object', properties: { parent: { $ref: '#' } } } },
    };
    const change = setup(schema);
    // When inspecting the linked definition it is read-only.
    click('Edit owner');
    click('Follow reference to A/B');
    expect(button('Select A/B')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Edit this definition in JSON/)).toBeVisible();
    expect(screen.queryByLabelText('Field name')).toBeNull();
    // Then selecting a normal field and changing views is lossless.
    click('Inspect parent');
    click('Follow reference to Root');
    expect(button('Select Root')).toHaveAttribute('aria-pressed', 'true');
    click('JSON');
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Output JSON schema')).toHaveValue(JSON.stringify(schema, null, 2));
  });

  it('returns from a modal on Escape and keeps navigation out of the draft', () => {
    // Given an unchanged canvas.
    const change = setup();
    // When the user explores a field, zooms and restores the inline view.
    click('Expand canvas');
    click('Edit price');
    click('Zoom in');
    fireEvent.keyDown(button('Restore canvas'), { key: 'Escape' });
    // Then there is no design edit and focus returns to the expander.
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button('Expand canvas')).toHaveFocus();
    expect(screen.getByLabelText('Field name')).toHaveValue('price');
    expect(change).not.toHaveBeenCalled();
  });
});
