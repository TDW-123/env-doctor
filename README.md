# env-doctor

[![CI](https://github.com/TDW-123/env-doctor/actions/workflows/ci.yml/badge.svg)](https://github.com/TDW-123/env-doctor/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/env-doctor.svg)](https://www.npmjs.com/package/env-doctor)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6.svg)](https://www.typescriptlang.org/)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)

**Fast, zero-dependency CLI and TypeScript library to validate, diff, fix, and safeguard `.env` files.**

Catch missing keys, empty values, invalid ports/URLs, and stale variables before they crash production or stall onboarding — without ever leaking secrets in logs or CI output.

```text
$ npx env-doctor

env-doctor — checking .env against .env.example

Errors (3)
  ✖ DATABASE_URL:2 [@type=url]      Missing required variable "DATABASE_URL"
  ✖ PORT:4 [@type=port]            Port 99999 is out of range (expected 1-65535) (value: 99999)
  ✖ STRIPE_SECRET_KEY:7            Required variable "STRIPE_SECRET_KEY" is empty (value: (empty))

Warnings (2)
  ⚠ LEGACY_TOKEN:10                Variable "LEGACY_TOKEN" is defined in .env but not documented in schema/example (value: sk_l****)
  ⚠ DEBUG_MODE:12                  Duplicate key "DEBUG_MODE" (already defined on line 3)

FAIL  3 error(s) · 2 warning(s) · 6/7 keys found
Tip: run `env-doctor --fix` to interactively fill missing or empty variables.
```

---

## Features

- **Zero runtime dependencies** — instant `npx env-doctor`, tiny footprint, minimal supply-chain risk.
- **Diff `.env` vs `.env.example`** — spots missing keys, unused keys, empty values, duplicates, and syntax errors with line numbers.
- **Comment annotations & JSON schemas** — validate types directly from `# @type=url`, `# @type=port`, `# @required`, `# @optional`, `# @enum=dev,prod`, `# @secret`, and more.
- **Safe interactive `--fix` and `--init`** — fill missing or empty required values interactively with live validation without ever overwriting existing secrets.
- **CI-ready (`--ci`)** — exits with code `1` on failures and outputs clean JSON or native GitHub Actions annotations (`::error` / `::warning`).
- **Automatic secret masking** — sensitive keys (`SECRET`, `KEY`, `TOKEN`, `PASSWORD`, etc.), known token prefixes, URL credentials, and `# @secret` tags are masked across all reporters.
- **Plugin-friendly validator architecture** — every validator lives in its own file under `src/validators/`, making it effortless to contribute new types.

---

## Quick Start

Run directly with `npx` (requires Node.js >= 18):

```bash
npx env-doctor
```

Or install as a dev dependency:

```bash
npm install -D env-doctor
```

Common workflows:

```bash
# Validate .env against .env.example
npx env-doctor

# Validate specific files and fail on warnings too
npx env-doctor --env .env.production --example .env.example --strict

# Interactively create .env from .env.example (never overwrites existing secrets)
npx env-doctor --init

# Interactively fill only missing or empty required variables
npx env-doctor --fix

# Run in CI with JSON output
npx env-doctor --ci --format json

# Run in GitHub Actions with inline PR annotations
npx env-doctor --ci --format github

# Combine .env.example with a JSON schema
npx env-doctor --schema env.schema.json

# List all registered validators
npx env-doctor --list-validators
```

---

## Comment Annotations

Annotate variables right inside your `.env.example`:

```dotenv
# Public application URL
# @type=url @required
APP_URL=https://example.com

# HTTP server port
# @type=port @default=3000
PORT=3000

# Runtime environment
# @type=enum(development,staging,production) @default=development
NODE_ENV=development

# Enable verbose logging
# @type=boolean @optional @default=false
DEBUG=false

# Admin notification recipient
# @type=email @optional
ADMIN_EMAIL=ops@example.com

# API secret token
# @secret @minLength=16
API_SECRET=
```

### Supported Directives

| Directive | Example | Description |
| --- | --- | --- |
| `@type=<name>` | `@type=url` | Runs the matching validator plugin. |
| `@type=enum(...)` | `@type=enum(dev,prod)` | Shorthand for `@type=enum @enum=dev,prod`. |
| `@enum=a,b,c` | `@enum=low,medium,high` | Restricts value to an explicit allow-list. |
| `@required` | `@required` | Marks variable as required (default). |
| `@optional` | `@optional` | Downgrades missing/empty status to a warning. |
| `@default=<val>` | `@default=3000` | Pre-fills default value during `--init` / `--fix`. |
| `@secret` / `@sensitive` | `@secret` | Forces value masking in all output formats. |
| `@pattern=<regex>` | `@pattern=^v\d+$` | Validates value against a regular expression. |
| `@min=<num>` / `@max=<num>` | `@min=1 @max=100` | Numeric bounds for `number` and `integer`. |
| `@minLength=<n>` / `@maxLength=<n>` | `@minLength=8` | Length bounds for `string`. |
| `@description <text>` | `@description App base URL` | Shown during interactive `--init` / `--fix`. |

### Built-in Validators

| Name | Aliases | Description |
| --- | --- | --- |
| `url` | `uri` | Full URL with protocol (`https://...`, `postgres://...`). |
| `port` | — | Integer port between `1` and `65535`. |
| `boolean` | `bool` | `true`, `false`, `1`, `0`, `yes`, or `no` (case-insensitive). |
| `number` | `float` | Finite number with optional `@min` / `@max`. |
| `integer` | `int` | Whole safe integer with optional `@min` / `@max`. |
| `email` | — | Standard email address (`user@domain.tld`). |
| `enum` | — | Value listed in `@enum=a,b,c`. |
| `json` | — | Valid JSON payload. |
| `string` | `str` | String with optional `@minLength`, `@maxLength`, `@pattern`. |
| `ip` | `ipv4`, `ipv6` | IP address (restrict version via `@type=ipv4` or `@type=ipv6`). |

### Optional JSON Schema

You can also validate with `--schema env.schema.json` (either standalone or merged over `.env.example`):

```json
{
  "variables": {
    "APP_URL": { "type": "url", "required": true },
    "PORT": { "type": "port", "default": 3000 },
    "NODE_ENV": { "enum": ["development", "staging", "production"] },
    "API_SECRET": { "type": "string", "minLength": 16, "secret": true }
  }
}
```

---

## CLI Options

| Flag | Default | Description |
| --- | --- | --- |
| `-e, --env <path>` | `.env` | Path to the `.env` file to check. |
| `-x, --example <path>` | `.env.example` | Path to the template `.env.example` file. |
| `-s, --schema <path>` | — | Optional JSON schema file. |
| `--fix` | `false` | Interactively fill missing or empty required variables. |
| `--init` | `false` | Interactively create `.env` from `.env.example`. |
| `--ci` | `false` | Non-interactive mode; defaults to `github` format in GitHub Actions, else `json`. |
| `-f, --format <fmt>` | `pretty` | Output format: `pretty`, `json`, or `github`. |
| `--strict` | `false` | Treat warnings as failures (exit code `1`). |
| `--no-color` | `false` | Disable ANSI colors (also respects `NO_COLOR`). |
| `--list-validators` | — | Print all registered validators and aliases. |
| `-h, --help` | — | Show help text. |
| `-v, --version` | — | Show version number. |

---

## GitHub Actions

```yaml
name: Validate env config

on:
  pull_request:
  push:
    branches: [main]

jobs:
  env-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npx env-doctor --env .env.ci --example .env.example --ci --format github
```

---

## Programmatic API

`env-doctor` ships both ESM and CJS builds with full TypeScript declarations.

```ts
import {
  checkEnv,
  createDefaultRegistry,
  formatReport,
  type Validator,
} from 'env-doctor';

const uuidValidator: Validator = {
  name: 'uuid',
  description: 'Validates a UUID v4 string.',
  validate(value) {
    const ok = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
    return ok ? { valid: true } : { valid: false, message: 'Expected a valid UUID v4' };
  },
};

const registry = createDefaultRegistry();
registry.register(uuidValidator);

const report = checkEnv({
  envContent: 'APP_ID=not-a-uuid\nPORT=3000\n',
  exampleContent: '# @type=uuid\nAPP_ID=\n# @type=port\nPORT=3000\n',
  registry,
});

console.log(formatReport(report, 'pretty'));
if (!report.ok) process.exit(1);
```

---

## Contributing

Contributions are warmly welcomed! Adding a new validator takes about 5 minutes:

1. Read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup and the step-by-step validator guide.
2. Pick a bite-sized task from [ROADMAP.md](ROADMAP.md) (`good first issue` ideas).
3. Please follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © env-doctor contributors
