import type { Validator } from './types.js';

export const urlValidator: Validator = {
  name: 'url',
  aliases: ['uri'],
  description: 'Validates a full URL with protocol (e.g. https://example.com or postgres://host/db).',
  validate(value) {
    try {
      const parsed = new URL(value);
      if (!parsed.protocol || parsed.protocol === ':') {
        return { valid: false, message: 'URL must include a valid protocol (e.g. https://)' };
      }
      if (!parsed.hostname && !parsed.pathname) {
        return { valid: false, message: 'URL must include a host or target path' };
      }
      return { valid: true };
    } catch {
      return { valid: false, message: 'Expected a valid URL (e.g. https://example.com)' };
    }
  },
};
