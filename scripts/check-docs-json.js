import {readFileSync, readdirSync} from 'node:fs';
import {extname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const partialClass = '.intentionally-partial-json';

function isPartial(line) {
  const attr = /^\s*\{:\s*([^}]+)\}\s*$/.exec(line || '');
  return attr && attr[1].split(/\s+/).includes(partialClass);
}

function parseError(json) {
  try {
    JSON.parse(json);
    return null;
  } catch (error) {
    return error.message;
  }
}

// Inspect fenced code blocks, including ones indented within list items.
// Consume other-language fences too so that examples of Markdown are ignored.
export function validateJsonBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  const errors = [];
  for (let i = 0; i < lines.length; ++i) {
    const open = /^\s*(`{3,}|~{3,})\s*(.*)$/.exec(lines[i]);
    if (!open) continue;
    const fence = open[1];
    const json = /^json(?:\s|$)/i.test(open[2]);
    const start = i + 1;
    const partial = isPartial(lines[i - 1]);
    const content = [];
    while (++i < lines.length) {
      const close = /^\s*(`{3,}|~{3,})\s*$/.exec(lines[i]);
      if (close && close[1][0] === fence[0]
          && close[1].length >= fence.length) break;
      content.push(lines[i]);
    }
    if (!json) continue;
    if (i === lines.length) {
      errors.push({line: start, message: 'unterminated JSON fence'});
      continue;
    }
    const source = content.join('\n');
    let message = parseError(source);
    if (message && partial) {
      const objectError = parseError('{' + source + '}');
      const arrayError = parseError('[' + source + ']');
      message = objectError && arrayError
        ? 'invalid partial JSON: object: ' + objectError + '; array: ' + arrayError
        : null;
    }
    if (message) errors.push({line: start, message});
  }
  return errors;
}

function* markdownFiles(dir) {
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(path);
    else if (entry.isFile() && extname(entry.name) === '.md') yield path;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const path of markdownFiles('docs/docs')) {
    for (const {line, message} of validateJsonBlocks(readFileSync(path, 'utf8'))) {
      process.stderr.write(path + ':' + line + ': ' + message + '\n');
      process.exitCode = 1;
    }
  }
}
