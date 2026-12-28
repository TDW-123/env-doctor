import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CLI_VERSION, parseCliArgs, runCli } from '../../src/cli.js';
import type { PromptIO } from '../../src/core/fixer.js';

function createBufferIO(env: NodeJS.ProcessEnv = {}, promptAnswers: string[] = []) {
  const out: string[] = [];
  const err: string[] = [];
  const queue = [...promptAnswers];
  const prompt: PromptIO = {
    ask: async () => queue.shift() ?? '',
    write: (text) => out.push(text),
  };
  return {
    out,
    err,
    io: {
      stdout: (text: string) => out.push(text),
      stderr: (text: string) => err.push(text),
      env,
      isTTY: false,
      prompt,
    },
  };
}

describe('CLI integration', () => {
  const tmpDir = join(process.cwd(), '.tmp-tests', 'cli');

  beforeEach(() => {
    mkdirSync(tmpDir, { recursive: true });
  });

  afterEach(() => {
    if (existsSync(tmpDir)) {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('parses flags and rejects invalid options or formats', () => {
    const parsed = parseCliArgs([
      '--env=.env.dev',
      '--example=.env.sample',
      '--schema=schema.json',
      '--format=json',
      '--strict',
      '--ci',
      '--no-color',
    ]);
    expect(parsed.envPath).toBe('.env.dev');
    expect(parsed.examplePath).toBe('.env.sample');
    expect(parsed.schemaPath).toBe('schema.json');
    expect(parsed.format).toBe('json');
    expect(parsed.strict).toBe(true);
    expect(parsed.ci).toBe(true);
    expect(parsed.noColor).toBe(true);

    expect(() => parseCliArgs(['--unknown'])).toThrow(/Unknown option/);
    expect(() => parseCliArgs(['--format', 'yaml'])).toThrow(/Invalid format/);
    expect(() => parseCliArgs(['--env'])).toThrow(/requires a value/);
  });

  it('handles --help, --version, and --list-validators', async () => {
    const help = createBufferIO();
    expect(await runCli(['--help'], help.io)).toBe(0);
    expect(help.out.join('\n')).toContain('Usage:');

    const version = createBufferIO();
    expect(await runCli(['--version'], version.io)).toBe(0);
    expect(version.out.join('\n')).toBe(CLI_VERSION);

    const list = createBufferIO();
    expect(await runCli(['--list-validators'], list.io)).toBe(0);
    expect(list.out.join('\n')).toContain('url');
    expect(list.out.join('\n')).toContain('port');
  });

  it('runs check with pretty, json, and github CI output and proper exit codes', async () => {
    const envPath = join(tmpDir, '.env');
    const examplePath = join(tmpDir, '.env.example');
    const schemaPath = join(tmpDir, 'schema.json');

    writeFileSync(examplePath, '# @type=url\nAPP_URL=\n# @type=port\nPORT=3000\n');
    writeFileSync(schemaPath, JSON.stringify({ PORT: { type: 'port', required: true } }));
    writeFileSync(envPath, 'APP_URL=https://example.com\nPORT=invalid\nAPI_SECRET=dummy_topsecret_1234\n');

    const jsonRun = createBufferIO();
    const jsonCode = await runCli(
      ['--env', envPath, '--example', examplePath, '--schema', schemaPath, '--ci'],
      jsonRun.io,
    );
    expect(jsonCode).toBe(1);
    const jsonText = jsonRun.out.join('\n');
    expect(() => JSON.parse(jsonText)).not.toThrow();
    expect(jsonText).not.toContain('dummy_topsecret_1234');

    const ghRun = createBufferIO({ GITHUB_ACTIONS: 'true' });
    const ghCode = await runCli(['-e', envPath, '-x', examplePath, '--ci'], ghRun.io);
    expect(ghCode).toBe(1);
    expect(ghRun.out.join('\n')).toContain('::error');
    expect(ghRun.out.join('\n')).not.toContain('dummy_topsecret_1234');

    // Fix values and verify pass
    writeFileSync(envPath, 'APP_URL=https://example.com\nPORT=3000\n');
    const okRun = createBufferIO();
    expect(await runCli(['-e', envPath, '-x', examplePath], okRun.io)).toBe(0);
    expect(okRun.out.join('\n')).toContain('All 2 expected variables are present and valid.');
  });

  it('supports --init and --fix flows and guards missing files / invalid combos', async () => {
    const envPath = join(tmpDir, '.env');
    const examplePath = join(tmpDir, '.env.example');
    writeFileSync(examplePath, '# @type=port @default=3000\nPORT=3000\n');

    const ciFix = createBufferIO();
    expect(await runCli(['--ci', '--fix', '-x', examplePath], ciFix.io)).toBe(1);

    const missingExample = createBufferIO();
    expect(await runCli(['-e', envPath, '-x', join(tmpDir, 'nope')], missingExample.io)).toBe(1);

    const missingSchema = createBufferIO();
    expect(await runCli(['-e', envPath, '-s', join(tmpDir, 'nope.json')], missingSchema.io)).toBe(1);

    const missingEnv = createBufferIO();
    expect(await runCli(['-e', envPath, '-x', examplePath], missingEnv.io)).toBe(1);
    expect(missingEnv.err.join('\n')).toContain('env-doctor --init');

    const initRun = createBufferIO({}, ['']);
    expect(await runCli(['--init', '-e', envPath, '-x', examplePath], initRun.io)).toBe(0);
    expect(readFileSync(envPath, 'utf8')).toContain('PORT=3000');

    const fixRun = createBufferIO({}, []);
    expect(await runCli(['--fix', '-e', envPath, '-x', examplePath], fixRun.io)).toBe(0);
  });
});
