# Chupachi

Chupachi is a family household management PWA for two users: a husband and wife. It is primarily used on phones. When testing in Orca's browser, use the iPhone 12 device profile. Its intended scope includes recording transactions and household expenses, notifications about power outages and gold prices, and other household needs. These are product goals, not necessarily implemented features. Keep this context in mind when making design and implementation decisions; do not assume unspecified features or authorization rules.

## Repository

- `apps/web`: frontend PWA. Follow `apps/web/AGENTS.md` when working on it.
- `apps/api`: backend API. Follow `apps/api/AGENTS.md` when working on it.
- Uses Bun 1.4.4 and requires Node.js >=24
- Read the `turborepo` skill before working with the monorepo. Use its CLI guidance to discover workspaces and tasks.
- Run monorepo-level commands from the repository root and prefer scoped commands when possible.
- See the root `README.md` for installation and code-quality commands.

## Workflow & Rules

Load relevant skills and read the `AGENTS.md` of each affected app before implementation.

- **Simple tasks:** Small, well-defined changes within one app or a limited repository scope, with no significant design decisions. Implement and verify directly in the current session.
- **Complex tasks:** Changes spanning apps, involving API contract or database migrations, or requiring substantial design or coordination. The main session plans and coordinates rather than implementing:
  1. Resolve blocking decisions and prepare a self-contained spec covering the goal, scope, relevant guidance, implementation steps, and acceptance checks. Include the API contract and sequencing for frontend/backend changes.
  2. Use `orchestration` to dispatch an Orca worker in a separate session. The worker implements and verifies without redispatching, then reports changes, checks, and blockers using `worker_done`.
  3. Review the worker's outcome and summarize it for the user. If orchestration is unavailable, explain the limitation and ask the user how to proceed.
