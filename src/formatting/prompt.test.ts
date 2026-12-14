import { expect, it } from 'vitest';
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { formatMarkdown } from './prompt';

function block(lang: string, code: string) {
  return '~~~' + lang + '\n' + code + '\n~~~';
}

it('normalizes Markdown while preserving skill metadata, hard breaks, inline examples and placeholder syntax', () => {
  const header = '---\nname: original  \ndescription: >\n  This is text.\n---\n';
  const prose = 'Use {{name}} and `{"a":1}`  \nthen stop.';
  expect(formatMarkdown(header + '##    Inputs \n\n\n' + prose).text).toBe(header + '## Inputs\n\n' + prose);
});

it('formats JSON without changing precision, strings, repeated keys or key order', () => {
  const input = '{"2":123456789012345678901,"1":"hi  {{name}}","2":[1,2]}';
  const expected = '{\n  "2": 123456789012345678901,\n  "1": "hi  {{name}}",\n  "2": [\n    1,\n    2\n  ]\n}';
  expect(formatMarkdown(input).text).toBe(expected);
  for (const lang of ['json', 'JSON', '']) {
    const result = formatMarkdown(block(lang, input));
    expect(result.text).toBe(block(lang, expected));
    expect(formatMarkdown(result.text)).toEqual(result);
  }
});

it('formats indented fences with metadata and CRLF, and leaves enclosing examples alone', () => {
  const source = '  ```json title="Input"\r\n  {"hello":1}\r\n  ```\r\n';
  expect(formatMarkdown(source).text).toBe(source.replace('{"hello":1}', '{\r\n    "hello": 1\r\n  }'));
  const outer = '~~~~md\n' + block('json', '{"a":1}') + '\n~~~~';
  expect(formatMarkdown(outer).text).toBe(outer);
});

it('formats YAML collections, comments and scripts and is idempotent', () => {
  const yaml = block('yml', '# Values\nitems: [one, two]');
  const js = block('javascript', 'function f(x){return x+1;}');
  const ts = block('ts', 'const id:number=42;');
  const result = formatMarkdown([yaml, js, ts].join('\n'));
  expect(result.warnings).toEqual([]);
  expect(result.text).toContain('# Values\nitems:\n  - one\n  - two');
  expect(result.text).toContain('function f(x) {\n  return x + 1;\n}');
  expect(result.text).toContain('const id: number = 42;');
  expect(formatMarkdown(result.text)).toEqual(result);
});

it.each([
  block('json', '{"bad":}'),
  block('yaml', 'a: ['),
  block('yaml', 'value: 1.234567890123456789'),
  block('js', 'function ( {'),
  '~~~yaml\na: 1',
])('keeps unsafe or invalid examples verbatim with a warning', (source) => {
  const result = formatMarkdown(source);
  expect(result.text).toBe(source);
  expect(result.warnings).toHaveLength(1);
});

it('limits formatting to the edited section and keeps comments on repeated passages', () => {
  const example = block('json', '{"x":1}');
  const start = example.length + 1;
  const source = example + '\n' + example + '\n' + example;
  const note: PromptAnnotation = {
    start: start + 8,
    id: 'review',
    quote: '{"x":1}',
    reasoning: 'Confirm',
    review: 'open',
    color: 'amber',
  };
  const result = formatMarkdown(source, [note], { start, end: start + example.length });
  expect(result.text).toBe(example + '\n' + block('json', '{\n  "x": 1\n}') + '\n' + example);
  expect(result.notes).toEqual([{ ...note, quote: '{\n  "x": 1\n}' }]);
});

it('skips formatting if the quoted content would change', () => {
  const source = block('yaml', 'items: [one, two]');
  const note: PromptAnnotation = {
    id: 'review',
    start: source.indexOf('['),
    quote: '[one, two]',
    reasoning: 'Check',
    review: 'open',
    color: 'amber',
  };
  expect(formatMarkdown(source, [note])).toMatchObject({
    text: source,
    notes: [note],
    warnings: [expect.stringContaining('highlighted')],
  });
});
