export interface EnvEntry {
  key: string;
  value: string;
  rawValue: string;
  line: number;
  comments: string[];
  inlineComment?: string | undefined;
  rawLine: string;
}

export interface DuplicateKey {
  key: string;
  line: number;
  previousLine: number;
}

export interface EnvSyntaxError {
  line: number;
  rawLine: string;
  message: string;
}

export interface ParsedEnv {
  entries: Map<string, EnvEntry>;
  order: string[];
  duplicates: DuplicateKey[];
  syntaxErrors: EnvSyntaxError[];
}

const VALID_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function parseQuotedValue(
  raw: string,
  quote: '"' | "'",
): { value: string; inlineComment?: string | undefined } {
  let result = '';
  let closed = false;
  let index = 1;

  while (index < raw.length) {
    const char = raw[index];
    if (quote === '"' && char === '\\' && index + 1 < raw.length) {
      const next = raw[index + 1];
      switch (next) {
        case 'n':
          result += '\n';
          break;
        case 'r':
          result += '\r';
          break;
        case 't':
          result += '\t';
          break;
        case '"':
          result += '"';
          break;
        case '\\':
          result += '\\';
          break;
        default:
          result += `\\${next ?? ''}`;
          break;
      }
      index += 2;
      continue;
    }

    if (char === quote) {
      closed = true;
      index += 1;
      break;
    }

    result += char ?? '';
    index += 1;
  }

  if (!closed) {
    return { value: raw.slice(1) };
  }

  const trailing = raw.slice(index).trim();
  if (trailing.startsWith('#')) {
    return { value: result, inlineComment: trailing.slice(1).trim() };
  }

  return { value: result };
}

function parseUnquotedValue(raw: string): { value: string; inlineComment?: string | undefined } {
  const trimmed = raw.trimStart();
  if (trimmed.startsWith('#')) {
    return { value: '', inlineComment: trimmed.slice(1).trim() };
  }

  for (let i = 0; i < trimmed.length; i += 1) {
    const char = trimmed[i];
    const prev = i > 0 ? trimmed[i - 1] : '';
    if (char === '#' && (prev === ' ' || prev === '\t')) {
      const value = trimmed.slice(0, i).trim();
      const inlineComment = trimmed.slice(i + 1).trim();
      return { value, inlineComment };
    }
  }

  return { value: trimmed.trim() };
}

export function parseEnv(content: string): ParsedEnv {
  const entries = new Map<string, EnvEntry>();
  const order: string[] = [];
  const duplicates: DuplicateKey[] = [];
  const syntaxErrors: EnvSyntaxError[] = [];

  const normalized = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  let pendingComments: string[] = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const rawLine = lines[idx] ?? '';
    const lineNumber = idx + 1;
    const trimmed = rawLine.trim();

    if (trimmed === '') {
      pendingComments = [];
      continue;
    }

    if (trimmed.startsWith('#')) {
      pendingComments.push(trimmed.slice(1).trim());
      continue;
    }

    let assignment = trimmed;
    if (/^export\s+/.test(assignment)) {
      assignment = assignment.replace(/^export\s+/, '');
    }

    const eqIndex = assignment.indexOf('=');
    if (eqIndex === -1) {
      syntaxErrors.push({
        line: lineNumber,
        rawLine,
        message: 'Expected KEY=VALUE assignment',
      });
      pendingComments = [];
      continue;
    }

    const key = assignment.slice(0, eqIndex).trim();
    if (!VALID_KEY_PATTERN.test(key)) {
      syntaxErrors.push({
        line: lineNumber,
        rawLine,
        message: `Invalid environment variable name "${key}"`,
      });
      pendingComments = [];
      continue;
    }

    const rawValue = assignment.slice(eqIndex + 1);
    const trimmedValue = rawValue.trimStart();
    let parsedValue: { value: string; inlineComment?: string | undefined };

    if (trimmedValue.startsWith('"')) {
      parsedValue = parseQuotedValue(trimmedValue, '"');
    } else if (trimmedValue.startsWith("'")) {
      parsedValue = parseQuotedValue(trimmedValue, "'");
    } else {
      parsedValue = parseUnquotedValue(rawValue);
    }

    const existing = entries.get(key);
    if (existing) {
      duplicates.push({
        key,
        line: lineNumber,
        previousLine: existing.line,
      });
    } else {
      order.push(key);
    }

    const entry: EnvEntry = {
      key,
      value: parsedValue.value,
      rawValue: rawValue.trim(),
      line: lineNumber,
      comments: pendingComments,
      rawLine,
    };
    if (parsedValue.inlineComment !== undefined) {
      entry.inlineComment = parsedValue.inlineComment;
    }

    entries.set(key, entry);
    pendingComments = [];
  }

  return { entries, order, duplicates, syntaxErrors };
}

export function formatEnvValue(value: string): string {
  if (value === '') {
    return '';
  }

  const needsQuotes = /[\s#"'\n\r\t\\]/.test(value);
  if (!needsQuotes) {
    return value;
  }

  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
  return `"${escaped}"`;
}
