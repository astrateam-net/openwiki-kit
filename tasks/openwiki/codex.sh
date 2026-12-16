#!/usr/bin/env bash
#MISE description="Register the OpenWiki skill and MCP server for Codex in this repository"
set -euo pipefail

exec openwiki integrations install codex --project
