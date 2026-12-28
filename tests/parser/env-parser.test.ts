import { describe, expect, it } from 'vitest';
import { formatEnvValue, parseEnv } from '../../src/parser/env-parser.js';

describe('env-parser', () => {
  it('parses basic, quoted, escaped, export, and comment lines', () => {
    const content = [
      '# header comment ignored after blank line',
      '',
      '# @type=url',
      '# Public URL',
      'export APP_URL=https://example.com#section # inline comment',
      'GREETING="hello\\n\\"world\\"\\t\\\\end\\r!" # double quoted',
      "LITERAL='raw\\nvalue' # single quoted",
      'EMPTY_VAL=',
      'COMMENT_ONLY=# just a comment',
      'UNCLOSED="abc',
      'UNKNOWN_ESC="a\\qb"',
    ].join('\r\n');

    const parsed = parseEnv(content);
    expect(parsed.syntaxErrors).toHaveLength(0);
    expect(parsed.duplicates).toHaveLength(0);
    expect(parsed.order).toEqual([
      'APP_URL',
      'GREETING',
      'LITERAL',
      'EMPTY_VAL',
      'COMMENT_ONLY',
      'UNCLOSED',
      'UNKNOWN_ESC',
    ]);

    const appUrl = parsed.entries.get('APP_URL');
    expect(appUrl?.value).toBe('https://example.com#section');
    expect(appUrl?.comments).toEqual(['@type=url', 'Public URL']);
    expect(appUrl?.inlineComment).toBe('inline comment');
    expect(appUrl?.line).toBe(5);

    expect(parsed.entries.get('GREETING')?.value).toBe('hello\n"world"\t\\end\r!');
    expect(parsed.entries.get('LITERAL')?.value).toBe('raw\\nvalue');
    expect(parsed.entries.get('LITERAL')?.inlineComment).toBe('single quoted');
    expect(parsed.entries.get('EMPTY_VAL')?.value).toBe('');
    expect(parsed.entries.get('COMMENT_ONLY')?.value).toBe('');
    expect(parsed.entries.get('COMMENT_ONLY')?.inlineComment).toBe('just a comment');
    expect(parsed.entries.get('UNCLOSED')?.value).toBe('abc');
    expect(parsed.entries.get('UNKNOWN_ESC')?.value).toBe('a\\qb');
  });

  it('tracks duplicate keys and syntax errors', () => {
    const content = [
      'FOO=1',
      'INVALID LINE WITHOUT EQUALS',
      '123BAD=value',
      'FOO=2',
    ].join('\n');

    const parsed = parseEnv(content);
    expect(parsed.syntaxErrors).toHaveLength(2);
    expect(parsed.syntaxErrors[0]?.line).toBe(2);
    expect(parsed.syntaxErrors[1]?.line).toBe(3);
    expect(parsed.duplicates).toEqual([{ key: 'FOO', line: 4, previousLine: 1 }]);
    expect(parsed.entries.get('FOO')?.value).toBe('2');
  });

  it('formats values safely for writing back to .env', () => {
    expect(formatEnvValue('')).toBe('');
    expect(formatEnvValue('simple')).toBe('simple');
    expect(formatEnvValue('https://example.com')).toBe('https://example.com');
    expect(formatEnvValue('hello world')).toBe('"hello world"');
    expect(formatEnvValue('a"b\nc\td\\e')).toBe('"a\\"b\\nc\\td\\\\e"');
  });
});
