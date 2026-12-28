import type { Validator } from './types.js';

const ALLOWED_BOOLEANS = new Set(['true', 'false', '1', '0', 'yes', 'no']);

export const booleanValidator: Validator = {
  name: 'boolean',
  aliases: ['bool'],
  description: 'Validates a boolean value (true, false, 1, 0, yes, no).',
  validate(value) {
    if (ALLOWED_BOOLEANS.has(value.toLowerCase())) {
      return { valid: true };
    }
    return { valid: false, message: 'Expected a boolean (true, false, 1, 0, yes, or no)' };
  },
};
