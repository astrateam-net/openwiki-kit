#!/usr/bin/env bash
#MISE description="Launch the interactive OpenWiki workspace linker (or pass --scan to auto-link)"
#MISE raw=true
#USAGE flag "--scan <dir>" help="Discover canonical wikis under this directory and update ~/.openwiki/wiki-workspaces.json"
#USAGE flag "--workspace <id>" help="Workspace slug when using --scan (e.g. ai-platform)"
#USAGE flag "--name <display>" help="Human-readable workspace name when using --scan"
#USAGE flag "--set-active" help="Mark this workspace active for all discovered members"
#USAGE arg "[directory]" help="Starting directory for interactive openwiki link"
set -euo pipefail

# shellcheck disable=SC2154  # usage_* variables injected by mise from #USAGE
if [[ -n "${usage_scan:-}" ]]; then
  args=(link --scan "${usage_scan}" --workspace "${usage_workspace:?--workspace is required with --scan}")
  if [[ -n "${usage_name:-}" ]]; then
    args+=(--name "${usage_name}")
  fi
  if [[ "${usage_set_active:-false}" == "true" ]]; then
    args+=(--set-active)
  fi
  exec openwiki-bootstrap "${args[@]}"
fi

if [[ -n "${usage_directory:-}" ]]; then
  exec openwiki link "${usage_directory}"
fi
exec openwiki link
