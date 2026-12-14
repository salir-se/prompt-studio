import { parser } from '@lezer/javascript';
import beautify from 'js-beautify';
import { applyEdits, format, parse, type ParseError } from 'jsonc-parser';
import { parseDocument, visit } from 'yaml';

function json(text: string, comments: boolean) {
  const errors: ParseError[] = [];
  parse(text, errors, { disallowComments: !comments, allowTrailingComma: comments });
  if (errors.length) throw new Error('Invalid JSON');
  // Only change whitespace. Parsing and re-serializing values would round
  // large identifiers, reorder integer keys and drop duplicate properties.
  return applyEdits(text, format(text, undefined, { tabSize: 2, insertSpaces: true, eol: '\n' }));
}

function yaml(text: string) {
  // Converting flow collections to block form must not round a numeric
  // literal, lose a block scalar's final newline or rewrite a quoted value.
  function read(source: string) {
    const doc = parseDocument(source, { intAsBigInt: true });
    if (doc.errors.length || doc.warnings.length) throw new Error('Invalid YAML');
    const scalars: string[] = [];
    visit(doc, {
      Scalar(_, scalar) {
        scalars.push(JSON.stringify([scalar.type, scalar.source, scalar.tag]));
      },
    });
    return { doc, signature: JSON.stringify(scalars) };
  }
  const { doc, signature } = read(text);
  visit(doc, {
    Collection(_, node) {
      node.flow = false;
    },
  });
  const result = doc.toString({ lineWidth: 0 }).replace(/\n$/, '');
  if (read(result).signature !== signature) throw new Error('YAML values changed');
  return result;
}

const typescript = parser.configure({ dialect: 'ts' });
function script(text: string, ts: boolean) {
  const language = ts ? typescript : parser;
  function tokens(source: string) {
    const tree = language.parse(source);
    const leaves: string[] = [];
    tree.iterate({
      enter(node) {
        if (node.type.isError) throw new Error('Invalid script');
        if (!node.node.firstChild) leaves.push(source.slice(node.from, node.to));
      },
    });
    return JSON.stringify([tree.toString(), leaves]);
  }
  const before = tokens(text);
  const output = beautify.js(text, { indent_size: 2 });
  if (tokens(output) !== before) throw new Error('Script changed');
  return output;
}

export function formatCode(text: string, language: string) {
  if (!text.trim()) return text;
  if (text.length > 100_000) throw new Error('Example too large');
  switch (language.toLowerCase()) {
    case 'json':
    case 'jsonc':
      return json(text, language.toLowerCase() === 'jsonc');
    case 'yaml':
    case 'yml':
      return yaml(text);
    case 'js':
    case 'javascript':
      return script(text, false);
    case 'ts':
    case 'typescript':
      return script(text, true);
    default:
      return text;
  }
}
