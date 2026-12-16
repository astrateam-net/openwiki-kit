#!/usr/bin/env node
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const pkgJsonPath = require.resolve("openwiki/package.json");
const cliPath = path.join(path.dirname(pkgJsonPath), "dist", "cli", "cli.js");

await import(pathToFileURL(cliPath).href);
