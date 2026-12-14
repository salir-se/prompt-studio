import { diffChars } from 'diff';
import type { PromptAnnotation } from '@prompt-studio/prompts';
import { toast } from 'sonner';
import { attached } from '../design/annotations';
import { formatCode } from './code';

type Notes = readonly PromptAnnotation[];
export type FormatRange = { start: number; end: number };

// Keep repeated highlights distinct. A formatting diff may move a note or
// change whitespace inside its quote, but it never resolves a review.
function reanchor(before: string, after: string, notes: Notes) {
  if (!notes.length) return notes;
  const changes = diffChars(before, after, { maxEditLength: 2000, timeout: 80 });
  if (!changes) return null;
  let from = 0;
  let to = 0;
  const spans: { start: number; end: number; delta: number }[] = [];
  for (const change of changes) {
    if (!change.added && !change.removed)
      spans.push({ start: from, end: from + change.value.length, delta: to - from });
    if (!change.added) from += change.value.length;
    if (!change.removed) to += change.value.length;
  }
  const result: PromptAnnotation[] = [];
  for (const note of notes) {
    if (!attached(note, before)) {
      result.push(note);
      continue;
    }
    const last = note.start + note.quote.length - 1;
    const left = spans.find((span) => span.start <= note.start && note.start < span.end);
    const right = spans.find((span) => span.start <= last && last < span.end);
    if (!left || !right) return null;
    const start = note.start + left.delta;
    const quote = after.slice(start, last + right.delta + 1);
    if (quote.replace(/\s/g, '') !== note.quote.replace(/\s/g, '')) return null;
    result.push({ ...note, start, quote });
  }
  return result;
}

/** Format only the supplied document or section. Never reflow prompt prose,
 * Markdown hard breaks, skill front matter or unrecognized example languages. */
export function formatMarkdown(
  source: string,
  notes: Notes = [],
  range: FormatRange = { start: 0, end: source.length },
) {
  const warnings: string[] = [];
  const body = source.slice(range.start, range.end);
  if (body.includes('\r\n') && /(^|[^\r])\n/.test(body))
    return { text: source, notes, warnings: ['Skipped formatting because line endings are mixed.'] };
  const eol = body.includes('\r\n') ? '\r\n' : '\n';
  const lines = body.split(/\r?\n/);
  const output: string[] = [];
  let i = 0;
  if (range.start === 0 && lines[0] === '---') {
    const end = lines.findIndex((line, n) => n > 0 && /^(---|\.\.\.)\s*$/.test(line));
    i = end < 0 ? lines.length : end + 1;
    for (let n = 0; n < i; n++) output.push(lines[n]);
  }
  function example(raw: string, lang: string, line: number) {
    try {
      return formatCode(raw, lang);
    } catch {
      warnings.push(`Could not format ${lang} at line ${line}. Kept the original example.`);
      return raw;
    }
  }
  while (i < lines.length) {
    const line = lines[i++];
    const fence = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s]*)/.exec(line);
    if (fence) {
      output.push(line);
      const [, indent, marker, language] = fence;
      const close = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}[ \\t]*$');
      const from = i;
      while (i < lines.length && !close.test(lines[i])) i++;
      if (i === lines.length) {
        warnings.push(`Unclosed code fence at line ${from}.`);
        for (let n = from; n < i; n++) output.push(lines[n]);
        break;
      }
      if (i > from) {
        const raw = lines
          .slice(from, i)
          .map((s) => (s.startsWith(indent) ? s.slice(indent.length) : s))
          .join('\n');
        const lang = language || (/^\s*[[{]/.test(raw) ? 'json' : '');
        const formatted = example(raw, lang, from + 1);
        if (formatted === raw) for (let n = from; n < i; n++) output.push(lines[n]);
        else
          output.push(
            formatted
              .split('\n')
              .map((s) => indent + s)
              .join(eol),
          );
      }
      output.push(lines[i++]);
      continue;
    }
    if (/^\s{4}|^\t/.test(line)) {
      output.push(line);
      continue;
    }
    // A standalone JSON value can be an example without a fence. Never
    // rewrite an inline snippet, Markdown link, or a template placeholder.
    if (/^ *(?:\{ *".*\}|\[.*\]) *$/.test(line)) {
      const raw = line.trim();
      try {
        JSON.parse(raw);
        const indent = line.slice(0, line.indexOf(raw));
        output.push(indent + example(raw, 'json', i).replaceAll('\n', eol + indent));
        continue;
      } catch {
        // Ordinary Markdown such as [reference] is not a JSON error.
      }
    }
    const clean = line
      .replace(/^(#{1,6})[ \t]+(?=\S)/, '$1 ')
      .replace(/[ \t]+$/, (spaces) => (spaces.endsWith('  ') ? '  ' : ''));
    if (!clean.trim() && output.at(-1) === '' && i < lines.length) continue;
    output.push(clean.trim() ? clean : '');
  }
  const formatted = output.join(eol);
  if (body === formatted) return { text: source, notes, warnings };
  const text = source.slice(0, range.start) + formatted + source.slice(range.end);
  const moved = reanchor(source, text, notes);
  if (!moved) {
    warnings.push('Skipped formatting to keep highlighted notes attached.');
    return { text: source, notes, warnings };
  }
  return { text, notes: moved, warnings };
}

export function formatForSave(source: string, notes?: Notes, range?: FormatRange) {
  const result = formatMarkdown(source, notes, range);
  if (result.warnings.length) toast.warning(result.warnings[0]);
  return result;
}
