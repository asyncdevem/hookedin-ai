# HookedIn documentation

| Document | Read it when |
|---|---|
| [self-hosting.md](./self-hosting.md) | You want to run your own instance, from a fresh clone to production |
| [configuration.md](./configuration.md) | You need the meaning, location or effect of an environment variable |
| [architecture.md](./architecture.md) | You are changing code and need to know where things live and how the core flows work |
| [../AGENTS.md](../AGENTS.md) | You need the product rules: plans, credit costs, what must stay free |
| [linkedin-multi-account-troubleshooting.md](./linkedin-multi-account-troubleshooting.md) | Posts go to the wrong LinkedIn account, or account switching misbehaves |
| [mcp-account-isolation-fix.md](./mcp-account-isolation-fix.md) | You are working on the MCP endpoint and per-user data isolation |
| [og-assets-feature.md](./og-assets-feature.md) | You are working on link-preview (OG) images |

## For coding agents

Start with `architecture.md`, then `AGENTS.md`. Before you finish a change, run:

```bash
npx tsc --noEmit
npm run build
```

Environment variables are documented in one place, `configuration.md`. Update it and `.env.example` together when you add or remove a variable.
