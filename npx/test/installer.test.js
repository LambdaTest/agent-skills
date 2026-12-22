// Tests both packages' installers. Run with `npm test` in either package (it bundles first).
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const npx = fileURLToPath(new URL("../", import.meta.url));
const PACKAGES = [
  { dir: "real-device-skill", skill: "real-device-skill", files: ["SKILL.md", "scripts/lt.mjs", "scripts/detect.mjs", "scripts/samples.mjs", "reference/framework-runs.md", "reference/samples.md"] },
  { dir: "web-automation-skill", skill: "web-automation-skill", files: ["SKILL.md", "scripts/lt-web.mjs", "scripts/detect-web.mjs", "scripts/samples-web.mjs", "reference/cypress.md", "reference/samples.md"] },
];

for (const p of PACKAGES) execFileSync(process.execPath, [join(npx, p.dir, "bundle.js")], { stdio: "ignore" });

const run = (p, home, ...args) =>
  spawnSync(process.execPath, [join(npx, p.dir, "cli.js"), ...args], { env: { ...process.env, TESTMU_SKILL_HOME: home }, encoding: "utf8" });

const homeWith = (...agents) => {
  const home = mkdtempSync(join(tmpdir(), "testmu-skill-"));
  for (const a of agents) mkdirSync(join(home, a), { recursive: true });
  return home;
};

for (const p of PACKAGES) {
  test(`${p.dir}: installs into present agents only, Codex and Gemini share ~/.agents`, () => {
    const home = homeWith(".claude", ".codex", ".gemini");
    const r = run(p, home);
    assert.equal(r.status, 0, r.stderr);
    for (const base of [".claude/skills", ".agents/skills"]) {
      for (const f of p.files) assert.ok(existsSync(join(home, base, p.skill, f)), `${base}/${p.skill}/${f}`);
      assert.match(readFileSync(join(home, base, p.skill, ".testmu-skill"), "utf8"), new RegExp(`@testmuai/${p.dir}@`));
    }
    assert.ok(!existsSync(join(home, ".gemini", "skills")), "Gemini uses ~/.agents/skills, not its own folder");
    assert.match(r.stdout, /Codex CLI, Gemini CLI/);
    assert.match(r.stdout, /LT_USERNAME/);
  });

  test(`${p.dir}: skips missing agents and fails when none is present`, () => {
    const only = homeWith(".claude");
    const r = run(p, only);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /skipped Codex CLI/);
    assert.ok(!existsSync(join(only, ".agents")));

    const none = homeWith();
    const r2 = run(p, none);
    assert.equal(r2.status, 1);
    assert.match(r2.stderr, /No supported agent found/);
  });

  test(`${p.dir}: updates its own install and removes stale files`, () => {
    const home = homeWith(".claude");
    run(p, home);
    writeFileSync(join(home, ".claude/skills", p.skill, "stale.md"), "old");
    const r = run(p, home);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /\(updated\)/);
    assert.ok(!existsSync(join(home, ".claude/skills", p.skill, "stale.md")));
  });

  test(`${p.dir}: a hand-installed copy with our frontmatter counts as ours`, () => {
    const home = homeWith(".claude");
    const target = join(home, ".claude/skills", p.skill);
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "SKILL.md"), `---\nname: ${p.skill}\ndescription: x\nmetadata:\n  author: TestMu AI\n---\n`);
    const r = run(p, home);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /\(updated\)/);
  });

  test(`${p.dir}: refuses a folder it did not install, unless --force`, () => {
    const home = homeWith(".claude");
    const target = join(home, ".claude/skills", p.skill);
    mkdirSync(target, { recursive: true });
    writeFileSync(join(target, "SKILL.md"), "---\nname: someone-else\n---\n");
    const r = run(p, home);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /refused .*rerun with --force/);
    assert.equal(readFileSync(join(target, "SKILL.md"), "utf8"), "---\nname: someone-else\n---\n");

    const u = run(p, home, "uninstall");
    assert.equal(u.status, 1);
    assert.ok(existsSync(target));

    const f = run(p, home, "--force");
    assert.equal(f.status, 0, f.stderr);
    assert.match(f.stdout, /replaced your folder, --force/);
  });

  test(`${p.dir}: uninstall removes only its own skill, also for an agent removed later`, () => {
    const home = homeWith(".claude", ".codex");
    run(p, home);
    mkdirSync(join(home, ".claude/skills/other"), { recursive: true });
    writeFileSync(join(home, ".claude/skills/other/SKILL.md"), "keep");
    execFileSync("node", ["-e", `require('fs').rmSync(${JSON.stringify(join(home, ".codex"))}, { recursive: true })`]);
    const r = run(p, home, "uninstall");
    assert.equal(r.status, 0, r.stderr);
    assert.ok(!existsSync(join(home, ".claude/skills", p.skill)));
    assert.ok(!existsSync(join(home, ".agents/skills", p.skill)));
    assert.ok(existsSync(join(home, ".claude/skills/other/SKILL.md")));
  });

  test(`${p.dir}: help and unknown commands`, () => {
    const home = homeWith(".claude");
    const h = run(p, home, "--help");
    assert.equal(h.status, 0);
    assert.match(h.stdout, new RegExp(`npx @testmuai/${p.dir}`));
    assert.equal(run(p, home, "nope").status, 1);
  });

  test(`${p.dir}: package.json ships only cli.js, lib and skills`, () => {
    const pkg = JSON.parse(readFileSync(join(npx, p.dir, "package.json"), "utf8"));
    assert.deepEqual(pkg.files, ["cli.js", "lib", "skills"]);
    assert.equal(pkg.name, `@testmuai/${p.dir}`);
    assert.equal(pkg.bin[p.dir], "cli.js");
  });
}
