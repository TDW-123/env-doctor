import { readFileSync } from 'node:fs';
import type { ParsedEnv } from '../parser/env-parser.js';
import { parseEnv } from '../parser/env-parser.js';
import type { EnvSchema, VariableRule } from '../parser/schema-parser.js';
import {
  buildSchemaFromExample,
  mergeSchemas,
  parseJsonSchema,
} from '../parser/schema-parser.js';
import { maskValue } from '../utils/mask.js';
import type { ValidatorRegistry } from '../validators/registry.js';
import { defaultRegistry } from '../validators/registry.js';

export type IssueSeverity = 'error' | 'warning';

export type IssueCode =
  | 'SYNTAX_ERROR'
  | 'DUPLICATE_KEY'
  | 'MISSING_KEY'
  | 'EMPTY_VALUE'
  | 'UNUSED_KEY'
  | 'INVALID_TYPE'
  | 'INVALID_ENUM'
  | 'INVALID_PATTERN'
  | 'UNKNOWN_VALIDATOR';

export interface CheckIssue {
  code: IssueCode;
  severity: IssueSeverity;
  key: string;
  message: string;
  line?: number | undefined;
  expectedType?: string | undefined;
  maskedValue?: string | undefined;
  required?: boolean | undefined;
}

export interface CheckSummary {
  totalExpected: number;
  totalFound: number;
  errors: number;
  warnings: number;
  missing: number;
  unused: number;
  empty: number;
  invalid: number;
  duplicates: number;
  syntaxErrors: number;
}

export interface CheckReport {
  ok: boolean;
  strict: boolean;
  envFile: string;
  exampleFile?: string | undefined;
  schemaFile?: string | undefined;
  issues: CheckIssue[];
  summary: CheckSummary;
}

export interface CheckOptions {
  envContent: string;
  exampleContent?: string | undefined;
  schemaContent?: string | undefined;
  envFile?: string | undefined;
  exampleFile?: string | undefined;
  schemaFile?: string | undefined;
  registry?: ValidatorRegistry | undefined;
  strict?: boolean | undefined;
}

export interface CheckFilesOptions {
  envPath: string;
  examplePath?: string | undefined;
  schemaPath?: string | undefined;
  registry?: ValidatorRegistry | undefined;
  strict?: boolean | undefined;
}

export function resolveSchema(
  exampleContent?: string,
  schemaContent?: string,
): { schema: EnvSchema; parsedExample?: ParsedEnv | undefined } {
  let schema: EnvSchema = { variables: new Map(), order: [] };
  let parsedExample: ParsedEnv | undefined;

  if (exampleContent !== undefined) {
    parsedExample = parseEnv(exampleContent);
    schema = buildSchemaFromExample(parsedExample);
  }

  if (schemaContent !== undefined) {
    const jsonSchema = parseJsonSchema(schemaContent);
    schema = exampleContent !== undefined ? mergeSchemas(schema, jsonSchema) : jsonSchema;
  }

  return { schema, parsedExample };
}

function validateConstraints(
  rule: VariableRule,
  value: string,
  line: number,
  registry: ValidatorRegistry,
): CheckIssue[] {
  const issues: CheckIssue[] = [];
  const masked = maskValue(rule.key, value, rule.secret);

  if (rule.type !== undefined) {
    const validator = registry.get(rule.type);
    if (!validator) {
      issues.push({
        code: 'UNKNOWN_VALIDATOR',
        severity: 'warning',
        key: rule.key,
        message: `Unknown validator "@type=${rule.type}"`,
        line,
        expectedType: rule.type,
        maskedValue: masked,
      });
    } else {
      const result = validator.validate(value, {
        key: rule.key,
        rule,
        requestedType: rule.type,
      });
      if (!result.valid) {
        issues.push({
          code: 'INVALID_TYPE',
          severity: 'error',
          key: rule.key,
          message: result.message ?? `Invalid value for type "${rule.type}"`,
          line,
          expectedType: rule.type,
          maskedValue: masked,
        });
        return issues;
      }
    }
  }

  if (rule.type !== 'enum' && rule.enumValues !== undefined && rule.enumValues.length > 0) {
    if (!rule.enumValues.includes(value)) {
      issues.push({
        code: 'INVALID_ENUM',
        severity: 'error',
        key: rule.key,
        message: `Value must be one of: ${rule.enumValues.join(', ')}`,
        line,
        maskedValue: masked,
      });
    }
  }

  if (rule.type !== 'string' && rule.type !== 'str' && rule.pattern !== undefined) {
    try {
      const regex = new RegExp(rule.pattern);
      if (!regex.test(value)) {
        issues.push({
          code: 'INVALID_PATTERN',
          severity: 'error',
          key: rule.key,
          message: `Value does not match pattern /${rule.pattern}/`,
          line,
          maskedValue: masked,
        });
      }
    } catch {
      issues.push({
        code: 'INVALID_PATTERN',
        severity: 'error',
        key: rule.key,
        message: `Invalid regex pattern "${rule.pattern}" in schema`,
        line,
        maskedValue: masked,
      });
    }
  }

  return issues;
}

export function checkEnv(options: CheckOptions): CheckReport {
  const registry = options.registry ?? defaultRegistry;
  const strict = options.strict ?? false;
  const envFile = options.envFile ?? '.env';

  const parsedEnv = parseEnv(options.envContent);
  const { schema } = resolveSchema(options.exampleContent, options.schemaContent);

  const issues: CheckIssue[] = [];

  for (const syntaxError of parsedEnv.syntaxErrors) {
    issues.push({
      code: 'SYNTAX_ERROR',
      severity: 'error',
      key: '(syntax)',
      message: syntaxError.message,
      line: syntaxError.line,
    });
  }

  for (const duplicate of parsedEnv.duplicates) {
    issues.push({
      code: 'DUPLICATE_KEY',
      severity: 'warning',
      key: duplicate.key,
      message: `Duplicate key "${duplicate.key}" (already defined on line ${duplicate.previousLine})`,
      line: duplicate.line,
    });
  }

  for (const key of schema.order) {
    const rule = schema.variables.get(key);
    if (!rule) {
      continue;
    }

    const entry = parsedEnv.entries.get(key);
    if (!entry) {
      const issue: CheckIssue = {
        code: 'MISSING_KEY',
        severity: rule.required ? 'error' : 'warning',
        key,
        message: rule.required
          ? `Missing required variable "${key}"`
          : `Missing optional variable "${key}"`,
        required: rule.required,
      };
      if (rule.type !== undefined) issue.expectedType = rule.type;
      if (rule.line !== undefined) issue.line = rule.line;
      issues.push(issue);
      continue;
    }

    if (entry.value === '') {
      const issue: CheckIssue = {
        code: 'EMPTY_VALUE',
        severity: rule.required ? 'error' : 'warning',
        key,
        message: rule.required
          ? `Required variable "${key}" is empty`
          : `Optional variable "${key}" is empty`,
        line: entry.line,
        maskedValue: '(empty)',
        required: rule.required,
      };
      if (rule.type !== undefined) issue.expectedType = rule.type;
      issues.push(issue);
      continue;
    }

    issues.push(...validateConstraints(rule, entry.value, entry.line, registry));
  }

  for (const key of parsedEnv.order) {
    if (!schema.variables.has(key)) {
      const entry = parsedEnv.entries.get(key);
      if (!entry) {
        continue;
      }
      issues.push({
        code: 'UNUSED_KEY',
        severity: 'warning',
        key,
        message: `Variable "${key}" is defined in ${envFile} but not documented in schema/example`,
        line: entry.line,
        maskedValue: maskValue(key, entry.value),
      });
    }
  }

  const summary: CheckSummary = {
    totalExpected: schema.order.length,
    totalFound: parsedEnv.order.length,
    errors: issues.filter((issue) => issue.severity === 'error').length,
    warnings: issues.filter((issue) => issue.severity === 'warning').length,
    missing: issues.filter((issue) => issue.code === 'MISSING_KEY').length,
    unused: issues.filter((issue) => issue.code === 'UNUSED_KEY').length,
    empty: issues.filter((issue) => issue.code === 'EMPTY_VALUE').length,
    invalid: issues.filter(
      (issue) =>
        issue.code === 'INVALID_TYPE' ||
        issue.code === 'INVALID_ENUM' ||
        issue.code === 'INVALID_PATTERN',
    ).length,
    duplicates: issues.filter((issue) => issue.code === 'DUPLICATE_KEY').length,
    syntaxErrors: issues.filter((issue) => issue.code === 'SYNTAX_ERROR').length,
  };

  const ok = strict ? summary.errors === 0 && summary.warnings === 0 : summary.errors === 0;

  const report: CheckReport = {
    ok,
    strict,
    envFile,
    issues,
    summary,
  };
  if (options.exampleFile !== undefined) report.exampleFile = options.exampleFile;
  if (options.schemaFile !== undefined) report.schemaFile = options.schemaFile;
  return report;
}

export function checkEnvFiles(options: CheckFilesOptions): CheckReport {
  const envContent = readFileSync(options.envPath, 'utf8');
  const exampleContent =
    options.examplePath !== undefined ? readFileSync(options.examplePath, 'utf8') : undefined;
  const schemaContent =
    options.schemaPath !== undefined ? readFileSync(options.schemaPath, 'utf8') : undefined;

  return checkEnv({
    envContent,
    exampleContent,
    schemaContent,
    envFile: options.envPath,
    exampleFile: options.examplePath,
    schemaFile: options.schemaPath,
    registry: options.registry,
    strict: options.strict,
  });
}
