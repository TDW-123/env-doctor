import type { Validator } from './types.js';

const LOCAL_PART_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN_LABEL_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;

export const emailValidator: Validator = {
  name: 'email',
  description: 'Validates a standard email address (user@domain.tld).',
  validate(value) {
    if (value.length > 254 || value.includes(' ')) {
      return { valid: false, message: 'Expected a valid email address (user@domain.tld)' };
    }
    const atIndex = value.indexOf('@');
    if (atIndex <= 0 || atIndex !== value.lastIndexOf('@')) {
      return { valid: false, message: 'Expected a valid email address (user@domain.tld)' };
    }

    const local = value.slice(0, atIndex);
    const domain = value.slice(atIndex + 1);

    if (
      local.length > 64 ||
      local.startsWith('.') ||
      local.endsWith('.') ||
      local.includes('..') ||
      !LOCAL_PART_PATTERN.test(local)
    ) {
      return { valid: false, message: 'Email contains an invalid local part' };
    }

    const labels = domain.split('.');
    if (
      labels.length < 2 ||
      labels.some((label) => !DOMAIN_LABEL_PATTERN.test(label)) ||
      (labels[labels.length - 1] ?? '').length < 2
    ) {
      return { valid: false, message: 'Email contains an invalid domain' };
    }

    return { valid: true };
  },
};
