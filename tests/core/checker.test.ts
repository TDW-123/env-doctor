import { describe, expect, it } from 'vitest';
import { checkEnv } from '../../src/core/checker.js';

describe('checker', () => {
  it('passes when all required variables are present and valid', () => {
    const report = checkEnv({
      envContent: 'APP_URL=https://example.com\nPORT=3000\nDEBUG=true\n',
      exampleContent: [
        '# @type=url',
        'APP_URL=https://example.com',
        '# @type=port',
        'PORT=3000',
        '# @type=boolean @optional',
        'DEBUG=false',
      ].join('\n'),
    });

    expect(report.ok).toBe(true);
    expect(report.issues).toHaveLength(0);
    expect(report.summary.totalExpected).toBe(3);
    expect(report.summary.totalFound).toBe(3);
  });

  it('reports missing, empty, unused, duplicate, syntax, and type errors with masked secrets', () => {
    const report = checkEnv({
      envContent: [
        'PORT=99999',
        'API_SECRET=',
        'OPTIONAL_EMPTY=',
        'LEGACY_API_KEY=dummy_secret_value_999999',
        'CUSTOM_TYPE=hello',
        'PORT=3000',
        'BROKEN_LINE',
      ].join('\n'),
      exampleContent: [
        '# @type=url @required',
        'DATABASE_URL=',
        '# @type=port',
        'PORT=3000',
        '# @secret',
        'API_SECRET=',
        '# @optional',
        'OPTIONAL_MISSING=',
        '# @optional',
        'OPTIONAL_EMPTY=',
        '# @type=doesnotexist',
        'CUSTOM_TYPE=hello',
      ].join('\n'),
    });

    expect(report.ok).toBe(false);
    expect(report.summary.missing).toBe(2);
    expect(report.summary.empty).toBe(2);
    expect(report.summary.unused).toBe(1);
    expect(report.summary.duplicates).toBe(1);
    expect(report.summary.syntaxErrors).toBe(1);

    const unused = report.issues.find((i) => i.code === 'UNUSED_KEY');
    expect(unused?.maskedValue).toBe('dumm****');
    expect(JSON.stringify(report)).not.toContain('dummy_secret_value_999999');

    const unknown = report.issues.find((i) => i.code === 'UNKNOWN_VALIDATOR');
    expect(unknown?.severity).toBe('warning');
  });

  it('validates enum and pattern constraints on non-enum/string types', () => {
    const report = checkEnv({
      envContent: 'TIER=enterprise\nVERSION=v1\n',
      schemaContent: JSON.stringify({
        TIER: { enum: ['free', 'pro'], required: true },
        VERSION: { type: 'string', pattern: '^v\\d+$' },
        BAD_REGEX: { enum: ['a'], pattern: '[bad' },
      }),
    });

    expect(report.issues.some((i) => i.key === 'TIER' && i.code === 'INVALID_TYPE')).toBe(true);
    expect(report.issues.some((i) => i.key === 'VERSION')).toBe(false);

    const nonEnumReport = checkEnv({
      envContent: 'CODE=99\nTAG=12\nBROKEN=42\n',
      schemaContent: JSON.stringify({
        CODE: { type: 'integer', enum: ['1', '2'] },
        TAG: { type: 'integer', pattern: '^10$' },
        BROKEN: { type: 'integer', pattern: '[invalid' },
      }),
    });

    expect(nonEnumReport.issues.some((i) => i.key === 'CODE' && i.code === 'INVALID_ENUM')).toBe(
      true,
    );
    expect(nonEnumReport.issues.some((i) => i.key === 'TAG' && i.code === 'INVALID_PATTERN')).toBe(
      true,
    );
    expect(
      nonEnumReport.issues.some((i) => i.key === 'BROKEN' && i.code === 'INVALID_PATTERN'),
    ).toBe(true);
  });

  it('fails on warnings in strict mode', () => {
    const envContent = 'APP_URL=https://example.com\nEXTRA_VAR=hello\n';
    const exampleContent = '# @type=url\nAPP_URL=https://example.com\n';

    expect(checkEnv({ envContent, exampleContent, strict: false }).ok).toBe(true);
    expect(checkEnv({ envContent, exampleContent, strict: true }).ok).toBe(false);
  });
});
