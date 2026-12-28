## Stack and orientation

- Bun 1.4.4, Fastify 5, TypeScript strict, TypeBox (`typebox`), Kysely with PostgreSQL (`pg`), pg-boss and Pino.
- `src/server.ts` creates the server and registers plugins; `src/routes.ts` registers domain routes.
- `src/domain/<feature>/` contains feature routes, handlers, schemas and, where needed, services and repositories.
- `src/config/index.ts` validates environment and assembles configuration; `src/config/schema.ts` contains shared models.
- `src/plugins/` provides Fastify decorators and schema registration; `src/database/` contains helpers, migrations and seeds; `src/queue/` contains queue configuration and workers; `src/acl/` defines permissions and presets.
- Search the codebase and match existing usage before introducing a convention. The source is authoritative for current structure; requirements below also apply when existing code has not yet caught up.

## Terminology

When working with project-specific concepts or terminology, read `apps/api/GLOSSARY.md` first and use it as the source of truth.

## Implementation requirements

- Ship working code with correct imports and runtime behavior. No placeholders or TODOs. Prefer clarity; avoid `any` unless the reason is documented.
- Use Fastify plugins and decorators rather than ad-hoc global state. Do not swallow errors or send a response more than once.
- Use schema-first routes: define schemas for applicable params, querystring and body, and response schemas for every expected status code. Responses must match runtime payloads. Existing routes missing response schemas are a gap, not an exception.
- Put route schemas in the feature's `schema.ts`, not `routes.ts`. Route handlers orchestrate work; do not put database queries in routes or handlers. Keep business logic and DB access in services/repositories. Inject service dependencies explicitly; follow the existing class pattern for services and repositories.
- The server configures a TypeBox type provider, but separate handlers explicitly type requests using types derived from models. Do not assume their types are inferred from route schemas.
- Reusable models registered with Fastify require globally unique PascalCase `$id` values. Export them in `models` from `src/config/schema.ts` or a domain schema module; `src/plugins/schema-scanner.ts` registers them. Route schema objects and anonymous response envelopes do not need an `$id`. Reuse models via `Type.Ref` or `$ref` as appropriate.
- With Fastify/Ajv coercion, union order matters: put `Type.Null()` first in unions that include it, including shared schemas, to avoid unwanted coercion.

## Database and queue

- This project is in development: for schema changes, edit existing table definitions in `src/database/migrations/` rather than adding migrations that alter existing tables. Keep generated types in sync. From the repository root, use `make -C apps/api db-reset` when a reset is appropriate; **this is destructive** and requires a disposable database. See `apps/api/Makefile` for migration and type-generation targets.
- After applying or rolling back migrations, regenerate database types before running typechecks or tests: run `make -C apps/api db-types` from the repository root (or `make db-types` from `apps/api`). The `db-migrate`, `db-migrate-up`, `db-migrate-down` and `db-reset` Make targets already run `db-types` automatically; run it explicitly when using another migration command. Type generation requires a running database with the updated schema.
- Use `app.db` and the generated `DB` type from `kysely-codegen`; use transactions for multi-step writes and allow service methods participating in a transaction to receive the transaction.
- Follow `src/queue/workers/index.ts` for job names and worker exports, `src/queue/config.ts` for queue options, and `src/queue/index.ts` for registration. Match the existing handler-factory pattern; register workers during boot, not via incidental imports.
- Design jobs to be idempotent under retries. Validate external payloads at runtime and follow the existing retry/backoff configuration.

## Security, errors and logging

- Validate inputs with schemas. Keep secrets out of responses and logs; use validated configuration and fail fast when required configuration is missing.
- Authorization is permission-based, not role-string based: guard permission-restricted routes with `app.auth.can(Permission.X)` or `app.auth.any(...)`, with default deny. Authentication-only and intentionally public routes should follow their existing explicit patterns.
- Add permission slugs to `src/acl/slugs.ts`, catalog entries and appropriate presets. Seed with `make -C apps/api db-seed` when needed. Write permissions do not imply read; only `system.admin` and `system.viewer` wildcards expand.
- Access tokens carry expanded permissions and are short-lived. Refresh tokens use httpOnly cookies with a `jti`; revoke via `app.auth.revokeRefreshToken` or `revokeAllForUser`. Use `src/utils/password.ts` for argon2id and `src/utils/rate-limit.ts` for unauthenticated mutations; clear rate limits on success when appropriate.
- Use typed errors and the existing centralized error handling; do not expose stack traces or raw database errors. Map known constraint conflicts to 409 with a stable code, and ensure response schemas describe actual error payloads.
- Use Fastify/Pino logging and request context when available. Never log tokens, passwords, secrets or unnecessary raw personal data.

## Verification

- Extend existing tests and use Fastify `inject()` for route tests where appropriate. Cover happy paths, validation failures, not-found cases and applicable authorization boundaries.
- Run relevant scoped checks. See the root `README.md` and `apps/api/Makefile`; database-backed checks require the appropriate local services.
