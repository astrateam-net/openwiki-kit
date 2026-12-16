#!/usr/bin/env bash
#MISE description="Serve the local OpenWiki graph and reader"
#MISE raw=true
#USAGE flag "--port <port>" help="Port to serve on" default="4321"
set -euo pipefail

# shellcheck disable=SC2154  # usage_port injected by mise from #USAGE
exec openwiki visualize openwiki --port "${usage_port}"
