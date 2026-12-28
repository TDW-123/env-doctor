import type { ParsedEnv } from './env-parser.js';

export interface VariableRule {
  key: string;
  required: boolean;
  type?: string | undefined;
  defaultValue?: string | undefined;
  description?: string | undefined;
  secret?: boolean | undefined;
  enumValues?: string[] | undefined;
  pattern?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  minLength?: number | undefined;
  maxLength?: number | undefined;
  exampleValue?: string | undefined;
  line?: number | undefined;
}

export interface EnvSchema {
  variables: Map<string, VariableRule>;
  order: string[];
}

export interface JsonSchemaVariable {
  type?: string;
  required?: boolean;
  default?: string | number | boolean;
  description?: string;
  secret?: boolean;
  enum?: Array<string | number | boolean>;
  pattern?: string;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
}

export interface JsonSchemaFile {
  variables?: Record<string, JsonSchemaVariable>;
  [key: string]: unknown;
}

export interface ParsedAnnotations {
  type?: string | undefined;
  required?: boolean | undefined;
  defaultValue?: string | undefined;
  description?: string | undefined;
  secret?: boolean | undefined;
  enumValues?: string[] | undefined;
  pattern?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  minLength?: number | undefined;
  maxLength?: number | undefined;
}

function splitEnumList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseSingleNumber(raw: string): number | undefined {
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

function applyAnnotationLine(line: string, target: ParsedAnnotations): void {
  const tokens: string[] = [];
  const directiveRegex = /@[a-zA-Z][a-zA-Z0-9-]*/g;
  const matches = [...line.matchAll(directiveRegex)];

  if (matches.length === 0) {
    if (line.trim().length > 0 && !target.description) {
      target.description = line.trim();
    }
    return;
  }

  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    if (!current || current.index === undefined) {
      continue;
    }
    const next = matches[i + 1];
    const endIndex = next?.index ?? line.length;
    tokens.push(line.slice(current.index, endIndex).trim());
  }

  for (const token of tokens) {
    const match = /^@([a-zA-Z][a-zA-Z0-9-]*)(?:[=\s]+(.*))?$/.exec(token);
    if (!match) {
      continue;
    }
    const rawName = (match[1] ?? '').toLowerCase();
    const rawArg = (match[2] ?? '').trim();

    switch (rawName) {
      case 'type': {
        const enumMatch = /^enum\((.+)\)$/i.exec(rawArg);
        if (enumMatch) {
          target.type = 'enum';
          target.enumValues = splitEnumList(enumMatch[1] ?? '');
        } else if (rawArg.length > 0) {
          target.type = rawArg.toLowerCase();
        }
        break;
      }
      case 'enum': {
        if (rawArg.length > 0) {
          target.enumValues = splitEnumList(rawArg);
          if (!target.type) {
            target.type = 'enum';
          }
        }
        break;
      }
      case 'required': {
        target.required = true;
        break;
      }
      case 'optional': {
        target.required = false;
        break;
      }
      case 'secret':
      case 'sensitive': {
        target.secret = true;
        break;
      }
      case 'default': {
        target.defaultValue = rawArg;
        break;
      }
      case 'pattern': {
        if (rawArg.length > 0) {
          target.pattern = rawArg;
        }
        break;
      }
      case 'min': {
        const parsed = parseSingleNumber(rawArg);
        if (parsed !== undefined) {
          target.min = parsed;
        }
        break;
      }
      case 'max': {
        const parsed = parseSingleNumber(rawArg);
        if (parsed !== undefined) {
          target.max = parsed;
        }
        break;
      }
      case 'minlength': {
        const parsed = parseSingleNumber(rawArg);
        if (parsed !== undefined) {
          target.minLength = parsed;
        }
        break;
      }
      case 'maxlength': {
        const parsed = parseSingleNumber(rawArg);
        if (parsed !== undefined) {
          target.maxLength = parsed;
        }
        break;
      }
      case 'description':
      case 'desc': {
        if (rawArg.length > 0) {
          target.description = rawArg;
        }
        break;
      }
      default:
        break;
    }
  }
}

export function parseAnnotations(comments: string[], inlineComment?: string): ParsedAnnotations {
  const result: ParsedAnnotations = {};
  for (const comment of comments) {
    applyAnnotationLine(comment, result);
  }
  if (inlineComment !== undefined && inlineComment.trim().length > 0) {
    applyAnnotationLine(inlineComment, result);
  }
  return result;
}

export function buildSchemaFromExample(parsedExample: ParsedEnv): EnvSchema {
  const variables = new Map<string, VariableRule>();
  const order: string[] = [];

  for (const key of parsedExample.order) {
    const entry = parsedExample.entries.get(key);
    if (!entry) {
      continue;
    }
    const annotations = parseAnnotations(entry.comments, entry.inlineComment);
    const rule: VariableRule = {
      key,
      required: annotations.required ?? true,
      exampleValue: entry.value,
      line: entry.line,
    };
    if (annotations.type !== undefined) rule.type = annotations.type;
    if (annotations.defaultValue !== undefined) rule.defaultValue = annotations.defaultValue;
    if (annotations.description !== undefined) rule.description = annotations.description;
    if (annotations.secret !== undefined) rule.secret = annotations.secret;
    if (annotations.enumValues !== undefined) rule.enumValues = annotations.enumValues;
    if (annotations.pattern !== undefined) rule.pattern = annotations.pattern;
    if (annotations.min !== undefined) rule.min = annotations.min;
    if (annotations.max !== undefined) rule.max = annotations.max;
    if (annotations.minLength !== undefined) rule.minLength = annotations.minLength;
    if (annotations.maxLength !== undefined) rule.maxLength = annotations.maxLength;

    variables.set(key, rule);
    order.push(key);
  }

  return { variables, order };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseJsonSchema(content: string): EnvSchema {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON schema: ${message}`);
  }

  if (!isPlainObject(raw)) {
    throw new Error('Invalid JSON schema: root must be a JSON object');
  }

  const candidate = raw['variables'];
  const entriesObject: Record<string, unknown> = isPlainObject(candidate) ? candidate : raw;

  const variables = new Map<string, VariableRule>();
  const order: string[] = [];

  for (const [key, def] of Object.entries(entriesObject)) {
    if (key === '$schema') {
      continue;
    }
    if (!isPlainObject(def)) {
      throw new Error(`Invalid JSON schema: definition for "${key}" must be an object`);
    }

    const rule: VariableRule = {
      key,
      required: typeof def['required'] === 'boolean' ? def['required'] : true,
    };

    if (typeof def['type'] === 'string' && def['type'].trim().length > 0) {
      rule.type = def['type'].trim().toLowerCase();
    }
    if (def['default'] !== undefined) {
      rule.defaultValue = String(def['default']);
    }
    if (typeof def['description'] === 'string') {
      rule.description = def['description'];
    }
    if (typeof def['secret'] === 'boolean') {
      rule.secret = def['secret'];
    }
    if (Array.isArray(def['enum'])) {
      rule.enumValues = def['enum'].map((item) => String(item));
      if (!rule.type) {
        rule.type = 'enum';
      }
    }
    if (typeof def['pattern'] === 'string') {
      rule.pattern = def['pattern'];
    }
    if (typeof def['min'] === 'number' && Number.isFinite(def['min'])) {
      rule.min = def['min'];
    }
    if (typeof def['max'] === 'number' && Number.isFinite(def['max'])) {
      rule.max = def['max'];
    }
    if (typeof def['minLength'] === 'number' && Number.isFinite(def['minLength'])) {
      rule.minLength = def['minLength'];
    }
    if (typeof def['maxLength'] === 'number' && Number.isFinite(def['maxLength'])) {
      rule.maxLength = def['maxLength'];
    }

    variables.set(key, rule);
    order.push(key);
  }

  return { variables, order };
}

export function mergeSchemas(base: EnvSchema, override: EnvSchema): EnvSchema {
  const variables = new Map<string, VariableRule>();
  const order: string[] = [];

  for (const key of base.order) {
    const rule = base.variables.get(key);
    if (rule) {
      variables.set(key, { ...rule });
      order.push(key);
    }
  }

  for (const key of override.order) {
    const next = override.variables.get(key);
    if (!next) {
      continue;
    }
    const existing = variables.get(key);
    if (!existing) {
      variables.set(key, { ...next });
      order.push(key);
    } else {
      variables.set(key, {
        ...existing,
        ...next,
        key,
      });
    }
  }

  return { variables, order };
}
