import type { Validator } from './types.js';

export const stringValidator: Validator = {
  name: 'string',
  aliases: ['str'],
  description: 'Validates a string with optional @minLength, @maxLength, and @pattern rules.',
  validate(value, { rule }) {
    if (rule.minLength !== undefined && value.length < rule.minLength) {
      return {
        valid: false,
        message: `Length ${value.length} is shorter than minimum ${rule.minLength}`,
      };
    }
    if (rule.maxLength !== undefined && value.length > rule.maxLength) {
      return {
        valid: false,
        message: `Length ${value.length} exceeds maximum ${rule.maxLength}`,
      };
    }
    if (rule.pattern !== undefined) {
      try {
        const regex = new RegExp(rule.pattern);
        if (!regex.test(value)) {
          return { valid: false, message: `Value does not match pattern /${rule.pattern}/` };
        }
      } catch {
        return { valid: false, message: `Invalid regex pattern "${rule.pattern}" in schema` };
      }
    }
    return { valid: true };
  },
};
