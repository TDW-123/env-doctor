import { describe, expect, it } from 'vitest';
import { checkEnv } from '../../src/core/checker.js';
import { formatReport } from '../../src/reporters/index.js';

describe('reporters', () => {
  const failingReport = checkEnv({
    envContent: 'PORT=99999\nAPI_TOKEN=dummy_secret_token_123456\n',
    exampleContent: '# @type=url\nAPP_URL=\n# @type=port\nPORT=3000\n',
    envFile: '.env',
    exampleFile: '.env.example',
  });

  const passingReport = checkEnv({
    envContent: 'APP_URL=https://example.com\n',
    exampleContent: '# @type=url\nAPP_URL=https://example.com\n',
    envFile: '.env',
    exampleFile: '.env.example',
  });

  it('formats pretty output with masked values and actionable tip', () => {
    const output = formatReport(failingReport, 'pretty', { color: false });
    expect(output).toContain('Errors (2)');
    expect(output).toContain('Warnings (1)');
    expect(output).toContain('FAIL');
    expect(output).toContain('env-doctor --fix');
    expect(output).toContain('dumm****');
    expect(output).not.toContain('dummy_secret_token_123456');

    const okOutput = formatReport(passingReport, 'pretty', { color: true });
    expect(okOutput).toContain('All 1 expected variables are present and valid.');
  });

  it('formats valid JSON output without leaking secrets', () => {
    const output = formatReport(failingReport, 'json');
    const parsed = JSON.parse(output) as { ok: boolean; issues: unknown[] };
    expect(parsed.ok).toBe(false);
    expect(parsed.issues).toHaveLength(3);
    expect(output).not.toContain('dummy_secret_token_123456');
  });

  it('formats GitHub Actions annotations cleanly and masks secrets', () => {
    const output = formatReport(failingReport, 'github');
    expect(output).toContain('::error file=.env.example,line=2');
    expect(output).toContain('::error file=.env,line=1');
    expect(output).toContain('::warning file=.env,line=2');
    expect(output).toContain('dumm****');
    expect(output).not.toContain('dummy_secret_token_123456');

    const okOutput = formatReport(passingReport, 'github');
    expect(okOutput).toContain('::notice title=env-doctor::All 1 environment variables');
  });
});
