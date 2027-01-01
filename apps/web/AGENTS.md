## Convention

- This frontend is a PWA used primarily on phones. Use a mobile-first approach and prioritize touch-friendly, responsive layouts and the PWA experience.
- Do not use `<style>` blocks in `.vue` files. Use Tailwind utility classes instead.
- Use existing shadcn-vue semantic color tokens from [`src/style.css`](src/style.css), such as `bg-background`, `text-foreground`, and `border-border`. Do not hard-code colors.
- Check VueUse first and prefer its composables over equivalent custom logic.
- Use `nanoid` to generate IDs where unique IDs are needed.
- Avoid unnecessary watchers to keep reactive flows predictable and easy to debug. Prefer VueUse's `whenever` over `watch` when only reacting to truthy values, for clearer intent and readability.
- When writing code in `.vue` files. keep the <template> block declarative, clean, and easy to read. Move complex business logic out of it. Avoid excessive use of v-if, v-else-if, and v-else directive

## Terminology

When working with project-specific concepts or terminology, read `apps/web/GLOSSARY.md` first and use it as the source of truth.

## Development CLI

- Regenerate API types when the backend contract changes, use `bun run -cwd apps/web api:generate`
