import { isIP, isIPv4, isIPv6 } from 'node:net';
import type { Validator } from './types.js';

export const ipValidator: Validator = {
  name: 'ip',
  aliases: ['ipv4', 'ipv6'],
  description: 'Validates an IP address (use @type=ipv4 or @type=ipv6 to restrict version).',
  validate(value, { requestedType }) {
    const mode = requestedType?.toLowerCase();
    if (mode === 'ipv4') {
      return isIPv4(value)
        ? { valid: true }
        : { valid: false, message: 'Expected a valid IPv4 address (e.g. 127.0.0.1)' };
    }
    if (mode === 'ipv6') {
      return isIPv6(value)
        ? { valid: true }
        : { valid: false, message: 'Expected a valid IPv6 address (e.g. ::1)' };
    }
    return isIP(value) !== 0
      ? { valid: true }
      : { valid: false, message: 'Expected a valid IPv4 or IPv6 address' };
  },
};
