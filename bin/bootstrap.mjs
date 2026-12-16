#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OPENWIKI_BIN = path.join(__dirname, "openwiki.mjs");

const OPENWIKI_AGENTS_BLOCK = `<!-- OPENWIKI:START -->

## OpenWiki

This repository is configured with an \`openwiki/\` evidence index. It is optional just-in-time context, not required startup reading.

- Do not enumerate, preload, or search wikis at task start. Use retrieval when the user asks for it, when unfamiliar architecture or dependency behavior materially affects the task, or when source inspection leaves an important uncertainty. Stop once the question is grounded.
- When those conditions apply and OpenWiki retrieval tools are available, use \`openwiki_search\` for just-in-time context and \`openwiki_read\` for the relevant complete sections. If search returns \`workspace_required\`, ask which listed workspace to use and retry with its ID.
- Use \`openwiki_list_workspaces\` or \`openwiki_list_wikis\` when workspace membership itself needs to be discovered.
- If the retrieval tools are unavailable, read \`openwiki/quickstart.md\` and follow its links to the relevant pages.
- Treat source code and tests as authoritative. A brief's unknowns and review items are verification gaps, not automatic requirements.
- Prefer the narrowest quiet validation that proves the changed behavior. Preserve complete failure output.

Use \`mise run openwiki:update\` to refresh generated pages after source changes. Do not hand-edit generated OpenWiki pages unless explicitly asked; prefer updating source code/docs and letting OpenWiki regenerate.

<!-- OPENWIKI:END -->
`;

const DEFAULT_OPENWIKIIGNORE = `.upstream/
.upstreams/
.mise-cache/
.mise-data/
.terraform/
.tflint.d/
.oci-image/
.venv/
.ruff_cache/
.ryl_cache/
.rumdl_cache/
dist/
node_modules/
__pycache__/
`;

function usage() {
  console.log(`Usage:
  openwiki-bootstrap [repo-dir] [--skip-skills] [--skip-agents-md] [--skip-ignore]
  openwiki-bootstrap link --scan <dir> --workspace <id> [--name <display>] [--set-active]

Commands:
  (default)  Idempotently configure OpenWiki MCP servers (Antigravity, Claude, Codex, Kimi),
             install project skills (preserving .claude/skills symlinks), append OpenWiki block
             to AGENTS.md, and seed .openwikiignore.
  link       Discover canonical Git repos with openwiki/.last-update.json under <dir>
             (skipping git worktrees) and register them in ~/.openwiki/wiki-workspaces.json.
`);
}

function readJsonOrEmpty(filePath) {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) {
    return {};
  }
  return JSON.parse(raw);
}

function writeJson(filePath, obj) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(obj, null, 2)}\n`, "utf8");
}

function mergeMcpJson(filePath, host) {
  const data = readJsonOrEmpty(filePath);
  if (!data.mcpServers || typeof data.mcpServers !== "object" || Array.isArray(data.mcpServers)) {
    data.mcpServers = {};
  }
  data.mcpServers.openwiki = {
    command: "mise",
    args: ["exec", "--", "openwiki", "mcp", "--host", host],
  };
  writeJson(filePath, data);
}

function mergeCodexToml(filePath) {
  const block = [
    "# OPENWIKI:MCP:START",
    "[mcp_servers.openwiki]",
    'command = "mise"',
    'args = ["exec", "--", "openwiki", "mcp", "--host", "codex"]',
    "# OPENWIKI:MCP:END",
  ].join("\n");

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, `${block}\n`, "utf8");
    return;
  }

  const existing = fs.readFileSync(filePath, "utf8");
  const markerRe = /# OPENWIKI:MCP:START[\s\S]*?# OPENWIKI:MCP:END/u;
  if (markerRe.test(existing)) {
    const updated = existing.replace(markerRe, block);
    fs.writeFileSync(filePath, updated.endsWith("\n") ? updated : `${updated}\n`, "utf8");
    return;
  }

  const trimmed = existing.trimEnd();
  const next = trimmed ? `${trimmed}\n\n${block}\n` : `${block}\n`;
  fs.writeFileSync(filePath, next, "utf8");
}

function isSymlink(targetPath) {
  try {
    return fs.lstatSync(targetPath).isSymbolicLink();
  } catch {
    return false;
  }
}

function runOpenwiki(args, cwd) {
  execFileSync(process.execPath, [OPENWIKI_BIN, ...args], {
    cwd,
    stdio: "inherit",
  });
}

function bootstrapRepo(args) {
  let repoDir = process.cwd();
  let skipSkills = false;
  let skipAgentsMd = false;
  let skipIgnore = false;

  for (const arg of args) {
    if (arg === "--help" || arg === "-h") {
      usage();
      return;
    } else if (arg === "--skip-skills") {
      skipSkills = true;
    } else if (arg === "--skip-agents-md") {
      skipAgentsMd = true;
    } else if (arg === "--skip-ignore") {
      skipIgnore = true;
    } else if (!arg.startsWith("-")) {
      repoDir = path.resolve(arg);
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }

  const root = fs.realpathSync(repoDir);
  console.log(`Bootstrapping OpenWiki in ${root}`);

  if (!skipSkills) {
    runOpenwiki(["integrations", "install", "antigravity", "--project", root], root);
    runOpenwiki(["integrations", "install", "codex", "--project", root], root);

    const claudeSkillsPath = path.join(root, ".claude", "skills");
    if (isSymlink(claudeSkillsPath)) {
      console.log(
        `.claude/skills is symlinked to ${fs.readlinkSync(claudeSkillsPath)}; skipping duplicate Claude skill install.`,
      );
    } else {
      runOpenwiki(["integrations", "install", "claude", "--project", root], root);
    }
  }

  mergeMcpJson(path.join(root, ".agents", "mcp_config.json"), "antigravity");
  mergeMcpJson(path.join(root, ".mcp.json"), "claude");
  mergeMcpJson(path.join(root, ".kimi-code", "mcp.json"), "kimi");
  mergeCodexToml(path.join(root, ".codex", "config.toml"));
  console.log("Merged mise-backed OpenWiki MCP configs for antigravity, claude, codex, and kimi.");

  if (!skipAgentsMd) {
    const agentsMdPath = path.join(root, "AGENTS.md");
    if (fs.existsSync(agentsMdPath)) {
      const content = fs.readFileSync(agentsMdPath, "utf8");
      if (!content.includes("<!-- OPENWIKI:START -->")) {
        const next = `${content.trimEnd()}\n\n${OPENWIKI_AGENTS_BLOCK}`;
        fs.writeFileSync(agentsMdPath, next, "utf8");
        console.log("Appended OpenWiki section to AGENTS.md.");
      } else {
        console.log("AGENTS.md already contains an OpenWiki section; left unchanged.");
      }
    }
  }

  if (!skipIgnore) {
    const ignorePath = path.join(root, ".openwikiignore");
    if (!fs.existsSync(ignorePath)) {
      fs.writeFileSync(ignorePath, DEFAULT_OPENWIKIIGNORE, "utf8");
      console.log("Created default .openwikiignore.");
    } else {
      console.log(".openwikiignore already exists; left unchanged.");
    }
  }

  const instructionsPath = path.join(root, "openwiki", "INSTRUCTIONS.md");
  if (!fs.existsSync(instructionsPath)) {
    console.log("Next: write a repo-specific openwiki/INSTRUCTIONS.md before running `mise run openwiki:init`.");
  }
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 64);
}

function discoverCanonicalWikis(scanRoot, maxDepth = 5) {
  const skipDirs = new Set([
    ".git",
    ".upstream",
    ".upstreams",
    ".worktrees",
    "node_modules",
    ".venv",
    ".mise-data",
    ".mise-cache",
  ]);
  const found = [];

  function walk(dir, depth) {
    if (depth > maxDepth) {
      return;
    }
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    const gitEntry = entries.find((e) => e.name === ".git");
    if (gitEntry) {
      // Only link canonical clones (.git is a directory), skipping linked git worktrees (.git is a file).
      if (gitEntry.isDirectory()) {
        const metaPath = path.join(dir, "openwiki", ".last-update.json");
        if (fs.existsSync(metaPath)) {
          const canonicalRoot = fs.realpathSync(dir);
          const name = path.basename(canonicalRoot);
          found.push({ id: slugify(name), name, root: canonicalRoot });
        }
      }
      return;
    }

    for (const entry of entries) {
      if (!entry.isDirectory() || entry.isSymbolicLink() || skipDirs.has(entry.name)) {
        continue;
      }
      walk(path.join(dir, entry.name), depth + 1);
    }
  }

  walk(fs.realpathSync(scanRoot), 0);
  found.sort((a, b) => a.id.localeCompare(b.id));
  return found;
}

function linkWorkspaces(args) {
  let scanDir = "";
  let workspaceId = "";
  let workspaceName = "";
  let setActive = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      usage();
      return;
    } else if (arg === "--scan") {
      scanDir = args[++i] ?? "";
    } else if (arg === "--workspace") {
      workspaceId = slugify(args[++i] ?? "");
    } else if (arg === "--name") {
      workspaceName = args[++i] ?? "";
    } else if (arg === "--set-active") {
      setActive = true;
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }

  if (!scanDir || !workspaceId) {
    throw new Error("Both --scan <dir> and --workspace <id> are required.");
  }

  const discovered = discoverCanonicalWikis(scanDir);
  if (discovered.length === 0) {
    console.log(`No canonical repositories with openwiki/.last-update.json found under ${scanDir}`);
    return;
  }

  const configDir = process.env.OPENWIKI_CONFIG_DIR?.trim()
    ? path.resolve(process.env.OPENWIKI_CONFIG_DIR.replace(/^~(?=\/|$)/u, os.homedir()))
    : path.join(os.homedir(), ".openwiki");
  const registryPath = path.join(configDir, "wiki-workspaces.json");

  const existing = fs.existsSync(registryPath)
    ? JSON.parse(fs.readFileSync(registryPath, "utf8"))
    : { version: 1, wikis: [], workspaces: [], active: [] };

  const wikiMap = new Map((existing.wikis ?? []).map((w) => [w.root, w]));
  const memberIds = [];
  for (const wiki of discovered) {
    if (!wikiMap.has(wiki.root)) {
      wikiMap.set(wiki.root, wiki);
    }
    memberIds.push(wikiMap.get(wiki.root).id);
  }

  const workspaces = (existing.workspaces ?? []).filter((ws) => ws.id !== workspaceId);
  workspaces.push({
    id: workspaceId,
    name: workspaceName || workspaceId,
    wikis: [...new Set(memberIds)].sort(),
  });
  workspaces.sort((a, b) => a.id.localeCompare(b.id));

  let active = [...(existing.active ?? [])];
  if (setActive) {
    const memberSet = new Set(memberIds);
    active = active.filter((entry) => !memberSet.has(entry.wiki));
    for (const id of [...memberSet].sort()) {
      active.push({ wiki: id, workspace: workspaceId });
    }
  }

  const next = {
    version: 1,
    wikis: [...wikiMap.values()].sort((a, b) => a.id.localeCompare(b.id)),
    workspaces,
    active,
  };

  fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(registryPath, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
  fs.chmodSync(registryPath, 0o600);

  console.log(`Updated ${registryPath}`);
  console.log(`Workspace "${workspaceId}" now links ${memberIds.length} wiki(s): ${memberIds.join(", ")}`);
}

try {
  const [subcommand, ...rest] = process.argv.slice(2);
  if (subcommand === "link") {
    linkWorkspaces(rest);
  } else if (subcommand === "--help" || subcommand === "-h") {
    usage();
  } else {
    bootstrapRepo(process.argv.slice(2));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
