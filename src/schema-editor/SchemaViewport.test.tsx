// @module-tag dom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SchemaViewport } from './SchemaViewport';

const button = (name: string) => screen.getByRole('button', { name });

function setup(width = 400) {
  let resize = () => {};
  let frameWidth = 432;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, frameWidth, 320));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(update: () => void) {
        resize = update;
      }
      observe() {}
      disconnect() {}
    },
  );
  const expand = vi.fn();
  const submit = vi.fn((event) => event.preventDefault());
  function viewport(x = 0, expanded = false) {
    return (
      <form onSubmit={submit}>
        <SchemaViewport
          width={width}
          height={160}
          focusRect={{ x, y: 0, width: 100, height: 32 }}
          expanded={expanded}
          onExpand={expand}
        >
          <button type="button" data-canvas-card>
            Customer
          </button>
        </SchemaViewport>
      </form>
    );
  }
  const { rerender } = render(viewport());
  return {
    frame: screen.getByRole('group', { name: 'Schema viewport' }),
    transform: () => button('Customer').parentElement!.style.transform,
    move: (x: number, expanded = false) => rerender(viewport(x, expanded)),
    resize: (next: number) => {
      frameWidth = next;
      act(() => resize());
    },
    submit,
    expand,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('SchemaViewport', () => {
  it('can return from an overview of a very large graph to readable scale', () => {
    // Given a very large schema, even the overview may require less than one percent zoom.
    setup(100_000);
    // When the whole graph is fitted, show that it still has nonzero scale.
    fireEvent.click(button('Fit schema'));
    expect(button('Reset zoom')).toHaveTextContent('<1%');
    // Then a single click returns to full-size cards.
    fireEvent.click(button('Reset zoom'));
    expect(button('Reset zoom')).toHaveTextContent('100%');
  });

  it('keeps large graphs readable, fits all on demand and refits the expanded space', () => {
    // Given a graph twice the visible width, start close enough to read fields.
    const { transform, move, resize, submit, expand } = setup(800);
    expect(transform()).toContain('scale(0.75)');
    // When the user requests the full overview, the geometry fits the available width.
    fireEvent.click(button('Fit schema'));
    expect(transform()).toContain('scale(0.5)');
    fireEvent.click(button('Expand canvas'));
    expect(expand).toHaveBeenCalledOnce();
    move(0, true);
    resize(832);
    // Then the viewport uses the new width without submitting the enclosing tool form.
    expect(transform()).toContain('scale(1)');
    fireEvent.click(button('Restore canvas'));
    expect(expand).toHaveBeenCalledTimes(2);
    expect(submit).not.toHaveBeenCalled();
  });

  it('preserves manual navigation on edits but reveals a newly selected field', () => {
    // Given a schema that extends beyond the panel.
    const { frame, transform, move } = setup(1000);
    const start = transform();
    // When the user pans by dragging, an unrelated edit does not move the camera.
    fireEvent.pointerDown(frame, { pointerId: 1, button: 0, clientX: 70, clientY: 30 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 50, clientY: 30 });
    fireEvent.pointerUp(frame, { pointerId: 1 });
    const panned = transform();
    expect(panned).not.toBe(start);
    move(0);
    expect(transform()).toBe(panned);
    // Then selecting an offscreen field pans just enough to see it, retaining zoom.
    move(900);
    expect(transform()).not.toBe(panned);
    expect(transform()).toContain('scale(0.75)');
    const revealed = transform();
    fireEvent.keyDown(frame, { key: 'ArrowLeft' });
    expect(transform()).not.toBe(revealed);
  });

  it('reserves zoom for explicit controls and Ctrl+wheel, leaving scrolling and card actions alone', () => {
    // Given a canvas in a scrollable panel.
    const { frame, transform } = setup();
    const start = transform();
    // When scrolling or interacting with cards, the canvas stays put.
    expect(fireEvent.wheel(frame, { deltaY: -120, cancelable: true })).toBe(true);
    fireEvent.pointerDown(button('Customer'), { pointerId: 1, button: 0, clientX: 40, clientY: 10 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 10, clientY: 20 });
    fireEvent.keyDown(button('Customer'), { key: 'ArrowRight' });
    expect(transform()).toBe(start);
    // Then Ctrl+wheel zooms locally, and controls and keyboard can restore the view.
    // happy-dom's WheelEvent lacks the inherited mouse modifier keys and coordinates.
    const wheel = new MouseEvent('wheel', { ctrlKey: true, cancelable: true });
    expect(fireEvent(frame, Object.assign(wheel, { deltaY: -120 }))).toBe(false);
    expect(transform()).not.toBe(start);
    fireEvent.click(button('Reset zoom'));
    expect(transform()).toContain('scale(1)');
    fireEvent.click(button('Zoom in'));
    expect(transform()).not.toContain('scale(1)');
    fireEvent.click(button('Zoom out'));
    expect(transform()).toContain('scale(1)');
    fireEvent.keyDown(frame, { key: 'Home' });
    expect(transform()).toBe(start);
  });

  it('reveals keyboard focus outside the visible area and announces the current zoom', () => {
    // Given a keyboard user who has zoomed in on a large graph.
    const { frame, transform } = setup(1000);
    fireEvent.keyDown(frame, { key: '+' });
    const before = transform();
    const field = button('Customer');
    vi.spyOn(field, 'getBoundingClientRect').mockReturnValue(new DOMRect(800, 12, 150, 32));
    // When focus reaches a field beyond the clipped canvas, bring it into view.
    act(() => field.focus());
    // Then the field keeps focus and navigation has preserved the user's zoom.
    expect(transform()).not.toBe(before);
    expect(field).toHaveFocus();
    expect(button('Reset zoom')).toHaveAccessibleDescription('94% zoom');
  });
});
