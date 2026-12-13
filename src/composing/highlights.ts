import type { PromptAnnotation, PromptToken } from '@prompt-studio/prompts';
import { attached } from '../design/annotations';

/** Split the backdrop only. A span can belong to several overlapping notes. */
export function highlightTokens(tokens: PromptToken[], text: string, notes: readonly PromptAnnotation[]) {
  if (!notes.length) return tokens;
  const ranges = notes.flatMap((note, index) =>
    attached(note, text) ? [{ start: note.start, end: note.start + note.quote.length, index, color: note.color }] : [],
  );
  const boundaries = [...new Set(ranges.flatMap((range) => [range.start, range.end]))].sort((a, b) => a - b);
  const output: (PromptToken & { highlight?: { color: string; indices: number[] } })[] = [];
  let offset = 0;
  let next = 0;
  let highlight;
  for (const token of tokens) {
    const start = offset;
    const end = start + token.text.length;
    while (offset < end) {
      if (boundaries[next] === offset) {
        next++;
        const active = ranges.filter((range) => range.start <= offset && range.end > offset);
        highlight = active.length
          ? { color: active.at(-1)!.color, indices: active.map((range) => range.index) }
          : undefined;
      }
      const stop = Math.min(end, boundaries[next] ?? end);
      output.push({ ...token, text: token.text.slice(offset - start, stop - start), highlight });
      offset = stop;
    }
  }
  return output;
}
