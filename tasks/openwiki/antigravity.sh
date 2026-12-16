#!/usr/bin/env bash
#MISE description="Register the OpenWiki skill and MCP server for Antigravity in this repository"
set -euo pipefail

exec openwiki integrations install antigravity --project
