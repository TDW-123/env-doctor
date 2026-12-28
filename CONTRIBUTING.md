# Contributing to env-doctor

Thanks for your interest in contributing to **env-doctor**! This repository is designed to make small, focused pull requests easy and fast to land — especially new type validators.

## Local Setup

Requirements:
- Node.js `>= 18`
- npm `>= 9`

```bash
git clone https://github.com/TDW-123/env-doctor.git
cd env-doctor
npm install
```

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run build` | Build ESM, CJS, CLI (`dist/bin.mjs`), and `.d.ts` bundles via `tsup` |
| `npm run dev` | Rebuild on file changes |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck` | Run strict TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Run Vitest unit and integration tests |
| `npm run test:coverage` | Run tests and enforce >= 85% coverage across all metrics |

## Architecture Overview

```text
src/
├── bin.ts                # CLI entry point (shebang added by tsup)
├── cli.ts                # Flag parsing & orchestration
├── index.ts              # Public library exports
├── parser/
│   ├── env-parser.ts     # .env tokenizer with line numbers & comments
│   └── schema-parser.ts  # Comment directive & JSON schema parser
├── validators/
│   ├── types.ts          # Validator plugin contract
│   ├── registry.ts       # ValidatorRegistry & default registration
│   └── <name>.ts         # One file per validator plugin
├── core/
│   ├── checker.ts        # Diff & validation engine
│   └── fixer.ts          # Safe interactive --fix / --init engine
├── reporters/
│   ├── pretty.ts         # Human-readable terminal output
│   ├── json.ts           # Machine-readable JSON output
│   └── github.ts         # GitHub Actions annotations
└── utils/
    ├── ansi.ts           # Zero-dependency ANSI color helper
    └── mask.ts           # Central secret masking layer
```

## How to Add a New Validator (5 Minutes)

1. **Create `src/validators/<name>.ts`** following the `Validator` interface:

   ```ts
   import type { Validator } from './types.js';

   const UUID_PATTERN =
     /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

   export const uuidValidator: Validator = {
     name: 'uuid',
     description: 'Validates a UUID string (v1-v5).',
     validate(value) {
       if (UUID_PATTERN.test(value)) {
         return { valid: true };
       }
       return { valid: false, message: 'Expected a valid UUID' };
     },
   };
   ```

2. **Register it in `src/validators/registry.ts`** inside `createDefaultRegistry()`.
3. **Export it from `src/validators/index.ts`** and `src/index.ts`.
4. **Add unit tests in `tests/validators/validators.test.ts`** covering valid values, invalid values, and edge cases.
5. **Document it** in the Built-in Validators table in `README.md`.
6. **Verify locally**:

   ```bash
   npm run lint
   npm run typecheck
   npm run test:coverage
   npm run build
   ```

## Security & Privacy Rules

- Never commit real `.env` files, tokens, or API keys.
- All new reporters or log outputs **must** pass variable values through `maskValue()` from `src/utils/mask.ts`.
- Keep runtime dependencies at zero — prefer Node.js built-ins.

## Pull Request Guidelines

- Keep PRs focused on a single feature, validator, or bug fix.
- Match existing TypeScript strictness (`strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`).
- Make sure all CI checks pass before requesting review.
