import type { Validator } from './types.js';

export const enumValidator: Validator = {
  name: 'enum',
  description: 'Validates that a value is one of the allowed options (@enum=a,b,c).',
  validate(value, { rule }) {
    const allowed = rule.enumValues;
    if (!allowed || allowed.length === 0) {
      return { valid: false, message: 'Enum validator requires allowed values via @enum=a,b,c' };
    }
    if (allowed.includes(value)) {
      return { valid: true };
    }
    return {
      valid: false,
      message: `Value must be one of: ${allowed.join(', ')}`,
    };
  },
};
