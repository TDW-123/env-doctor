import type { Validator } from './types.js';

export const numberValidator: Validator = {
  name: 'number',
  aliases: ['float'],
  description: 'Validates a finite number with optional @min and @max bounds.',
  validate(value, { rule }) {
    const trimmed = value.trim();
    if (trimmed === '') {
      return { valid: false, message: 'Expected a valid number' };
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      return { valid: false, message: 'Expected a finite number' };
    }
    if (rule.min !== undefined && num < rule.min) {
      return { valid: false, message: `Number ${num} is below minimum ${rule.min}` };
    }
    if (rule.max !== undefined && num > rule.max) {
      return { valid: false, message: `Number ${num} exceeds maximum ${rule.max}` };
    }
    return { valid: true };
  },
};
