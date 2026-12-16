# openwiki-kit

Shared [OpenWiki](https://github.com/openwiki-sh/openwiki) bundle, project bootstrapper, and remote [mise](https://mise.jdx.dev) tasks for AstraTeam repositories.

## Why this exists

OpenWiki resolves `jsdom` and `mermaid` from its own `node_modules`. Installing `openwiki-kit` through mise's `npm:` backend bundles `openwiki`, `jsdom`, and `mermaid` in one isolated mise-managed directory — so infrastructure repositories (Terraform, Ansible, Python, Go) do not need a `package.json`, `bun.lock`, or `node_modules/`.

## Usage in `mise.toml`

```toml
[env]
OPENWIKI_TELEMETRY_DISABLED = "1"
OPENWIKI_PAGE_CONCURRENCY = "4"

[tools]
"npm:github:astrateam-net/openwiki-kit" = { version = "v1.0.0", node = "26.13.1", allow_builds = ["better-sqlite3"] }

[task_config]
includes = [
  "git::https://github.com/astrateam-net/openwiki-kit.git//tasks?ref=v1.0.0",
  ".mise/tasks",
]
```

> **Note:** On slim Debian CI images (`debian:trixie-slim`), install `libatomic1` before `mise install` so Node 26 can load `libatomic.so.1`.

## Provided executables

- `openwiki` — direct ESM forwarder to the bundled `openwiki` CLI (same stdio/signals for `openwiki mcp`).
- `openwiki-bootstrap` — idempotently merges mise-backed MCP entries (`.agents/mcp_config.json`, `.mcp.json`, `.codex/config.toml`, `.kimi-code/mcp.json`), installs `.agents/skills/openwiki/` (preserving `.claude/skills` symlinks), appends the OpenWiki block to `AGENTS.md`, and seeds `.openwikiignore`.
- `openwiki-bootstrap link --scan <dir> --workspace <id> [--name <display>] [--set-active]` — discovers canonical Git repos containing `openwiki/.last-update.json` (skipping linked Git worktrees) and updates `~/.openwiki/wiki-workspaces.json`.

## Provided mise tasks

| Task | Description |
| --- | --- |
| `mise run openwiki:bootstrap` | Idempotently bootstrap MCP configs, skills, `AGENTS.md`, and `.openwikiignore` |
| `mise run openwiki:init` | Generate OpenWiki documentation from scratch (`-c`, `-m`, `-p`, `[message]`) |
| `mise run openwiki:update` | Incrementally update OpenWiki documentation from git history |
| `mise run openwiki:visualize` | Serve the local OpenWiki graph and reader (`--port`) |
| `mise run openwiki:link` | Interactive `openwiki link` or non-interactive `--scan` auto-linker |
| `mise run openwiki:antigravity` | Register OpenWiki integration for Antigravity |
| `mise run openwiki:claude` | Register or verify OpenWiki integration for Claude Code |
| `mise run openwiki:codex` | Register OpenWiki integration for Codex |
