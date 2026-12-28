# Roadmap & Good First Issues

Want to contribute to **env-doctor**? Every item below is scoped as a small, standalone pull request.
Before starting, check open issues/PRs and read [CONTRIBUTING.md](CONTRIBUTING.md).

## New Validators (`good first issue`)

1. **`uuid` validator** — Validate UUID v1–v5 (optional `@type=uuid-v4` alias).
   - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/uuid.ts`
2. **`semver` validator** — Validate semantic versions like `1.2.3` or `2.0.0-beta.1`.
   - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/semver.ts`
3. **`hex-color` validator** — Validate `#RGB`, `#RRGGBB`, and `#RRGGBBAA` color codes.
   - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/hex-color.ts`
4. **`cron` validator** — Validate standard 5-field cron expressions.
   - Difficulty: `medium` | Labels: `help wanted`, `validator` | Files: `src/validators/cron.ts`
5. **`duration` validator** — Validate human durations such as `30s`, `5m`, `2h`, `7d`, `250ms`.
   - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/duration.ts`
6. **`base64` validator** — Validate standard and URL-safe Base64 encoded strings.
   - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/base64.ts`
7. **`comma-list` validator** — Validate comma-separated lists (with optional non-empty item checks).
   - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/comma-list.ts`
8. **`filepath` validator** — Validate POSIX/Windows path syntax and optional `@mustExist` hint.
   - Difficulty: `medium` | Labels: `help wanted`, `validator` | Files: `src/validators/filepath.ts`
9. **`jwt` validator** — Validate 3-segment Base64URL JWT structure (while ensuring masked output).
   - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/jwt.ts`
10. **`hostname` validator** — Validate RFC-1123 hostnames (excluding schemes and ports).
    - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/hostname.ts`
11. **`locale` validator** — Validate BCP-47 locale tags like `en-US`, `nl-BE`, `fr`.
    - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/locale.ts`
12. **`timezone` validator** — Validate IANA timezones via `Intl.DateTimeFormat`.
    - Difficulty: `easy` | Labels: `good first issue`, `validator` | Files: `src/validators/timezone.ts`

## CLI & Developer Experience

13. **`--quiet` flag** — Print output only when errors or warnings are found (great for git hooks).
    - Difficulty: `easy` | Labels: `good first issue`, `cli` | Files: `src/cli.ts`, `tests/integration/cli.test.ts`
14. **`--watch` mode** — Re-run validation automatically on `.env` / `.env.example` changes using `node:fs.watch`.
    - Difficulty: `medium` | Labels: `help wanted`, `cli` | Files: `src/cli.ts`
15. **`--diff` side-by-side view** — Show a clean table comparing keys in `.env` vs `.env.example` (always masked).
    - Difficulty: `medium` | Labels: `help wanted`, `cli` | Files: `src/reporters/diff.ts`
16. **Multi-file layering** — Support checking `.env` overlaid with `.env.local` or `.env.<env>` via repeatable `--env`.
    - Difficulty: `medium` | Labels: `help wanted`, `core` | Files: `src/core/checker.ts`, `src/cli.ts`
17. **Shell completion generator** — Add `--completions bash|zsh|fish|powershell`.
    - Difficulty: `easy` | Labels: `good first issue`, `dx` | Files: `src/cli.ts`

## Schemas, Reporters & Ecosystem

18. **Config file auto-discovery** — Support `.env-doctor.config.json` to store default paths and options.
    - Difficulty: `medium` | Labels: `help wanted`, `config` | Files: `src/core/config.ts`, `src/cli.ts`
19. **GitLab CI & Bitbucket reporters** — Add `--format gitlab` (Code Quality JSON) and `--format sarif`.
    - Difficulty: `medium` | Labels: `help wanted`, `reporter` | Files: `src/reporters/`
20. **Schema export command** — Generate `env.schema.json` or TypeScript `Env` interface (`env-doctor --export-dts`) from `.env.example`.
    - Difficulty: `medium` | Labels: `help wanted`, `schema` | Files: `src/core/exporter.ts`
21. **Docs: pre-commit & Husky recipes** — Add copy-pasteable examples for Husky, lint-staged, and `pre-commit` in `README.md`.
    - Difficulty: `easy` | Labels: `good first issue`, `docs` | Files: `README.md`
