import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PromptIO } from '../../src/core/fixer.js';
import { applyFixes, runInteractiveFix, runInteractiveInit } from '../../src/core/fixer.js';

function makeMockIO(answers: string[]): { io: PromptIO; output: string[] } {
  const queue = [...answers];
  const output: string[] = [];
  const io: PromptIO = {
    ask: async (question: string) => {
      output.push(question);
      return queue.shift() ?? '';
    },
    write: (text: string) => {
      output.push(text);
    },
  };
  return { io, output };
}

describe('fixer', () => {
  const tmpDir = join(process.cwd(), '.tmp-tests', 'fixer');

  beforeEach(() => {
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    if (existsSync(tmpDir)) {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('applies fixes without overwriting existing non-empty values or comments', () => {
    const existing = [
      '# Keep this comment',
      'EXISTING_SECRET=keep_me_safe',
      'export EMPTY_KEY=',
      '',
    ].join('\n');

    const result = applyFixes(existing, [
      {
        key: 'EXISTING_SECRET',
        value: 'should-not-replace',
        reason: 'missing',
        rule: { key: 'EXISTING_SECRET', required: true },
      },
      {
        key: 'EMPTY_KEY',
        value: 'filled value',
        reason: 'empty',
        rule: { key: 'EMPTY_KEY', required: true },
      },
      {
        key: 'NEW_PORT',
        value: '8080',
        reason: 'missing',
        rule: { key: 'NEW_PORT', required: true, type: 'port' },
      },
    ]);

    expect(result).toContain('# Keep this comment');
    expect(result).toContain('EXISTING_SECRET=keep_me_safe');
    expect(result).toContain('export EMPTY_KEY="filled value"');
    expect(result).toContain('# Added by env-doctor\nNEW_PORT=8080\n');
    expect(applyFixes(existing, [])).toBe(existing);
  });

  it('runs interactive --fix, re-prompting on invalid values and skipping optional empty values', async () => {
    const envPath = join(tmpDir, '.env');
    const examplePath = join(tmpDir, '.env.example');

    writeFileSync(examplePath, [
      '# @type=port @default=3000',
      'PORT=3000',
      '# @required',
      'API_KEY=',
      '# @optional',
      'OPT_FLAG=',
      '# @optional',
      'OPT_MISSING=',
    ].join('\n'));
    writeFileSync(envPath, 'API_KEY=existing_secret_value\nOPT_FLAG=\n');

    const { io, output } = makeMockIO(['not-a-port', '', '']);
    const result = await runInteractiveFix({ envPath, examplePath, io });

    expect(result.added).toEqual(['PORT']);
    expect(result.updated).toEqual([]);
    expect(result.skipped).toEqual(['OPT_FLAG', 'OPT_MISSING']);
    expect(output.join('')).toContain('Expected a numeric port');

    const saved = readFileSync(envPath, 'utf8');
    expect(saved).toContain('API_KEY=existing_secret_value');
    expect(saved).toContain('PORT=3000');
  });

  it('creates .env from template on --init and falls back to safe --fix when .env exists', async () => {
    const envPath = join(tmpDir, '.env');
    const examplePath = join(tmpDir, '.env.example');

    writeFileSync(
      examplePath,
      [
        '# Server configuration',
        '# @type=port @default=4000 @description HTTP port',
        'PORT=4000',
        '# @required',
        'TOKEN=',
        '# @optional',
        'OPTIONAL_NOTE=',
      ].join('\n'),
    );

    const initMock = makeMockIO(['', '', 'my-token', '']);
    const initResult = await runInteractiveInit({ envPath, examplePath, io: initMock.io });
    expect(initResult.createdFile).toBe(true);
    expect(initResult.added).toEqual(['PORT', 'TOKEN']);
    expect(initResult.skipped).toEqual(['OPTIONAL_NOTE']);

    const created = readFileSync(envPath, 'utf8');
    expect(created).toContain('# Server configuration');
    expect(created).toContain('PORT=4000');
    expect(created).toContain('TOKEN=my-token');
    expect(initMock.output.join('')).toContain('is required');

    // Second --init must not overwrite existing secrets
    const secondMock = makeMockIO([]);
    const secondResult = await runInteractiveInit({ envPath, examplePath, io: secondMock.io });
    expect(secondResult.createdFile).toBe(false);
    expect(secondMock.output.join('')).toContain('never overwritten');
    expect(readFileSync(envPath, 'utf8')).toContain('TOKEN=my-token');
  });
});
