# Agent instructions

Read the existing `CLAUDE.md` for project-specific guidance. Preserve the existing architecture and history.

- Treat memory, identity, bot and audio integrations as separate areas requiring explicit test boundaries.
- Inspect `package.json` for available scripts and `drizzle.config.ts` for database configuration.
- Never send private user data, credentials or session material to external services. Use synthetic fixtures.
- Do not run deployment, webhook, migration or live AI commands without explicit approval.
