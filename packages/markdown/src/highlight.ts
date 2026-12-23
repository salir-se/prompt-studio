import { createHighlighter, defineLanguage, type TokenRange } from '@tanstack/highlight/core';
import { css } from '@tanstack/highlight/languages/css';
import { diff } from '@tanstack/highlight/languages/diff';
import { dockerfile } from '@tanstack/highlight/languages/dockerfile';
import { env } from '@tanstack/highlight/languages/env';
import { graphql } from '@tanstack/highlight/languages/graphql';
import { html } from '@tanstack/highlight/languages/html';
import { http } from '@tanstack/highlight/languages/http';
import { ini } from '@tanstack/highlight/languages/ini';
import { js } from '@tanstack/highlight/languages/js';
import { json } from '@tanstack/highlight/languages/json';
import { jsx } from '@tanstack/highlight/languages/jsx';
import { markdown } from '@tanstack/highlight/languages/markdown';
import { python } from '@tanstack/highlight/languages/python';
import { shell } from '@tanstack/highlight/languages/shell';
import { sql } from '@tanstack/highlight/languages/sql';
import { toml } from '@tanstack/highlight/languages/toml';
import { ts } from '@tanstack/highlight/languages/ts';
import { tsx } from '@tanstack/highlight/languages/tsx';
import { yaml } from '@tanstack/highlight/languages/yaml';
import { createTanStackMarkdownHighlighter } from '@tanstack/highlight/markdown';

// Cycle the theme's token colors by column, including empty fields. Keep delimiters
// in the original text so copying a preview preserves quotes and line endings.
const columnColors = ['property', 'string', 'literal', 'variable'] as const;
const csv = defineLanguage({
  name: 'csv',
  tokenize(code) {
    const ranges: TokenRange[] = [];
    let start = 0;
    let column = 0;
    let quoted = false;
    for (let i = 0; i <= code.length; i++) {
      const char = code[i];
      if (char === '"' && (quoted || i === start)) {
        if (quoted && code[i + 1] === '"') i++;
        else quoted = !quoted;
        continue;
      }
      if (i < code.length && (quoted || (char !== ',' && char !== '\r' && char !== '\n'))) continue;
      if (i > start) ranges.push({ start, end: i, className: columnColors[column % columnColors.length] });
      column = char === ',' ? column + 1 : 0;
      start = i + 1;
    }
    return ranges;
  },
});

export const codeHighlighter = createHighlighter({
  languages: [
    css,
    diff,
    dockerfile,
    { ...env, aliases: [...(env.aliases ?? []), '.env'] },
    graphql,
    html,
    http,
    ini,
    js,
    json,
    jsx,
    markdown,
    python,
    shell,
    sql,
    toml,
    ts,
    tsx,
    yaml,
    csv,
  ],
});
export const highlightCodeHtml = createTanStackMarkdownHighlighter(codeHighlighter);
