## Convention

- This frontend is a PWA used primarily on phones. Use a mobile-first approach and prioritize touch-friendly, responsive layouts and the PWA experience.
- Do not use `<style>` blocks in `.vue` files. Use Tailwind utility classes instead.
- Use existing shadcn-vue semantic color tokens from [`src/style.css`](src/style.css), such as `bg-background`, `text-foreground`, and `border-border`. Do not hard-code colors.
- Check VueUse first and prefer its composables over equivalent custom logic.
- Use VueUse’s `whenever` whenever it can replace a `watch` with a nested `if`.
- Use `nanoid` to generate IDs where unique IDs are needed.

## Terminology

When working with project-specific concepts or terminology, read `apps/web/GLOSSARY.md` first and use it as the source of truth.

## Development CLI

- From the repository root, run `bun run --cwd apps/web dev` to start Vite with the checked-in types.
- Regenerate API types when the backend contract changes, use `bun run -cwd apps/web api:generate`
