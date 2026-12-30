#!/usr/bin/env node
// Builds the Test Coverage Teardown report from Kane's results.
// Usage: node report.mjs <results.json> [output-dir]
// Writes report.md and report.html, and prints the summary as JSON.
// Every number here is arithmetic on Kane's verdicts. Nothing is judged by this script.
import fs from "node:fs";
import path from "node:path";

const [inFile, outDirArg] = process.argv.slice(2);
if (!inFile) { console.error("usage: node report.mjs <results.json> [output-dir]"); process.exit(2); }
const r = JSON.parse(fs.readFileSync(inFile, "utf8"));
const outDir = outDirArg || path.dirname(inFile);
const cases = r.cases || [];
const LABELS = ["passed", "flaky", "site issue", "test problem", "unclear", "not run"];
for (const c of cases) if (!LABELS.includes(c.label)) { console.error(`unknown label "${c.label}" on "${c.title}". Use one of: ${LABELS.join(", ")}`); process.exit(2); }

const n = (l) => cases.filter((c) => c.label === l).length;
const planned = cases.length, passed = n("passed"), flaky = n("flaky"), issues = n("site issue");
const testProblems = n("test problem"), unclear = n("unclear"), notRun = n("not run");
const verdicts = passed + flaky + issues;           // cases where Kane gave a clear verdict on the site
const ran = planned - notRun;

// Score, out of 100:
//   Flow health, 70 points: passed counts 1, flaky counts half, a site issue counts 0, over cases with a clear verdict.
//   Coverage, 30 points: cases with a clear verdict over cases planned.
//   Minus 5 for each site issue Kane confirmed, at most 20.
const health = verdicts ? (passed + 0.5 * flaky) / verdicts : 0;
const coverage = planned ? verdicts / planned : 0;
const healthPts = 70 * health, coveragePts = 30 * coverage, penalty = Math.min(20, 5 * issues);
const score = verdicts ? Math.max(0, Math.round(healthPts + coveragePts - penalty)) : null;
const grade = score === null ? "n/a" : score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 60 ? "D" : "F";
const credits = r.credits || {};
const creditTotal = ["plan", "save", "runs"].reduce((a, k) => a + (Number(credits[k]) || 0), 0);
const pct = (x) => Math.round(x * 100) + "%";
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const ev = (c) => c.evidence ? (/^https?:\/\//.test(c.evidence) ? `[evidence](${c.evidence})` : "`" + c.evidence + "`") : "";
const host = (() => { try { return new URL(r.url).host; } catch { return r.url || "the site"; } })();
const date = r.date || new Date().toISOString().slice(0, 10);

const headline = score === null
  ? `Kane could not give a clear verdict on any case, so there is no score.`
  : issues
    ? `Kane confirmed ${issues} site issue${issues > 1 ? "s" : ""} on ${host}. ${passed} of ${verdicts} flows with a clear verdict passed first time.`
    : `Kane found no confirmed site issues on ${host}. ${passed} of ${verdicts} flows with a clear verdict passed first time.`;

const scenarios = [...new Set(cases.map((c) => c.scenario || "Other"))];
const byScenario = scenarios.map((s) => {
  const cs = cases.filter((c) => (c.scenario || "Other") === s);
  const k = (l) => cs.filter((c) => c.label === l).length;
  return { s, total: cs.length, passed: k("passed"), flaky: k("flaky"), issues: k("site issue"), other: k("test problem") + k("unclear"), notRun: k("not run") };
});
const list = (l) => cases.filter((c) => c.label === l);

// ---------- Markdown ----------
let md = `# Test Coverage Teardown: ${host}\n\n`;
md += `${r.url} · ${date} · planned and run with Kane CLI\n\n`;
md += `## Score: ${score === null ? "n/a" : score + " / 100"} (grade ${grade})\n\n${headline}\n\n`;
md += `| | |\n|---|---|\n| Cases planned | ${planned} |\n| Run in a real browser | ${ran} |\n| Passed first time | ${passed} |\n| Flaky | ${flaky} |\n| Site issues confirmed by Kane | ${issues} |\n| Kane's tests that need repair | ${testProblems} |\n| Unclear (Kane's runs disagree) | ${unclear} |\n| Not run | ${notRun} |\n| Credits used | ${creditTotal ? Math.round(creditTotal) : "not recorded"} |\n\n`;
md += `### How the score is worked out\n\n`;
md += `- Flow health, 70 points: ${pct(health)} of the ${verdicts} flows with a clear verdict are healthy (a flaky flow counts half). ${healthPts.toFixed(1)} points.\n`;
md += `- Coverage, 30 points: Kane reached a clear verdict on ${verdicts} of ${planned} planned cases. ${coveragePts.toFixed(1)} points.\n`;
md += `- Confirmed site issues: minus 5 each, at most 20. Minus ${penalty}.\n\n`;
md += `The score covers the flows Kane planned from the pages that were read. It is not a score for the whole site.\n\n`;
if (issues) {
  md += `## Site issues confirmed by Kane\n\n`;
  for (const c of list("site issue")) md += `### ${c.bug_title || c.title}\n\n- Case: ${c.title}\n- Kane: ${cell(c.reason)}\n${c.fix ? `- Kane's suggested fix: ${cell(c.fix)}\n` : ""}${c.proof ? `- Evidence Kane recorded: ${cell(c.proof)}\n` : ""}${ev(c) ? `- ${ev(c)}\n` : ""}\n`;
}
if (flaky) { md += `## Flaky flows\n\nFailed once, then passed on the second run.\n\n| Case | Kane's reason for the first failure | Evidence |\n|---|---|---|\n`; for (const c of list("flaky")) md += `| ${cell(c.title)} | ${cell(c.reason)} | ${ev(c)} |\n`; md += `\n`; }
md += `## Coverage by scenario\n\n| Scenario | Cases | Passed | Flaky | Site issues | Needs repair or unclear | Not run |\n|---|---|---|---|---|---|---|\n`;
for (const b of byScenario) md += `| ${cell(b.s)} | ${b.total} | ${b.passed} | ${b.flaky} | ${b.issues} | ${b.other} | ${b.notRun} |\n`;
md += `\n## Every case\n\n| Scenario | Case | Type | Result | Evidence |\n|---|---|---|---|---|\n`;
for (const c of cases) md += `| ${cell(c.scenario)} | ${cell(c.title)} | ${cell(c.type)} | ${c.label}${c.label === "not run" && c.not_run_reason ? ": " + cell(c.not_run_reason) : ""} | ${ev(c)} |\n`;
if (testProblems + unclear) { md += `\n## Kane's tests that need repair\n\nKane says these failures come from its own generated test, not from the site. They do not count against the score.\n\n| Case | Result | Kane's reason |\n|---|---|---|\n`; for (const c of [...list("test problem"), ...list("unclear")]) md += `| ${cell(c.title)} | ${c.label} | ${cell(c.reason)} |\n`; }
md += `\n## Limits\n\n- Kane planned from the pages that were read, so flows deeper in the app may be missing.\n- ${ran} of ${planned} planned cases were run.\n- Nothing that writes data was run on a site that is not the user's.\n- "Flaky" means failed once and passed once. Two runs are a small sample.\n`;
md += `\n## Run this on your own app\n\nKane CLI: https://www.testmuai.com/kane-cli/ · A TestMu AI account is free, with 1,000 credits for 7 days.\n`;

// ---------- HTML ----------
const color = score === null ? "#6b7280" : score >= 80 ? "#15803d" : score >= 60 ? "#b45309" : "#b91c1c";
const pill = (l) => { const m = { passed: "#15803d", flaky: "#b45309", "site issue": "#b91c1c", "test problem": "#6b7280", unclear: "#6b7280", "not run": "#9ca3af" }; return `<span class="pill" style="background:${m[l]}">${esc(l)}</span>`; };
const evH = (c) => c.evidence ? (/^https?:\/\//.test(c.evidence) ? `<a href="${esc(c.evidence)}">evidence</a>` : `<code>${esc(c.evidence)}</code>`) : "";
const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
let html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Test Coverage Teardown: ${esc(host)}</title><style>
body{font:15px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#111827;margin:0;background:#f9fafb}
main{max-width:920px;margin:0 auto;padding:32px 20px 64px}h1{font-size:26px;margin:0 0 4px}h2{font-size:19px;margin:36px 0 10px}h3{font-size:16px;margin:18px 0 6px}
.meta{color:#6b7280;font-size:13px}.top{display:flex;gap:24px;align-items:center;background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:22px;margin:20px 0}
.score{font-size:54px;font-weight:700;line-height:1;white-space:nowrap;color:${color}}.top>div:first-child{flex:none}.score small{font-size:18px;color:#6b7280;font-weight:500}.grade{font-size:14px;color:#6b7280;margin-top:6px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:14px 0}.stat{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:12px}.stat b{display:block;font-size:22px}.stat span{color:#6b7280;font-size:12px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;font-size:14px}th,td{text-align:left;padding:9px 12px;border-bottom:1px solid #f1f5f9;vertical-align:top}th{background:#f3f4f6;font-weight:600}
.pill{color:#fff;border-radius:999px;padding:2px 9px;font-size:12px;white-space:nowrap}.issue{background:#fff;border:1px solid #fecaca;border-left:4px solid #b91c1c;border-radius:10px;padding:14px 16px;margin:10px 0}
.note{color:#6b7280;font-size:13px}code{background:#f3f4f6;padding:1px 5px;border-radius:4px;font-size:12px;word-break:break-all}a{color:#1d4ed8}ul{padding-left:20px}
</style></head><body><main>
<h1>Test Coverage Teardown: ${esc(host)}</h1><div class="meta">${esc(r.url)} · ${esc(date)} · planned and run with Kane CLI</div>
<div class="top"><div><div class="score">${score === null ? "n/a" : score}<small> / 100</small></div><div class="grade">Grade ${grade}</div></div><div><b>${esc(headline)}</b><div class="note">The score covers the flows Kane planned from the pages that were read. It is not a score for the whole site.</div></div></div>
<div class="stats">${stat(planned, "cases planned")}${stat(ran, "run in a real browser")}${stat(passed, "passed first time")}${stat(flaky, "flaky")}${stat(issues, "site issues confirmed")}${stat(testProblems + unclear, "tests needing repair")}${stat(notRun, "not run")}</div>
<h2>How the score is worked out</h2><ul><li>Flow health, 70 points: ${pct(health)} of the ${verdicts} flows with a clear verdict are healthy (a flaky flow counts half). <b>${healthPts.toFixed(1)}</b></li><li>Coverage, 30 points: a clear verdict on ${verdicts} of ${planned} planned cases. <b>${coveragePts.toFixed(1)}</b></li><li>Confirmed site issues: minus 5 each, at most 20. <b>minus ${penalty}</b></li></ul>`;
if (issues) { html += `<h2>Site issues confirmed by Kane</h2>`; for (const c of list("site issue")) html += `<div class="issue"><h3 style="margin-top:0">${esc(c.bug_title || c.title)}</h3><div class="note">Case: ${esc(c.title)}</div><p>${esc(c.reason)}</p>${c.fix ? `<p><b>Kane's suggested fix:</b> ${esc(c.fix)}</p>` : ""}${c.proof ? `<p><b>Evidence Kane recorded:</b> <code>${esc(c.proof)}</code></p>` : ""}${evH(c)}</div>`; }
if (flaky) { html += `<h2>Flaky flows</h2><p class="note">Failed once, then passed on the second run.</p><table><tr><th>Case</th><th>Kane's reason for the first failure</th><th></th></tr>${list("flaky").map((c) => `<tr><td>${esc(c.title)}</td><td>${esc(c.reason)}</td><td>${evH(c)}</td></tr>`).join("")}</table>`; }
html += `<h2>Coverage by scenario</h2><table><tr><th>Scenario</th><th>Cases</th><th>Passed</th><th>Flaky</th><th>Site issues</th><th>Needs repair or unclear</th><th>Not run</th></tr>${byScenario.map((b) => `<tr><td>${esc(b.s)}</td><td>${b.total}</td><td>${b.passed}</td><td>${b.flaky}</td><td>${b.issues}</td><td>${b.other}</td><td>${b.notRun}</td></tr>`).join("")}</table>`;
html += `<h2>Every case</h2><table><tr><th>Scenario</th><th>Case</th><th>Type</th><th>Result</th><th></th></tr>${cases.map((c) => `<tr><td>${esc(c.scenario)}</td><td>${esc(c.title)}${c.label === "not run" && c.not_run_reason ? `<div class="note">${esc(c.not_run_reason)}</div>` : ""}</td><td>${esc(c.type)}</td><td>${pill(c.label)}</td><td>${evH(c)}</td></tr>`).join("")}</table>`;
if (testProblems + unclear) html += `<h2>Kane's tests that need repair</h2><p class="note">Kane says these failures come from its own generated test, not from the site. They do not count against the score.</p><table><tr><th>Case</th><th>Result</th><th>Kane's reason</th></tr>${[...list("test problem"), ...list("unclear")].map((c) => `<tr><td>${esc(c.title)}</td><td>${pill(c.label)}</td><td>${esc(c.reason)}</td></tr>`).join("")}</table>`;
html += `<h2>Limits</h2><ul><li>Kane planned from the pages that were read, so flows deeper in the app may be missing.</li><li>${ran} of ${planned} planned cases were run.</li><li>Nothing that writes data was run on a site that is not the user's.</li><li>"Flaky" means failed once and passed once. Two runs are a small sample.</li></ul>
<h2>Run this on your own app</h2><p><a href="https://www.testmuai.com/kane-cli/">Kane CLI</a> plans and runs these tests from one URL. A TestMu AI account is free, with 1,000 credits for 7 days.${creditTotal ? ` This teardown used ${Math.round(creditTotal)} credits.` : ""}</p></main></body></html>`;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "report.md"), md);
fs.writeFileSync(path.join(outDir, "report.html"), html);
console.log(JSON.stringify({ score, grade, headline, planned, ran, passed, flaky, site_issues: issues, test_problems: testProblems, unclear, not_run: notRun, credits: creditTotal ? Math.round(creditTotal) : null,
  points: { flow_health: +healthPts.toFixed(1), coverage: +coveragePts.toFixed(1), penalty: -penalty }, files: [path.join(outDir, "report.md"), path.join(outDir, "report.html")] }, null, 1));
