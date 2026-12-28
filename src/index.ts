export { parseEnv, formatEnvValue } from './parser/env-parser.js';
export type {
  DuplicateKey,
  EnvEntry,
  EnvSyntaxError,
  ParsedEnv,
} from './parser/env-parser.js';

export {
  buildSchemaFromExample,
  mergeSchemas,
  parseAnnotations,
  parseJsonSchema,
} from './parser/schema-parser.js';
export type {
  EnvSchema,
  JsonSchemaFile,
  JsonSchemaVariable,
  ParsedAnnotations,
  VariableRule,
} from './parser/schema-parser.js';

export { checkEnv, checkEnvFiles, resolveSchema } from './core/checker.js';
export type {
  CheckFilesOptions,
  CheckIssue,
  CheckOptions,
  CheckReport,
  CheckSummary,
  IssueCode,
  IssueSeverity,
} from './core/checker.js';

export { applyFixes, runInteractiveFix, runInteractiveInit } from './core/fixer.js';
export type {
  FixItem,
  FixResult,
  InteractiveFixOptions,
  PromptIO,
} from './core/fixer.js';

export {
  formatGithubReport,
  formatJsonReport,
  formatPrettyReport,
  formatReport,
} from './reporters/index.js';
export type { FormatReportOptions, OutputFormat } from './reporters/index.js';

export {
  hasUrlCredentials,
  isSensitiveKey,
  looksLikeSecretValue,
  maskUrlCredentials,
  maskValue,
} from './utils/mask.js';
export { createStyler, shouldUseColor } from './utils/ansi.js';
export type { ColorOptions, Styler } from './utils/ansi.js';

export {
  ValidatorRegistry,
  booleanValidator,
  createDefaultRegistry,
  defaultRegistry,
  emailValidator,
  enumValidator,
  integerValidator,
  ipValidator,
  jsonValidator,
  numberValidator,
  portValidator,
  stringValidator,
  urlValidator,
} from './validators/index.js';
export type { ValidationContext, ValidationResult, Validator } from './validators/index.js';

export { CLI_VERSION, parseCliArgs, runCli } from './cli.js';
export type { CliIO, ParsedCliArgs } from './cli.js';
