// @module-tag dom
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SchemaFields } from './SchemaFields';
import type { Schema } from './schema-operations';

function setup(initial: Schema) {
  const onChange = vi.fn();
  const onError = vi.fn();
  function Editor() {
    const [schema, setSchema] = useState(initial);
    return (
      <SchemaFields
        schema={schema}
        onError={onError}
        onChange={(next) => {
          onChange(next);
          setSchema(next);
        }}
      />
    );
  }
  render(<Editor />);
  return { onChange, onError, latest: () => onChange.mock.lastCall?.[0] };
}

const button = (name: string) => screen.getByRole('button', { name });
const change = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });

describe('SchemaFields', () => {
  it('creates an array of objects and edits its nested fields', () => {
    // Given a starter schema without properties.
    const { latest } = setup({ type: 'object' });
    // When the author adds an array of records with a required name.
    fireEvent.click(button('Add field'));
    expect(screen.getByLabelText('Field name')).toHaveFocus();
    change('Field name', 'orders');
    change('Type', 'array');
    change('Min items', '1');
    fireEvent.click(screen.getByLabelText('Unique items'));
    fireEvent.click(button('Edit array items'));
    change('Type', 'object');
    fireEvent.click(button('Add field'));
    change('Field name', 'name');
    fireEvent.click(screen.getByLabelText('Required'));
    change('Min length', '2');
    change('Pattern', '^A');
    change('Description', 'Display name');
    // Then only the nested name is required and all levels are selectable.
    expect(latest()).toEqual({
      type: 'object',
      properties: {
        orders: {
          type: 'array',
          minItems: 1,
          uniqueItems: true,
          items: {
            type: 'object',
            required: ['name'],
            properties: { name: { type: 'string', minLength: 2, pattern: '^A', description: 'Display name' } },
          },
        },
      },
    });
    fireEvent.click(button('Edit orders'));
    expect(screen.getByLabelText('Min items')).toHaveValue(1);
    fireEvent.click(button('Edit name'));
    fireEvent.click(button('Delete field'));
    expect(screen.queryByRole('button', { name: 'Edit name' })).toBeNull();
    expect(latest().properties.orders.items.required).toBeUndefined();
  });

  it('leaves advanced schemas intact and prevents overwriting siblings', () => {
    // Given a nested reference and a required numeric sibling.
    const reference = { $ref: '#/$defs/Person' };
    const { onChange, onError, latest } = setup({
      type: 'object',
      properties: { person: reference, score: { type: 'number' } },
      required: ['score'],
    });
    // When a field name collides with the reference.
    fireEvent.click(button('Edit person'));
    expect(screen.getByText(/Edit this schema in JSON/)).toBeVisible();
    fireEvent.click(button('Edit score'));
    change('Field name', 'person');
    // Then the conflict stays editable and repair preserves the reference.
    expect(onChange).not.toHaveBeenCalled();
    expect(onError).toHaveBeenLastCalledWith(expect.any(String));
    expect(button('Root')).toBeDisabled();
    change('Field name', 'rating');
    expect(onError).toHaveBeenLastCalledWith(null);
    change('Minimum', '-1.5');
    fireEvent.click(screen.getByLabelText('Allow null'));
    expect(latest().properties).toEqual({ person: reference, rating: { type: ['number', 'null'], minimum: -1.5 } });
    expect(latest().required).toEqual(['rating']);
  });

  it('edits enum values without rewriting an untyped enum', () => {
    // Given a string enum with no explicit type.
    const { latest, onError } = setup({ enum: ['yes', 'no'] });
    expect(screen.getByLabelText('Allowed values').closest('details')).toHaveAttribute('open');
    // When a duplicate is added and then fixed.
    change('Allowed values', 'yes\nyes');
    expect(onError).toHaveBeenLastCalledWith(expect.any(String));
    change('Allowed values', 'yes\nmaybe');
    // Then the enum remains untyped.
    expect(onError).toHaveBeenLastCalledWith(null);
    expect(latest()).toEqual({ enum: ['yes', 'maybe'] });
  });

  it('keeps unused enum controls collapsed until an author needs them', () => {
    // Given a string field without restrictions.
    const { latest } = setup({ type: 'string' });
    const values = screen.getByLabelText('Allowed values');
    expect(values.closest('details')).not.toHaveAttribute('open');
    // When the author expands the controls and enters two choices.
    fireEvent.click(screen.getByText('Allowed values'));
    change('Allowed values', 'yes\nno');
    // Then the editor reflects both options and remains open.
    expect(latest()).toEqual({ type: 'string', enum: ['yes', 'no'] });
    expect(values.closest('details')).toHaveAttribute('open');
  });

  it('updates the selection after a complete design edit removes the selected node', () => {
    // Given a selected field in the visual tree.
    const callbacks = { onChange: vi.fn(), onError: vi.fn() };
    const { rerender } = render(
      <SchemaFields schema={{ type: 'object', properties: { title: { type: 'string' } } }} {...callbacks} />,
    );
    expect(screen.getByLabelText('Field name')).toHaveValue('title');
    // When the complete design replaces the schema with an array.
    rerender(<SchemaFields schema={{ type: 'array' }} {...callbacks} />);
    // Then the inspector targets the actual root without changing the new draft.
    expect(button('Root')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Type')).toHaveValue('array');
    expect(callbacks.onChange).not.toHaveBeenCalled();
  });
});
