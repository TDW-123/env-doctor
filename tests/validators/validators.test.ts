import { describe, expect, it } from 'vitest';
import type { VariableRule } from '../../src/parser/schema-parser.js';
import {
  ValidatorRegistry,
  createDefaultRegistry,
  defaultRegistry,
} from '../../src/validators/index.js';

function makeRule(overrides: Partial<VariableRule> = {}): VariableRule {
  return { key: 'TEST', required: true, ...overrides };
}

describe('validators and registry', () => {
  it('registers all built-in validators and rejects duplicates', () => {
    const names = defaultRegistry.list().map((v) => v.name);
    expect(names).toEqual([
      'url',
      'port',
      'boolean',
      'number',
      'integer',
      'email',
      'enum',
      'json',
      'string',
      'ip',
    ]);
    expect(defaultRegistry.has('bool')).toBe(true);
    expect(defaultRegistry.has('uri')).toBe(true);
    expect(defaultRegistry.has('ipv4')).toBe(true);
    expect(defaultRegistry.has('nonexistent')).toBe(false);

    const registry = createDefaultRegistry();
    expect(() =>
      registry.register({
        name: 'url',
        description: 'dup',
        validate: () => ({ valid: true }),
      }),
    ).toThrow(/already registered/);
    expect(() =>
      registry.register({
        name: 'custom-uri',
        aliases: ['uri'],
        description: 'dup alias',
        validate: () => ({ valid: true }),
      }),
    ).toThrow(/already registered/);

    const custom = new ValidatorRegistry();
    custom.register({
      name: 'slug',
      aliases: ['kebab'],
      description: 'slug validator',
      validate: (value) => ({ valid: /^[a-z0-9-]+$/.test(value) }),
    });
    expect(custom.get('KEBAB')?.validate('my-app', { key: 'SLUG', rule: makeRule() }).valid).toBe(
      true,
    );
  });

  it('validates url', () => {
    const v = defaultRegistry.get('url')!;
    expect(v.validate('https://example.com', { key: 'U', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('postgres://user:pass@localhost:5432/db', { key: 'U', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('not-a-url', { key: 'U', rule: makeRule() }).valid).toBe(false);
    expect(v.validate('http://', { key: 'U', rule: makeRule() }).valid).toBe(false);
  });

  it('validates port', () => {
    const v = defaultRegistry.get('port')!;
    expect(v.validate('80', { key: 'P', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('65535', { key: 'P', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('0', { key: 'P', rule: makeRule() }).valid).toBe(false);
    expect(v.validate('65536', { key: 'P', rule: makeRule() }).valid).toBe(false);
    expect(v.validate('3000abc', { key: 'P', rule: makeRule() }).valid).toBe(false);
  });

  it('validates boolean', () => {
    const v = defaultRegistry.get('bool')!;
    for (const value of ['true', 'FALSE', '1', '0', 'yes', 'No']) {
      expect(v.validate(value, { key: 'B', rule: makeRule() }).valid).toBe(true);
    }
    expect(v.validate('maybe', { key: 'B', rule: makeRule() }).valid).toBe(false);
  });

  it('validates number and integer with min/max bounds', () => {
    const num = defaultRegistry.get('number')!;
    expect(num.validate('3.14', { key: 'N', rule: makeRule({ min: 1, max: 5 }) }).valid).toBe(true);
    expect(num.validate('0.5', { key: 'N', rule: makeRule({ min: 1 }) }).valid).toBe(false);
    expect(num.validate('10', { key: 'N', rule: makeRule({ max: 5 }) }).valid).toBe(false);
    expect(num.validate('NaN', { key: 'N', rule: makeRule() }).valid).toBe(false);
    expect(num.validate('   ', { key: 'N', rule: makeRule() }).valid).toBe(false);

    const int = defaultRegistry.get('int')!;
    expect(int.validate('-42', { key: 'I', rule: makeRule({ min: -50, max: 0 }) }).valid).toBe(true);
    expect(int.validate('3.14', { key: 'I', rule: makeRule() }).valid).toBe(false);
    expect(int.validate('5', { key: 'I', rule: makeRule({ min: 10 }) }).valid).toBe(false);
    expect(int.validate('20', { key: 'I', rule: makeRule({ max: 10 }) }).valid).toBe(false);
    expect(int.validate('999999999999999999999', { key: 'I', rule: makeRule() }).valid).toBe(false);
  });

  it('validates email', () => {
    const v = defaultRegistry.get('email')!;
    expect(v.validate('dev@example.com', { key: 'E', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('user+tag@sub.example.co', { key: 'E', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('bad email@example.com', { key: 'E', rule: makeRule() }).valid).toBe(false);
    expect(v.validate('missing-at.com', { key: 'E', rule: makeRule() }).valid).toBe(false);
    expect(v.validate('.leading@example.com', { key: 'E', rule: makeRule() }).valid).toBe(false);
    expect(v.validate('user@domain.c', { key: 'E', rule: makeRule() }).valid).toBe(false);
  });

  it('validates enum', () => {
    const v = defaultRegistry.get('enum')!;
    expect(v.validate('prod', { key: 'E', rule: makeRule({ enumValues: ['dev', 'prod'] }) }).valid).toBe(true);
    expect(v.validate('qa', { key: 'E', rule: makeRule({ enumValues: ['dev', 'prod'] }) }).valid).toBe(false);
    expect(v.validate('dev', { key: 'E', rule: makeRule() }).valid).toBe(false);
  });

  it('validates json', () => {
    const v = defaultRegistry.get('json')!;
    expect(v.validate('{"ok":true}', { key: 'J', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('[1,2,3]', { key: 'J', rule: makeRule() }).valid).toBe(true);
    expect(v.validate('{broken', { key: 'J', rule: makeRule() }).valid).toBe(false);
  });

  it('validates string constraints', () => {
    const v = defaultRegistry.get('string')!;
    expect(
      v.validate('abc123', {
        key: 'S',
        rule: makeRule({ minLength: 3, maxLength: 10, pattern: '^[a-z0-9]+$' }),
      }).valid,
    ).toBe(true);
    expect(v.validate('ab', { key: 'S', rule: makeRule({ minLength: 3 }) }).valid).toBe(false);
    expect(v.validate('abcdef', { key: 'S', rule: makeRule({ maxLength: 3 }) }).valid).toBe(false);
    expect(v.validate('ABC', { key: 'S', rule: makeRule({ pattern: '^[a-z]+$' }) }).valid).toBe(false);
    expect(v.validate('abc', { key: 'S', rule: makeRule({ pattern: '[invalid' }) }).valid).toBe(false);
  });

  it('validates ip, ipv4, and ipv6', () => {
    const v = defaultRegistry.get('ip')!;
    expect(v.validate('127.0.0.1', { key: 'IP', rule: makeRule(), requestedType: 'ip' }).valid).toBe(true);
    expect(v.validate('::1', { key: 'IP', rule: makeRule(), requestedType: 'ip' }).valid).toBe(true);
    expect(v.validate('999.0.0.1', { key: 'IP', rule: makeRule(), requestedType: 'ip' }).valid).toBe(false);

    expect(v.validate('127.0.0.1', { key: 'IP', rule: makeRule(), requestedType: 'ipv4' }).valid).toBe(true);
    expect(v.validate('::1', { key: 'IP', rule: makeRule(), requestedType: 'ipv4' }).valid).toBe(false);

    expect(v.validate('::1', { key: 'IP', rule: makeRule(), requestedType: 'ipv6' }).valid).toBe(true);
    expect(v.validate('127.0.0.1', { key: 'IP', rule: makeRule(), requestedType: 'ipv6' }).valid).toBe(false);
  });
});
