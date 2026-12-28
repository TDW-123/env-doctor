import { describe, expect, it } from 'vitest';
import {
  hasUrlCredentials,
  isSensitiveKey,
  looksLikeSecretValue,
  maskUrlCredentials,
  maskValue,
} from '../../src/utils/mask.js';

describe('mask utilities', () => {
  it('detects sensitive key names', () => {
    expect(isSensitiveKey('API_KEY')).toBe(true);
    expect(isSensitiveKey('JWT_SECRET')).toBe(true);
    expect(isSensitiveKey('DATABASE_URL')).toBe(true);
    expect(isSensitiveKey('SMTP_PASSWORD')).toBe(true);
    expect(isSensitiveKey('AUTH_TOKEN')).toBe(true);
    expect(isSensitiveKey('PORT')).toBe(false);
    expect(isSensitiveKey('APP_NAME')).toBe(false);
  });

  it('detects secret value prefixes and JWT structure', () => {
    expect(looksLikeSecretValue('sk_live_1234567890')).toBe(true);
    expect(looksLikeSecretValue('ghp_abcdefghijkl')).toBe(true);
    expect(looksLikeSecretValue('xoxb-123-456')).toBe(true);
    expect(looksLikeSecretValue('AIzaSyFakeKey123')).toBe(true);
    expect(looksLikeSecretValue('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature')).toBe(true);
    expect(looksLikeSecretValue('eyJnotajwt')).toBe(false);
    expect(looksLikeSecretValue('hello-world')).toBe(false);
  });

  it('masks URL credentials while keeping host and path readable', () => {
    expect(hasUrlCredentials('postgres://admin:supersecret@db.local:5432/app')).toBe(true);
    expect(maskUrlCredentials('postgres://admin:supersecret@db.local:5432/app')).toBe(
      'postgres://admin:****@db.local:5432/app',
    );
    expect(maskUrlCredentials('redis://onlytoken@cache.local:6379')).toBe(
      'redis://****@cache.local:6379',
    );
    expect(maskUrlCredentials('https://example.com/path')).toBe('https://example.com/path');
  });

  it('masks sensitive keys, short secrets, forced secrets, and empty values', () => {
    expect(maskValue('API_KEY', '')).toBe('(empty)');
    expect(maskValue('API_KEY', 'short')).toBe('********');
    expect(maskValue('API_KEY', 'dummy_secret_value_1234')).toBe('dumm****');
    expect(maskValue('APP_MODE', 'mysecretvalue', true)).toBe('myse****');
    expect(maskValue('DATABASE_URL', 'postgres://user:pass123@localhost/db')).toBe(
      'postgres://user:****@localhost/db',
    );
    expect(maskValue('DATABASE_URL', 'postgres://user:pass123@localhost/db', true)).toBe(
      'post****',
    );
    expect(maskValue('PUBLIC_URL', 'https://user:pw@example.com')).toBe(
      'https://user:****@example.com',
    );
    expect(maskValue('CUSTOM_VAR', 'sk_test_9876543210')).toBe('sk_t****');
    expect(maskValue('APP_NAME', 'my-app')).toBe('my-app');
  });
});
