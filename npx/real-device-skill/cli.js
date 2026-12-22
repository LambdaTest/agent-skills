#!/usr/bin/env node
import { run } from "./lib/installer.js";

process.exitCode = run({
  pkg: "@testmuai/real-device-skill",
  title: "TestMu AI Real Device skill",
  root: new URL("./", import.meta.url),
  next: "Next: export your TestMu AI credentials (https://accounts.lambdatest.com/security) in the shell your agent runs in:\n  export LT_USERNAME=<username>\n  export LT_ACCESS_KEY=<access key>\nThen ask your agent: \"Run my tests on TestMu AI real devices\".\nNo app or tests yet? Ask: \"Try a TestMu AI sample on a real device\".\nOptional, for failure triage by test ID: connect the TestMu AI MCP server (https://mcp.lambdatest.com/mcp).\n  Claude Code: claude mcp add --transport http testmu-ai https://mcp.lambdatest.com/mcp",
});
