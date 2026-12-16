#!/usr/bin/env bash
#MISE description="Idempotently bootstrap OpenWiki skills, MCP configs, AGENTS.md, and .openwikiignore"
set -euo pipefail

exec openwiki-bootstrap "$@"
