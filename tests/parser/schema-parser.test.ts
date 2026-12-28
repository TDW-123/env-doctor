import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/parser/env-parser.js';
import {
  buildSchemaFromExample,
  mergeSchemas,
  parseAnnotations,
  parseJsonSchema,
} from '../../src/parser/schema-parser.js';

describe('schema-parser', () => {
  it('parses all supported comment directives', () => {
    const annotations = parseAnnotations(
      [
        'Application port',
        '@type=integer @min=1 @max=65535 @default=3000 @optional',
        '@secret @pattern=^\\d+$ @minLength=1 @maxLength=5',
      ],
      '@desc HTTP port',
    );

    expect(annotations).toEqual({
      description: 'HTTP port',
      type: 'integer',
      min: 1,
      max: 65535,
      defaultValue: '3000',
      required: false,
      secret: true,
      pattern: '^\\d+$',
      minLength: 1,
      maxLength: 5,
    });
  });

  it('supports enum shorthand and @required directive', () => {
    const a = parseAnnotations(['@type=enum(dev, staging, prod) @required']);
    expect(a.type).toBe('enum');
    expect(a.enumValues).toEqual(['dev', 'staging', 'prod']);
    expect(a.required).toBe(true);

    const b = parseAnnotations(['@enum=red,green,blue']);
    expect(b.type).toBe('enum');
    expect(b.enumValues).toEqual(['red', 'green', 'blue']);
  });

  it('builds schema from parsed .env.example defaulting to required', () => {
    const parsed = parseEnv(
      [
        '# @type=url',
        'APP_URL=https://example.com',
        '# @type=bool @optional @default=false',
        'DEBUG=false',
      ].join('\n'),
    );

    const schema = buildSchemaFromExample(parsed);
    expect(schema.order).toEqual(['APP_URL', 'DEBUG']);
    expect(schema.variables.get('APP_URL')?.required).toBe(true);
    expect(schema.variables.get('APP_URL')?.type).toBe('url');
    expect(schema.variables.get('DEBUG')?.required).toBe(false);
    expect(schema.variables.get('DEBUG')?.defaultValue).toBe('false');
  });

  it('parses both wrapped and flat JSON schemas', () => {
    const wrapped = parseJsonSchema(
      JSON.stringify({
        variables: {
          PORT: { type: 'port', default: 3000, required: true, min: 1, max: 65535 },
          ENV: { enum: ['dev', 'prod'], description: 'Target env' },
          TOKEN: {
            type: 'string',
            secret: true,
            minLength: 8,
            maxLength: 64,
            pattern: '^[a-z0-9]+$',
          },
        },
      }),
    );

    expect(wrapped.order).toEqual(['PORT', 'ENV', 'TOKEN']);
    expect(wrapped.variables.get('PORT')?.defaultValue).toBe('3000');
    expect(wrapped.variables.get('ENV')?.type).toBe('enum');
    expect(wrapped.variables.get('ENV')?.enumValues).toEqual(['dev', 'prod']);
    expect(wrapped.variables.get('TOKEN')?.secret).toBe(true);

    const flat = parseJsonSchema(
      JSON.stringify({
        $schema: 'https://example.com/schema',
        HOST: { type: 'string', required: false },
      }),
    );
    expect(flat.order).toEqual(['HOST']);
    expect(flat.variables.get('HOST')?.required).toBe(false);
  });

  it('rejects invalid JSON schemas', () => {
    expect(() => parseJsonSchema('{not-json')).toThrow(/Invalid JSON schema/);
    expect(() => parseJsonSchema('[]')).toThrow(/root must be a JSON object/);
    expect(() => parseJsonSchema('{"FOO": "bar"}')).toThrow(/must be an object/);
  });

  it('merges schemas cleanly with overrides taking precedence', () => {
    const base = buildSchemaFromExample(
      parseEnv('# @type=string\nPORT=3000\n# @type=string\nFOO=bar\n'),
    );
    const override = parseJsonSchema(
      JSON.stringify({
        PORT: { type: 'port', required: true },
        NEW_KEY: { type: 'boolean', required: false },
      }),
    );

    const merged = mergeSchemas(base, override);
    expect(merged.order).toEqual(['PORT', 'FOO', 'NEW_KEY']);
    expect(merged.variables.get('PORT')?.type).toBe('port');
    expect(merged.variables.get('FOO')?.type).toBe('string');
    expect(merged.variables.get('NEW_KEY')?.required).toBe(false);
  });
});
