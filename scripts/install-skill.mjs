#!/usr/bin/env node
/**
 * Install or verify the bundled `dispatching-kanban-cards` skill in
 * `~/.agents/skills/dispatching-kanban-cards/SKILL.md` so external ACP agents
 * (Claude Code, Codex, Antigravity, etc.) can also discover it automatically.
 *
 * Usage:
 *   node scripts/install-skill.mjs
 *   node scripts/install-skill.mjs --check
 *   node scripts/install-skill.mjs --target <dir>
 *   node scripts/install-skill.mjs --help
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"

const args = process.argv.slice(2)
if (args.includes("--help") || args.includes("-h")) {
  console.log([
    "Usage: node scripts/install-skill.mjs [options]",
    "",
    "Options:",
    "  --check         Verify the installed skill matches the bundled copy without writing",
    "  --target <dir>  Install into <dir>/dispatching-kanban-cards/SKILL.md (default: ~/.agents/skills)",
    "  -h, --help      Show this help message",
  ].join("\n"))
  process.exit(0)
}

const root = resolve(import.meta.dirname, "..")
const sourcePath = resolve(root, "skills/dispatching-kanban-cards/SKILL.md")
const checkOnly = args.includes("--check")
const targetFlagIdx = args.indexOf("--target")
const targetBase = targetFlagIdx >= 0 && args[targetFlagIdx + 1]
  ? resolve(args[targetFlagIdx + 1])
  : join(homedir(), ".agents", "skills")
const targetPath = join(targetBase, "dispatching-kanban-cards", "SKILL.md")

const source = await readFile(sourcePath, "utf8")

if (checkOnly) {
  let installed
  try {
    installed = await readFile(targetPath, "utf8")
  } catch {
    console.error(`Skill not installed at ${targetPath}. Run: node scripts/install-skill.mjs`)
    process.exit(1)
  }
  if (installed !== source) {
    console.error(`Installed skill at ${targetPath} differs from bundled copy. Run: node scripts/install-skill.mjs`)
    process.exit(1)
  }
  console.log(`Skill is up to date at ${targetPath}`)
  process.exit(0)
}

await mkdir(dirname(targetPath), { recursive: true })
await writeFile(targetPath, source, "utf8")
console.log(`Installed dispatching-kanban-cards skill -> ${targetPath}`)
