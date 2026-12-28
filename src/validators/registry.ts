import { booleanValidator } from './boolean.js';
import { emailValidator } from './email.js';
import { enumValidator } from './enum.js';
import { integerValidator } from './integer.js';
import { ipValidator } from './ip.js';
import { jsonValidator } from './json.js';
import { numberValidator } from './number.js';
import { portValidator } from './port.js';
import { stringValidator } from './string.js';
import type { Validator } from './types.js';
import { urlValidator } from './url.js';

/**
 * Registry holding built-in and user-supplied validators.
 * Names and aliases are matched case-insensitively.
 */
export class ValidatorRegistry {
  private readonly byAlias = new Map<string, Validator>();
  private readonly canonical: Validator[] = [];

  register(validator: Validator): void {
    const canonicalName = validator.name.toLowerCase();
    if (this.byAlias.has(canonicalName)) {
      throw new Error(`Validator "${validator.name}" is already registered`);
    }

    const aliases = validator.aliases ?? [];
    for (const alias of aliases) {
      const normalized = alias.toLowerCase();
      if (this.byAlias.has(normalized)) {
        throw new Error(`Validator alias "${alias}" is already registered`);
      }
    }

    this.byAlias.set(canonicalName, validator);
    for (const alias of aliases) {
      this.byAlias.set(alias.toLowerCase(), validator);
    }
    this.canonical.push(validator);
  }

  get(name: string): Validator | undefined {
    return this.byAlias.get(name.toLowerCase());
  }

  has(name: string): boolean {
    return this.byAlias.has(name.toLowerCase());
  }

  list(): readonly Validator[] {
    return [...this.canonical];
  }
}

export function createDefaultRegistry(): ValidatorRegistry {
  const registry = new ValidatorRegistry();
  registry.register(urlValidator);
  registry.register(portValidator);
  registry.register(booleanValidator);
  registry.register(numberValidator);
  registry.register(integerValidator);
  registry.register(emailValidator);
  registry.register(enumValidator);
  registry.register(jsonValidator);
  registry.register(stringValidator);
  registry.register(ipValidator);
  return registry;
}

export const defaultRegistry = createDefaultRegistry();
