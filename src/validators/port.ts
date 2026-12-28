import type { Validator } from './types.js';

const DIGITS_ONLY = /^\d+$/;

export const portValidator: Validator = {
  name: 'port',
  description: 'Validates a TCP/UDP network port number between 1 and 65535.',
  validate(value) {
    if (!DIGITS_ONLY.test(value)) {
      return { valid: false, message: 'Expected a numeric port between 1 and 65535' };
    }
    const port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return { valid: false, message: `Port ${port} is out of range (expected 1-65535)` };
    }
    return { valid: true };
  },
};
