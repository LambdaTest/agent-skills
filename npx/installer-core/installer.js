// Shared installer for the TestMu AI skill packages (@testmuai/real-device-skill, @testmuai/web-automation-skill).
// Copied into each package as lib/installer.js at pack time, so every package ships it.
//
// Installs the bundled skill folders into the skills folder of every coding agent found on the machine:
//   Claude Code  ~/.claude/skills
//   Codex CLI    ~/.agents/skills
//   Gemini CLI   ~/.agents/skills (Gemini also reads it, and warns when a skill is in two folders)
// It only replaces or removes folders it installed itself (a marker file, or our SKILL.md frontmatter),
// unless --force is given.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const MARKER = ".testmu-skill";

export function agents(home) {
  return [
    { name: "Claude Code", home: join(home, ".claude"), dir: join(home, ".claude", "skills") },
    { name: "Codex CLI", home: join(home, ".codex"), dir: join(home, ".agents", "skills") },
    { name: "Gemini CLI", home: join(home, ".gemini"), dir: join(home, ".agents", "skills") },
  ];
}

// Agents sharing a folder get one install, labelled with both names.
export function targets(list) {
  const byDir = new Map();
  for (const a of list) byDir.set(a.dir, [...(byDir.get(a.dir) ?? []), a.name]);
  return [...byDir].map(([dir, names]) => ({ dir, name: names.join(", ") }));
}

// A copy installed by hand (git clone, npx skills add) has no marker; our own frontmatter also counts.
export function ourFrontmatter(target, skill) {
  let lines;
  try {
    lines = readFileSync(join(target, "SKILL.md"), "utf8").split(/\r?\n/);
  } catch {
    return false;
  }
  const end = lines.indexOf("---", 1);
  if (lines[0] !== "---" || end < 0) return false;
  let name = false;
  let author = false;
  let inMetadata = false;
  for (const line of lines.slice(1, end)) {
    if (!line.startsWith(" ")) inMetadata = line === "metadata:";
    if (line === `name: ${skill}`) name = true;
    if (inMetadata && line === "  author: TestMu AI") author = true;
  }
  return name && author;
}

const ours = (target, skill) => existsSync(join(target, MARKER)) || ourFrontmatter(target, skill);

export function run({ pkg, title, root, next, argv = process.argv.slice(2), env = process.env, log = console.log, err = console.error }) {
  const source = join(fileURLToPath(root), "skills");
  const { version } = JSON.parse(readFileSync(join(fileURLToPath(root), "package.json"), "utf8"));
  const home = env.TESTMU_SKILL_HOME || homedir(); // TESTMU_SKILL_HOME replaces the home folder, for tests only
  const all = agents(home);
  const force = argv.includes("--force");
  const command = argv.find((a) => a !== "--force") ?? "install";

  const usage = () => log(`Usage: npx ${pkg} [install|uninstall] [--force]`);
  if (command === "--help" || command === "-h") { usage(); return 0; }
  if (!["install", "uninstall"].includes(command)) { usage(); return 1; }
  if (!existsSync(source)) { err("The skills are not bundled. Run `npm run bundle` first."); return 1; }

  const skills = readdirSync(source, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  const refuse = (target, verb) => err(`  refused ${target}: not installed by ${pkg}, rerun with --force to ${verb} it`);
  const refusedTotal = (count, done, verb) => {
    if (count) err(`\n${count} skill folder${count === 1 ? "" : "s"} not ${done}; rerun with --force to ${verb} ${count === 1 ? "it" : "them"}`);
  };

  if (command === "uninstall") {
    // Every folder, present agent or not, in case the agent was removed after the install.
    let refused = 0;
    for (const { dir } of targets(all)) {
      for (const skill of skills) {
        const target = join(dir, skill);
        if (!existsSync(target)) continue;
        if (!ours(target, skill) && !force) { refused++; refuse(target, "remove"); continue; }
        rmSync(target, { recursive: true, force: true });
        log(`Removed ${target}`);
      }
    }
    refusedTotal(refused, "removed", "remove");
    return refused ? 1 : 0;
  }

  log(`Installing ${title} v${version}\n`);
  const present = all.filter((a) => existsSync(a.home));
  for (const a of all) if (!present.includes(a)) log(`  skipped ${a.name}: ${a.home} not found`);
  if (!present.length) {
    err("\nNo supported agent found. Install Claude Code, Codex CLI or Gemini CLI, then run this again.");
    return 1;
  }
  let failed = 0;
  let refused = 0;
  for (const { dir, name } of targets(present)) {
    for (const skill of skills) {
      const target = join(dir, skill);
      try {
        const existed = existsSync(target);
        const mine = existed && ours(target, skill);
        if (existed && !mine && !force) { refused++; refuse(target, "replace"); continue; }
        const note = !existed ? "" : mine ? " (updated)" : " (replaced your folder, --force)";
        rmSync(target, { recursive: true, force: true }); // no stale files after an upgrade
        mkdirSync(dir, { recursive: true });
        cpSync(join(source, skill), target, { recursive: true });
        writeFileSync(join(target, MARKER), `${pkg}@${version}\n`);
        log(`  ok      ${name}: ${target}${note}`);
      } catch (e) {
        failed++;
        err(`  failed  ${name}: ${e.message}`);
      }
    }
  }
  log(`\n${next}`);
  refusedTotal(refused, "installed", "replace");
  return failed || refused ? 1 : 0;
}
