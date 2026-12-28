import type { VariableRule } from '../parser/schema-parser.js';

export interface ValidationContext {
  key: string;
  rule: VariableRule;
  requestedType?: string | undefined;
}

export interface ValidationResult {
  valid: boolean;
  message?: string | undefined;
}

/**
 * Contract implemented by every env-doctor validator plugin.
 * To add a new validator, create a file in `src/validators/<name>.ts`
 * implementing this interface and register it in `src/validators/registry.ts`.
 */
export interface Validator {
  /** Canonical name used in `# @type=<name>` and JSON schemas. */
  readonly name: string;
  /** Optional alternative names (e.g. `bool` for `boolean`). */
  readonly aliases?: readonly string[];
  /** Human-readable description shown in `--list-validators` and docs. */
  readonly description: string;
  /** Validates a non-empty environment variable value. */
  validate(value: string, context: ValidationContext): ValidationResult;
}
