#!/usr/bin/env bash
#MISE description="Incrementally update OpenWiki documentation from git history"
#MISE raw=true
#USAGE flag "-c --concurrency <n>" help="Parallel page workers (1-8)" default="4" env="OPENWIKI_PAGE_CONCURRENCY"
#USAGE flag "-m --model <model>" help="Override model ID for this run"
#USAGE flag "-p --print" help="Run non-interactively and print final output"
#USAGE arg "[message]" help="Optional focus prompt for OpenWiki"
set -euo pipefail

# shellcheck disable=SC2154  # usage_* variables injected by mise from #USAGE
export OPENWIKI_PAGE_CONCURRENCY="${usage_concurrency}"

args=(code --update)
if [[ -n "${usage_model:-}" ]]; then
  args+=(--modelId "${usage_model}")
fi
if [[ "${usage_print:-false}" == "true" ]]; then
  args+=(--print)
fi
if [[ -n "${usage_message:-}" ]]; then
  args+=("${usage_message}")
fi

exec openwiki "${args[@]}"
