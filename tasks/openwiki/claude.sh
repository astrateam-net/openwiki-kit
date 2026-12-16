#!/usr/bin/env bash
#MISE description="Verify or register the OpenWiki skill and MCP server for Claude Code in this repository"
set -euo pipefail

if [[ -L .claude/skills ]]; then
  echo ".claude/skills is symlinked to $(readlink .claude/skills); Claude Code uses .agents/skills/openwiki and .mcp.json."
  test -f .claude/skills/openwiki/SKILL.md
  test -f .mcp.json
  exit 0
fi

exec openwiki integrations install claude --project
