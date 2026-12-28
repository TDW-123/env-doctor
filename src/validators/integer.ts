import type { Validator } from './types.js';

const INTEGER_PATTERN = /^-?\d+$/;

export const integerValidator: Validator = {
  name: 'integer',
  aliases: ['int'],
  description: 'Validates a whole integer with optional @min and @max bounds.',
  validate(value, { rule }) {
    if (!INTEGER_PATTERN.test(value)) {
      return { valid: false, message: 'Expected an integer (whole number)' };
    }
    const num = Number(value);
    if (!Number.isSafeInteger(num)) {
      return { valid: false, message: 'Integer is outside safe integer range' };
    }
    if (rule.min !== undefined && num < rule.min) {
      return { valid: false, message: `Integer ${num} is below minimum ${rule.min}` };
    }
    if (rule.max !== undefined && num > rule.max) {
      return { valid: false, message: `Integer ${num} exceeds maximum ${rule.max}` };
    }
    return { valid: true };
  },
};
