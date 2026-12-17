// @module-tag pure
import { describe, expect, it } from 'vitest';
import { emptyProjectDefinitions, validateProjectDefinitions } from './project-definitions';

describe('project definitions', () => {
  it('accepts only project-relative source paths', () => {
    const project = emptyProjectDefinitions('Sources');
    for (const file of ['../other', '/tmp/doc', 'C:/doc', 'scripts\\a', '.Git/config', 'a//b']) {
      expect(() => validateProjectDefinitions({ ...project, documentSources: { router: [file] } })).toThrow();
    }
  });

  it('round trips authored variables and tool schemas, rejecting duplicates and secret samples atomically', () => {
    const project = {
      ...emptyProjectDefinitions('My project'),
      variables: [
        {
          name: 'company',
          purpose: 'Company to research',
          sample: 'Acme',
          required: true,
          lifecycle: 'runtime',
          encoding: 'xml-text',
          presentation: 'placeholder',
        },
      ],
      tools: [
        {
          name: 'search',
          description: 'Search the web',
          inputSchema: { type: 'object', properties: { query: { type: 'string' } } },
        },
      ],
    };
    expect(validateProjectDefinitions(JSON.parse(JSON.stringify(project)))).toEqual(project);
    expect(() => validateProjectDefinitions({ ...project, tools: [...project.tools, ...project.tools] })).toThrow(
      /duplicate/i,
    );
    expect(() =>
      validateProjectDefinitions({
        ...project,
        variables: [{ ...project.variables[0], lifecycle: 'server-only', sample: 'secret' }],
      }),
    ).toThrow(/sample/i);
    expect(() =>
      validateProjectDefinitions({ ...project, tools: [{ ...project.tools[0], inputSchema: [] }] }),
    ).toThrow();
    expect(project.variables[0].sample).toBe('Acme');
  });
});

it('accepts a reference without a schema and rejects mixed definitions or embedded credentials', () => {
  const name = 'lookup_company';
  const mcp = { serverId: 'research', toolName: 'lookup.company' };
  const linked = { name, mcp };
  const local = { name, description: 'Local', inputSchema: {} };
  const validate = (...tools: unknown[]) =>
    validateProjectDefinitions({ ...emptyProjectDefinitions('Research'), tools });
  expect(validate(linked).tools).toEqual([linked]);
  expect(() => validate(linked, local)).toThrow(/duplicate/i);
  expect(() => validate({ ...local, mcp })).toThrow();
  expect(() => validate({ name, mcp: { ...mcp, apiKey: 'example' } })).toThrow();
  expect(() => validate({ name, mcp: { ...mcp, toolName: ' ' } })).toThrow();
});

it('accepts ordered mixed document groups and rejects ambiguous membership', () => {
  const base = emptyProjectDefinitions('Grouped');
  const group = { label: 'Start', description: 'Read first', documentIds: ['system', 'discover'] };
  const validate = (...documentGroups: unknown[]) => validateProjectDefinitions({ ...base, documentGroups });
  expect(validate(group).documentGroups).toEqual([group]);
  expect(() => validate(group, { label: 'Later', documentIds: ['system'] })).toThrow(/Duplicate document/);
  expect(() => validate({ ...group, label: '  ' })).toThrow(/label/);
  expect(() => validate(group, { ...group, documentIds: [] })).toThrow(/label/);
  expect(() => validate({ ...group, documentIds: ['../file'] })).toThrow();
});
