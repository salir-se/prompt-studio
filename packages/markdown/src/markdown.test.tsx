// @module-tag pure
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';
import { withDiagrams } from './diagrams';
import { parseMarkdown } from './document';
import { codeHighlighter } from './highlight';

const source = [
  '# Contents',
  '',
  '| Format | Supported |',
  '| --- | --- |',
  '| **JSON** | Yes |',
  '',
  '```json',
  '{"ready":true}',
  '```',
  '',
  '```yml',
  'ready: true',
  '```',
  '',
  '<script>alert(1)</script>',
  '[Bad link](javascript:alert%281%29)',
  '[Good link](https://example.com)',
].join('\n');

describe('Markdown document rendering', () => {
  it('offers controls for completed code blocks only', () => {
    const example = ['`inline`', '', '```ts', 'const a = 1;', '```'].join('\n');
    const html = renderToStaticMarkup(<Markdown source={example} />);
    expect(html.match(/aria-label="Copy code"/g)).toHaveLength(1);
    expect(html).toContain('>ts<');
    expect(html).not.toContain('Expand');
    expect(renderToStaticMarkup(<Markdown source={example} streaming />)).not.toContain('<button');
  });

  it.each([
    ['json', '{"ready":true}', 'property'],
    ['yaml', 'ready: true', 'property'],
    ['yml', 'ready: true', 'property'],
    ['toml', '[network]\nport = 8080', 'heading'],
    ['bash', 'echo "$HOME"', 'command'],
    ['sh', 'echo $HOME', 'variable'],
    ['shell', 'echo ok', 'command'],
    ['html', '<button type="button">OK</button>', 'attr'],
    ['XML', '<entry id="1"/>', 'tag'],
    ['csv', 'city,count\nLondon,2', 'string'],
    ['javascript', 'const answer = 42;', 'keyword'],
    ['ts', 'let name: string;', 'type'],
    ['python', 'def run():\n  return True', 'function'],
    ['md', '# Guide', 'heading'],
    ['diff', '-before\n+after', 'deleted'],
    ['patch', '-before\n+after', 'inserted'],
    ['sql', 'SELECT * FROM orders', 'keyword'],
    ['http', 'GET /orders HTTP/1.1', 'meta'],
    ['graphql', 'query Orders { orders { id } }', 'keyword'],
    ['env', 'MODE=demo', 'property'],
    ['.env', 'MODE=demo', 'property'],
    ['ini', '[server]\nport = 80', 'meta'],
    ['dockerfile', 'FROM scratch', 'keyword'],
    ['css', '.box { color: red; }', 'selector'],
    ['jsx', 'const view = <Card />;', 'tag'],
    ['tsx', 'const view: JSX.Element = <Card />;', 'tag'],
  ])('highlights %s fences in rendered Markdown', (language, code, token) => {
    const source = ['```' + language, code, '```'].join('\n');
    expect(renderToStaticMarkup(<Markdown source={source} />)).toContain(`class="th-${token}"`);
  });

  it('keeps CSV columns aligned across empty cells, escaped quotes and embedded line breaks', () => {
    const code = 'name,notes,qty\r\n"Lee, Amy","said ""yes""\r\ntoday",3\r\nSam,,0\r\n,"still, typing';
    const { tokens } = codeHighlighter.tokenize(code, { lang: 'csv' });
    expect(tokens.map((token) => token.value).join('')).toBe(code);
    const fields = tokens.filter((token) => token.className);
    expect(fields.map((token) => token.value)).toEqual([
      'name',
      'notes',
      'qty',
      '"Lee, Amy"',
      '"said ""yes""\r\ntoday"',
      '3',
      'Sam',
      '0',
      '"still, typing',
    ]);
    const [first, second, third] = fields.map((token) => token.className);
    expect(new Set([first, second, third]).size).toBe(3);
    expect(fields.map((token) => token.className)).toEqual([
      first,
      second,
      third,
      first,
      second,
      third,
      first,
      third,
      second,
    ]);
  });

  it('colors nested examples inside a Markdown fence without turning example links into navigation', () => {
    const example = ['````markdown', '[Help](help.md)', '```py', 'def greet(): pass', '```', '````'].join('\n');
    const html = renderToStaticMarkup(<Markdown source={example} />);
    expect(html).toContain('class="th-link"');
    expect(html).toContain('class="th-function"');
    expect(html).not.toContain('href=');
  });

  it.each(['', 'unknown', 'text', 'makefile', 'powershell'])(
    'leaves %s fences and inline code as escaped plain text',
    (language) => {
      const source = ['`echo $HOME`', '', '```' + language, '<em>hello</em>', '```'].join('\n');
      const html = renderToStaticMarkup(<Markdown source={source} />);
      expect(html).toContain('&lt;em&gt;hello&lt;/em&gt;');
      expect(html).not.toContain('class="th-');
    },
  );

  it('renders the same safe technical content from a document after a JSON round trip', () => {
    // Given: a parsed document with a table, highlighted code, a script tag and an unsafe link
    const parsed = parseMarkdown(source);

    // When: the document crosses a JSON boundary and is rendered with React
    const document = JSON.parse(JSON.stringify(parsed));
    const html = renderToStaticMarkup(<Markdown source={document} />);

    // Then: the round trip is lossless and the rendered output is identical to the original document's
    expect(JSON.stringify(document)).toBe(JSON.stringify(parseMarkdown(source)));
    expect(html).toBe(renderToStaticMarkup(<Markdown source={parsed} />));
    // And: headings, tables and highlighted code render, while the script and javascript: link do not
    expect(html).toContain('id="contents"');
    expect(html).toContain('<strong>JSON</strong>');
    expect(html).toContain('<table');
    expect(html).toContain('class="language-json"');
    expect(html).toContain('class="language-yml"');
    expect(html.match(/th-property/g)).toHaveLength(2);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('href="https://example.com"');
  });

  it('embeds a standalone diagram as a deterministic SVG image without mutating the document', async () => {
    // Given: a document holding one mermaid code block
    const document = parseMarkdown('```mermaid\nflowchart LR\n  Start --> Finish\n```');

    // When: diagrams are rendered for a static renderer, twice
    const first = await withDiagrams(document);
    const second = await withDiagrams(document);

    // Then: both renders are identical, carry an SVG data URL naming the node, and the source document is unchanged
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    const imageUrl = JSON.stringify(first).match(/data:image\/svg\+xml,[^"\\]+/)?.[0];
    expect(imageUrl).toBeDefined();
    const svg = decodeURIComponent(imageUrl ?? '');
    expect(svg).toContain('Finish');
    expect(svg).toContain('--pele-fg:light-dark(#292929,#ededed)');
    expect(svg).toContain('--pele-line:light-dark(#606060,#b9b9b9)');
    expect(svg).toContain('--pele-surface:light-dark(#fdfdfd,#303030)');
    expect(svg).not.toContain('background-color:var(--pele-bg)');
    expect(document.children[0].type).toBe('code');
  });

  it('reparses the full response independently for every streaming update', () => {
    // Given / When: an incomplete heading is parsed in streaming mode, then the complete response
    const partial = parseMarkdown('Started.\n\n##', { streaming: true });
    const complete = 'Started.\n\n## Finished';

    // Then: the dangling heading marker is held back while streaming, and a complete response parses the same
    expect(partial.children.map((block) => block.type)).toEqual(['paragraph']);
    expect(parseMarkdown(complete, { streaming: true })).toEqual(parseMarkdown(complete));
    expect(parseMarkdown('Started.\n\n##').children.map((block) => block.type)).toEqual(['paragraph', 'heading']);
  });
});
