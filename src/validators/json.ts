import type { Validator } from './types.js';

export const jsonValidator: Validator = {
  name: 'json',
  description: 'Validates that a value parses cleanly as JSON.',
  validate(value) {
    try {
      JSON.parse(value);
      return { valid: true };
    } catch {
      return { valid: false, message: 'Expected valid JSON' };
    }
  },
};
