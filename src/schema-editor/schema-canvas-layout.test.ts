import { describe, expect, it } from 'vitest';
import {
  CARD_WIDTH,
  FOOTER_HEIGHT,
  HEADER_HEIGHT,
  layoutSchema,
  pathPointer,
  ROW_HEIGHT,
} from './schema-canvas-layout';
import type { Schema } from './schema-operations';

describe('schema canvas projection', () => {
  it('maps a Fields selection to the pointer used by the canvas', () => {
    // Given literal JSON property names and an array item.
    const path = ['a/~', null, 'properties', ''] as const;
    // When the user changes views, then selection remains unambiguous including empty names.
    expect(pathPointer([])).toBe('#');
    expect(pathPointer(path)).toBe('#/properties/a~1~0/items/properties/properties/properties/');
  });
  it('keeps exact editable paths, required flags and virtual items without materializing fields', () => {
    // Given a nullable field inside an array and a second array without an item schema.
    const schema = {
      type: 'object',
      properties: {
        orders: {
          type: 'array',
          items: { properties: { 'a/b~c': { type: ['null', 'string'] } }, required: ['a/b~c'] },
        },
        tags: { type: 'array' },
      },
      'x-team': 'support',
    };
    const original = JSON.stringify(schema);
    // When the visual graph is built, then only containers have separate cards.
    const { cards, edges, truncated } = layoutSchema(schema);
    expect(truncated).toBe(false);
    expect(cards).toHaveLength(4);
    expect(cards[0]).toMatchObject({ label: 'Root', path: [], id: '#', type: 'object' });
    expect(cards[0].rows[0]).toMatchObject({ path: ['orders'], required: false, target: '#/properties/orders' });
    expect(cards.find((card) => card.label === 'Items')?.rows[0]).toMatchObject({
      id: '#/properties/orders/items/properties/a~1b~0c',
      label: 'a/b~c',
      type: 'string',
      path: ['orders', null, 'a/b~c'],
      nullable: true,
      required: true,
    });
    expect(cards.find((card) => card.label === 'tags')?.rows[0]).toMatchObject({
      label: 'Items',
      path: ['tags', null],
      type: 'any',
    });
    expect(edges).toContainEqual({ from: '#', row: 1, to: '#/properties/tags', reference: false });
    expect(JSON.stringify(schema)).toEqual(original);
  });

  it('links forward references to shared cards and terminates recursive schemas', () => {
    // Given two aliases, a circular reference and a pointer with encoded and escaped characters.
    const ref = { $ref: '#/$defs/A%20B~1C' };
    const schema = {
      properties: { owner: ref, lead: ref, parent: { $ref: '#' } },
      $defs: { 'A B/C': { properties: { manager: ref } } },
    };
    // When projected, then the definition appears once with no invented editable path.
    const { cards, edges } = layoutSchema(schema);
    expect(cards).toHaveLength(2);
    expect(cards[0].rows[0]).toMatchObject({ path: ['owner'], target: '#/$defs/A B~1C', type: 'A B/C' });
    expect(cards[1].path).toBeUndefined();
    expect(cards[1].rows[0].path).toBeUndefined();
    expect(edges.filter((edge) => edge.to === '#/$defs/A B~1C' && edge.reference)).toHaveLength(3);
    expect(edges).toContainEqual({ from: '#', row: 2, to: '#', reference: true });
  });

  it('projects composition alternatives and local aliases while leaving unknown targets disconnected', () => {
    // Given read-only branches with external, broken and local pointers.
    const schema = {
      oneOf: [
        { $ref: '#/definitions/key' },
        { type: 'object', properties: { remote: { $ref: 'https://example.test/other' } } },
        { $ref: '#/%ZZ' },
        { $ref: '#/missing' },
      ],
      definitions: { key: { type: 'integer' } },
    };
    // When projected, then the branch pointer can be inspected without treating it as a property path.
    const { cards, edges } = layoutSchema(schema);
    expect(cards[0].rows[1]).toMatchObject({ id: '#/oneOf/1', label: 'oneOf 2', target: '#/oneOf/1' });
    expect(cards[0].rows.every((row) => row.path === undefined)).toBe(true);
    expect(cards.find((card) => card.id === '#/oneOf/1')?.rows[0].path).toBeUndefined();
    expect(edges).toHaveLength(2);
    expect(edges).toContainEqual({ from: '#', row: 0, to: '#/definitions/key', reference: true });
  });

  it('respects resource boundaries and the active type when a field changes type', () => {
    // Given a nested resource with a local pointer and preserved but inactive array rules.
    const schema = {
      properties: {
        profile: { $id: 'urn:profile', properties: { manager: { $ref: '#' } } },
        status: { type: 'string', items: { type: 'number' }, properties: { stale: {} } },
      },
    };
    // When the canvas is drawn, then the nested pointer stays local and inactive branches stay hidden.
    const graph = layoutSchema(schema);
    expect(graph.edges).toContainEqual({
      from: '#/properties/profile',
      row: 0,
      to: '#/properties/profile',
      reference: true,
    });
    expect(graph.cards.map((card) => card.label)).toEqual(['Root', 'profile']);
    expect(schema.properties.status.items).toEqual({ type: 'number' });
  });

  it('keeps finite bounds when definitions are nested under a primitive', () => {
    // Given an inline scalar which also declares a shared definition.
    const schema = { properties: { name: { type: 'string', $defs: { key: { type: 'number' } } } } };
    // When the intermediate property is a row, then the definition still has a visible position.
    const { cards, height } = layoutSchema(schema);
    expect(cards.find((card) => card.label === 'key')?.y).toBeGreaterThanOrEqual(0);
    expect(height).toBeGreaterThanOrEqual(HEADER_HEIGHT + ROW_HEIGHT + FOOTER_HEIGHT);
  });

  it('distinguishes virtual items in editable arrays from actual JSON Pointer targets', () => {
    // Given one editable and one read-only array, neither with an explicit items schema.
    const schema = {
      properties: { tags: { type: 'array' }, alias: { $ref: '#/properties/tags/items' } },
      $defs: { ids: { type: 'array' } },
    };
    // When projected, then only the editable array offers a virtual item and no link is invented.
    const { cards, edges } = layoutSchema(schema);
    expect(cards.find((card) => card.label === 'tags')?.rows[0].path).toEqual(['tags', null]);
    expect(cards.find((card) => card.label === 'ids')?.rows).toEqual([]);
    expect(edges.some((edge) => edge.reference)).toBe(false);
  });

  it('places cards in deterministic columns without overlaps or dangling edges', () => {
    // Given siblings with different heights and a primitive target outside definitions.
    const schema = {
      properties: {
        profile: { properties: { name: { type: 'string' } } },
        alias: { $ref: '#/properties/profile/properties/name' },
        prefs: { properties: { tags: { type: 'array' }, notify: { type: 'boolean' } } },
        extra: { type: 'object' },
      },
    };
    // When the graph is recalculated, then a fitting viewport contains every card.
    const graph = layoutSchema(schema);
    expect(layoutSchema(schema)).toEqual(graph);
    const { cards, edges, width, height } = graph;
    expect(edges.some((edge) => edge.reference)).toBe(true);
    for (const edge of edges) {
      const source = cards.find((card) => card.id === edge.from)!;
      const target = cards.find((card) => card.id === edge.to)!;
      expect(source.rows[edge.row].target).toBe(target.id);
      if (!edge.reference) expect(target.x).toBeGreaterThan(source.x);
    }
    for (const card of cards) {
      const bottom = card.y + HEADER_HEIGHT + card.rows.length * ROW_HEIGHT + FOOTER_HEIGHT;
      expect(card.x + CARD_WIDTH).toBeLessThanOrEqual(width);
      expect(bottom).toBeLessThanOrEqual(height);
      for (const other of cards) {
        if (other !== card && other.x === card.x && other.y >= card.y) expect(other.y).toBeGreaterThan(bottom);
      }
    }
  });

  it('bounds wide, deep and recursive input and keeps the root near the top', () => {
    // Given a deep chain and many more branches than can be comfortably displayed.
    let deep: Schema = {};
    for (let i = 0; i < 10_000; i++) deep = { type: 'array', items: deep };
    const properties = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [i, { type: 'object' }]));
    // When either limit is reached, then the available graph is still usable.
    for (const schema of [deep, { properties }]) {
      const { cards, edges, truncated } = layoutSchema(schema);
      expect(truncated).toBe(true);
      expect(cards.length).toBeLessThanOrEqual(500);
      expect(cards[0].y).toBeLessThanOrEqual(100);
      const ids = new Set(cards.map((card) => card.id));
      expect(edges.every((edge) => ids.has(edge.to))).toBe(true);
    }
    expect(layoutSchema({ $ref: '#' }).edges).toEqual([{ from: '#', row: 0, to: '#', reference: true }]);
  });
});
