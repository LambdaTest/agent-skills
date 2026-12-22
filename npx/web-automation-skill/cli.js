#!/usr/bin/env node
import { run } from "./lib/installer.js";

process.exitCode = run({
  pkg: "@testmuai/web-automation-skill",
  title: "TestMu AI Web Automation skill",
  root: new URL("./", import.meta.url),
  next: "Next: export your TestMu AI credentials (https://accounts.lambdatest.com/security) in the shell your agent runs in:\n  export LT_USERNAME=<username>\n  export LT_ACCESS_KEY=<access key>\nThen ask your agent: \"Run my web tests on the TestMu AI cloud\".\nNo tests yet? Ask: \"Try a TestMu AI web sample\".\nOptional, for failure triage and HyperExecute: connect the TestMu AI MCP server (https://mcp.lambdatest.com/mcp).\n  Claude Code: claude mcp add --transport http testmu-ai https://mcp.lambdatest.com/mcp",
});
