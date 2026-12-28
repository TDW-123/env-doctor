import { existsSync } from 'node:fs';
import { checkEnvFiles } from './core/checker.js';
import type { PromptIO } from './core/fixer.js';
import { runInteractiveFix, runInteractiveInit } from './core/fixer.js';
import type { OutputFormat } from './reporters/index.js';
import { formatReport } from './reporters/index.js';
import { shouldUseColor } from './utils/ansi.js';
import type { ValidatorRegistry } from './validators/registry.js';
import { defaultRegistry } from './validators/registry.js';

export const CLI_VERSION = '0.1.0';

export interface ParsedCliArgs {
  envPath: string;
  examplePath: string;
  exampleExplicit: boolean;
  schemaPath?: string | undefined;
  fix: boolean;
  init: boolean;
  ci: boolean;
  format?: OutputFormat | undefined;
  strict: boolean;
  noColor: boolean;
  listValidators: boolean;
  help: boolean;
  version: boolean;
}

export interface CliIO {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  prompt?: PromptIO | undefined;
  env?: NodeJS.ProcessEnv | undefined;
  isTTY?: boolean | undefined;
  registry?: ValidatorRegistry | undefined;
}

function getHelpText(): string {
  return `env-doctor v${CLI_VERSION}
Validate, diff, fix, and safeguard .env files.

Usage:
  env-doctor [options]

Options:
  -e, --env <path>         Path to .env file (default: .env)
  -x, --example <path>     Path to .env.example file (default: .env.example)
  -s, --schema <path>      Optional JSON schema file
      --fix                Interactively fill missing or empty required variables
      --init               Interactively create .env from .env.example (never overwrites)
      --ci                 CI mode: non-interactive, exit 1 on failure, JSON/GitHub output
  -f, --format <fmt>       Output format: pretty | json | github
      --strict             Treat warnings as failures (exit code 1)
      --no-color           Disable ANSI colors in terminal output
      --list-validators    List all available type validators
  -h, --help               Show this help message
  -v, --version            Show version number

Examples:
  env-doctor
  env-doctor --env .env.production --example .env.example --strict
  env-doctor --fix
  env-doctor --init
  env-doctor --ci --format github
  env-doctor --ci --format json`;
}

function requireFlagValue(argv: string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (next === undefined || next.startsWith('-')) {
    throw new Error(`Flag "${flag}" requires a value`);
  }
  return next;
}

function parseFormat(value: string): OutputFormat {
  const normalized = value.toLowerCase();
  if (normalized === 'pretty' || normalized === 'json' || normalized === 'github') {
    return normalized;
  }
  throw new Error(`Invalid format "${value}". Expected one of: pretty, json, github`);
}

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  const args: ParsedCliArgs = {
    envPath: '.env',
    examplePath: '.env.example',
    exampleExplicit: false,
    fix: false,
    init: false,
    ci: false,
    strict: false,
    noColor: false,
    listValidators: false,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === undefined) {
      continue;
    }

    switch (token) {
      case '-e':
      case '--env':
        args.envPath = requireFlagValue(argv, i, token);
        i += 1;
        break;
      case '-x':
      case '--example':
        args.examplePath = requireFlagValue(argv, i, token);
        args.exampleExplicit = true;
        i += 1;
        break;
      case '-s':
      case '--schema':
        args.schemaPath = requireFlagValue(argv, i, token);
        i += 1;
        break;
      case '-f':
      case '--format':
        args.format = parseFormat(requireFlagValue(argv, i, token));
        i += 1;
        break;
      case '--fix':
        args.fix = true;
        break;
      case '--init':
        args.init = true;
        break;
      case '--ci':
        args.ci = true;
        break;
      case '--strict':
        args.strict = true;
        break;
      case '--no-color':
        args.noColor = true;
        break;
      case '--list-validators':
        args.listValidators = true;
        break;
      case '-h':
      case '--help':
        args.help = true;
        break;
      case '-v':
      case '--version':
        args.version = true;
        break;
      default: {
        if (token.startsWith('--format=')) {
          args.format = parseFormat(token.slice('--format='.length));
        } else if (token.startsWith('--env=')) {
          args.envPath = token.slice('--env='.length);
        } else if (token.startsWith('--example=')) {
          args.examplePath = token.slice('--example='.length);
          args.exampleExplicit = true;
        } else if (token.startsWith('--schema=')) {
          args.schemaPath = token.slice('--schema='.length);
        } else {
          throw new Error(`Unknown option: ${token}`);
        }
        break;
      }
    }
  }

  return args;
}

function formatValidatorList(registry: ValidatorRegistry): string {
  const validators = registry.list();
  const lines = ['Available validators:', ''];
  for (const validator of validators) {
    const aliases =
      validator.aliases && validator.aliases.length > 0
        ? ` (aliases: ${validator.aliases.join(', ')})`
        : '';
    lines.push(`  ${validator.name.padEnd(10)}${validator.description}${aliases}`);
  }
  return lines.join('\n');
}

export async function runCli(argv: string[], io?: CliIO): Promise<number> {
  const stdout = io?.stdout ?? ((text: string) => process.stdout.write(`${text}\n`));
  const stderr = io?.stderr ?? ((text: string) => process.stderr.write(`${text}\n`));
  const env = io?.env ?? process.env;
  const registry = io?.registry ?? defaultRegistry;

  let args: ParsedCliArgs;
  try {
    args = parseCliArgs(argv);
  } catch (error) {
    stderr(`env-doctor: ${error instanceof Error ? error.message : String(error)}`);
    stderr('Run `env-doctor --help` for usage.');
    return 1;
  }

  if (args.help) {
    stdout(getHelpText());
    return 0;
  }

  if (args.version) {
    stdout(CLI_VERSION);
    return 0;
  }

  if (args.listValidators) {
    stdout(formatValidatorList(registry));
    return 0;
  }

  if (args.ci && (args.fix || args.init)) {
    stderr('env-doctor: --ci cannot be combined with interactive --fix or --init.');
    return 1;
  }

  const exampleExists = existsSync(args.examplePath);
  const schemaExists = args.schemaPath !== undefined && existsSync(args.schemaPath);

  if (args.schemaPath !== undefined && !schemaExists) {
    stderr(`env-doctor: schema file not found: ${args.schemaPath}`);
    return 1;
  }

  if (args.exampleExplicit && !exampleExists) {
    stderr(`env-doctor: example file not found: ${args.examplePath}`);
    return 1;
  }

  if (!exampleExists && !schemaExists) {
    stderr(
      `env-doctor: no .env.example or --schema file found (looked for ${args.examplePath}).`,
    );
    return 1;
  }

  const effectiveExample = exampleExists ? args.examplePath : undefined;

  try {
    if (args.init) {
      await runInteractiveInit({
        envPath: args.envPath,
        examplePath: effectiveExample,
        schemaPath: args.schemaPath,
        registry,
        io: io?.prompt,
      });
      return 0;
    }

    if (args.fix) {
      await runInteractiveFix({
        envPath: args.envPath,
        examplePath: effectiveExample,
        schemaPath: args.schemaPath,
        registry,
        io: io?.prompt,
      });
      return 0;
    }
  } catch (error) {
    stderr(`env-doctor: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }

  if (!existsSync(args.envPath)) {
    stderr(
      `env-doctor: environment file not found: ${args.envPath}. Run \`env-doctor --init\` to create one.`,
    );
    return 1;
  }

  try {
    const report = checkEnvFiles({
      envPath: args.envPath,
      examplePath: effectiveExample,
      schemaPath: args.schemaPath,
      registry,
      strict: args.strict,
    });

    const format: OutputFormat =
      args.format ??
      (args.ci ? (env['GITHUB_ACTIONS'] === 'true' ? 'github' : 'json') : 'pretty');

    const color = shouldUseColor({
      noColor: args.noColor,
      ci: args.ci,
      isTTY: io?.isTTY,
      env,
    });

    stdout(formatReport(report, format, { color }));
    return report.ok ? 0 : 1;
  } catch (error) {
    stderr(`env-doctor: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}
