import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { formatEnvValue, parseEnv } from '../parser/env-parser.js';
import type { VariableRule } from '../parser/schema-parser.js';
import type { ValidatorRegistry } from '../validators/registry.js';
import { defaultRegistry } from '../validators/registry.js';
import { resolveSchema } from './checker.js';

export interface FixItem {
  key: string;
  value: string;
  reason: 'missing' | 'empty';
  rule: VariableRule;
}

export interface PromptIO {
  ask(question: string): Promise<string>;
  write(text: string): void;
  close?: (() => void) | undefined;
}

export interface FixResult {
  added: string[];
  updated: string[];
  skipped: string[];
  createdFile: boolean;
  envPath: string;
}

export interface InteractiveFixOptions {
  envPath: string;
  examplePath?: string | undefined;
  schemaPath?: string | undefined;
  registry?: ValidatorRegistry | undefined;
  io?: PromptIO | undefined;
}

export function createReadlinePromptIO(): PromptIO {
  const rl = createInterface({ input: stdin, output: stdout });
  return {
    ask: (question: string) => rl.question(question),
    write: (text: string) => {
      stdout.write(text);
    },
    close: () => {
      rl.close();
    },
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateAnswer(
  rule: VariableRule,
  value: string,
  registry: ValidatorRegistry,
): string | undefined {
  if (value === '') {
    return undefined;
  }

  if (rule.type !== undefined) {
    const validator = registry.get(rule.type);
    if (validator) {
      const result = validator.validate(value, {
        key: rule.key,
        rule,
        requestedType: rule.type,
      });
      if (!result.valid) {
        return result.message ?? `Invalid value for type "${rule.type}"`;
      }
    }
  }

  if (rule.type !== 'enum' && rule.enumValues !== undefined && rule.enumValues.length > 0) {
    if (!rule.enumValues.includes(value)) {
      return `Value must be one of: ${rule.enumValues.join(', ')}`;
    }
  }

  if (rule.type !== 'string' && rule.type !== 'str' && rule.pattern !== undefined) {
    try {
      if (!new RegExp(rule.pattern).test(value)) {
        return `Value does not match pattern /${rule.pattern}/`;
      }
    } catch {
      return `Invalid regex pattern "${rule.pattern}" in schema`;
    }
  }

  return undefined;
}

function buildPromptLabel(rule: VariableRule): string {
  const tags: string[] = [];
  if (rule.type) {
    tags.push(rule.type);
  }
  if (!rule.required) {
    tags.push('optional');
  }
  const meta = tags.length > 0 ? ` (${tags.join(', ')})` : '';
  const defaultHint =
    rule.defaultValue !== undefined ? ` [default: ${rule.defaultValue}]` : '';
  const description = rule.description ? `  # ${rule.description}\n` : '';
  return `${description}${rule.key}${meta}${defaultHint}: `;
}

async function promptForRule(
  rule: VariableRule,
  registry: ValidatorRegistry,
  io: PromptIO,
): Promise<string> {
  const label = buildPromptLabel(rule);

  while (true) {
    const raw = (await io.ask(label)).trim();
    const candidate = raw === '' && rule.defaultValue !== undefined ? rule.defaultValue : raw;

    if (candidate === '') {
      if (rule.required) {
        io.write(`  ! "${rule.key}" is required. Please provide a value.\n`);
        continue;
      }
      return '';
    }

    const errorMessage = validateAnswer(rule, candidate, registry);
    if (errorMessage !== undefined) {
      io.write(`  ! ${errorMessage}\n`);
      continue;
    }

    return candidate;
  }
}

/**
 * Safely applies fixes to an existing `.env` string without ever overwriting
 * existing non-empty values or unrelated comments.
 */
export function applyFixes(existingContent: string, fixes: FixItem[]): string {
  if (fixes.length === 0) {
    return existingContent;
  }

  const lineEnding = existingContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = existingContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const existingParsed = parseEnv(existingContent);
  const toAppend: FixItem[] = [];

  for (const fix of fixes) {
    if (fix.reason === 'empty') {
      const entry = existingParsed.entries.get(fix.key);
      if (!entry || entry.value !== '') {
        continue;
      }
      const lineIndex = entry.line - 1;
      const currentLine = lines[lineIndex] ?? '';
      const exportPrefix = /^\s*export\s+/.test(currentLine) ? 'export ' : '';
      const keyPattern = new RegExp(`^\\s*(?:export\\s+)?${escapeRegExp(fix.key)}\\s*=`);
      if (keyPattern.test(currentLine)) {
        lines[lineIndex] = `${exportPrefix}${fix.key}=${formatEnvValue(fix.value)}`;
      }
    } else {
      if (existingParsed.entries.has(fix.key)) {
        continue;
      }
      toAppend.push(fix);
    }
  }

  let result = lines.join('\n');
  if (toAppend.length > 0) {
    const trimmedEnd = result.replace(/\n+$/, '');
    const header = trimmedEnd.length > 0 ? `${trimmedEnd}\n\n# Added by env-doctor\n` : '';
    const additions = toAppend
      .map((item) => `${item.key}=${formatEnvValue(item.value)}`)
      .join('\n');
    result = `${header}${additions}\n`;
  } else if (!result.endsWith('\n')) {
    result = `${result}\n`;
  }

  return lineEnding === '\r\n' ? result.replace(/\n/g, '\r\n') : result;
}

function buildEnvFromTemplate(templateContent: string, values: Map<string, string>): string {
  const lineEnding = templateContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = templateContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  const updated = lines.map((line) => {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      return line;
    }
    const exportMatch = /^(\s*export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    if (!exportMatch) {
      return line;
    }
    const prefix = exportMatch[1] ?? '';
    const key = exportMatch[2] ?? '';
    if (!values.has(key)) {
      return line;
    }
    return `${prefix}${key}=${formatEnvValue(values.get(key) ?? '')}`;
  });

  let output = updated.join('\n');
  if (!output.endsWith('\n')) {
    output += '\n';
  }
  return lineEnding === '\r\n' ? output.replace(/\n/g, '\r\n') : output;
}

export async function runInteractiveFix(options: InteractiveFixOptions): Promise<FixResult> {
  const registry = options.registry ?? defaultRegistry;
  const ownsIO = options.io === undefined;
  const io = options.io ?? createReadlinePromptIO();

  try {
    const exampleContent =
      options.examplePath !== undefined && existsSync(options.examplePath)
        ? readFileSync(options.examplePath, 'utf8')
        : undefined;
    const schemaContent =
      options.schemaPath !== undefined && existsSync(options.schemaPath)
        ? readFileSync(options.schemaPath, 'utf8')
        : undefined;

    const { schema } = resolveSchema(exampleContent, schemaContent);
    const fileExisted = existsSync(options.envPath);
    const existingContent = fileExisted ? readFileSync(options.envPath, 'utf8') : '';
    const parsedEnv = parseEnv(existingContent);

    const fixes: FixItem[] = [];
    const added: string[] = [];
    const updated: string[] = [];
    const skipped: string[] = [];

    for (const key of schema.order) {
      const rule = schema.variables.get(key);
      if (!rule) {
        continue;
      }
      const entry = parsedEnv.entries.get(key);
      if (entry && entry.value !== '') {
        continue;
      }
      if (entry && entry.value === '' && !rule.required) {
        skipped.push(key);
        continue;
      }

      const value = await promptForRule(rule, registry, io);
      if (value === '' && !rule.required && !entry) {
        skipped.push(key);
        continue;
      }

      const reason = entry ? 'empty' : 'missing';
      fixes.push({ key, value, reason, rule });
      if (reason === 'missing') {
        added.push(key);
      } else {
        updated.push(key);
      }
    }

    if (fixes.length > 0) {
      const nextContent = applyFixes(existingContent, fixes);
      writeFileSync(options.envPath, nextContent, 'utf8');
      io.write(
        `\nUpdated ${options.envPath}: ${added.length} added, ${updated.length} filled, ${skipped.length} skipped.\n`,
      );
    } else {
      io.write(`\nNo missing or empty required variables to fix in ${options.envPath}.\n`);
    }

    return {
      added,
      updated,
      skipped,
      createdFile: !fileExisted && fixes.length > 0,
      envPath: options.envPath,
    };
  } finally {
    if (ownsIO) {
      io.close?.();
    }
  }
}

export async function runInteractiveInit(options: InteractiveFixOptions): Promise<FixResult> {
  if (existsSync(options.envPath)) {
    options.io?.write(
      `${options.envPath} already exists. Running safe --fix mode so existing secrets are never overwritten.\n\n`,
    );
    return runInteractiveFix(options);
  }

  const registry = options.registry ?? defaultRegistry;
  const ownsIO = options.io === undefined;
  const io = options.io ?? createReadlinePromptIO();

  try {
    const exampleContent =
      options.examplePath !== undefined && existsSync(options.examplePath)
        ? readFileSync(options.examplePath, 'utf8')
        : undefined;
    const schemaContent =
      options.schemaPath !== undefined && existsSync(options.schemaPath)
        ? readFileSync(options.schemaPath, 'utf8')
        : undefined;

    const { schema } = resolveSchema(exampleContent, schemaContent);
    const values = new Map<string, string>();
    const added: string[] = [];
    const skipped: string[] = [];

    for (const key of schema.order) {
      const rule = schema.variables.get(key);
      if (!rule) {
        continue;
      }
      const value = await promptForRule(rule, registry, io);
      if (value === '' && !rule.required) {
        skipped.push(key);
        values.set(key, '');
      } else {
        added.push(key);
        values.set(key, value);
      }
    }

    let nextContent: string;
    if (exampleContent !== undefined) {
      nextContent = buildEnvFromTemplate(exampleContent, values);
    } else {
      const lines = added.map((key) => `${key}=${formatEnvValue(values.get(key) ?? '')}`);
      nextContent = `${lines.join('\n')}\n`;
    }

    writeFileSync(options.envPath, nextContent, 'utf8');
    io.write(`\nCreated ${options.envPath}: ${added.length} set, ${skipped.length} optional left empty.\n`);

    return {
      added,
      updated: [],
      skipped,
      createdFile: true,
      envPath: options.envPath,
    };
  } finally {
    if (ownsIO) {
      io.close?.();
    }
  }
}
