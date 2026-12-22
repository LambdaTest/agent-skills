# @testmuai/real-device-skill

Installs the TestMu AI real-device skill, so your AI coding agent can run your existing Appium, Espresso, XCUITest, Flutter, Maestro and mobile web tests on real Android and iOS devices, step by step.

```bash
npx @testmuai/real-device-skill             # install or update
npx @testmuai/real-device-skill uninstall   # remove
```

It installs the `real-device-skill` skill into the agents it finds on your machine: Claude Code (`~/.claude/skills`), and Codex CLI and Gemini CLI (`~/.agents/skills`). It only replaces or removes folders it installed itself; add `--force` to override.

It copies instructions and a few small Node.js scripts only. Your agent then needs your TestMu AI credentials in `LT_USERNAME` and `LT_ACCESS_KEY` (https://accounts.lambdatest.com/security). The TestMu AI MCP server (`https://mcp.lambdatest.com/mcp`) is optional and helps with failure triage.

No app or tests yet? Ask your agent to "try a TestMu AI sample": it clones an official sample in Java, Python or JavaScript and runs one test, after one yes from you.

Skill source: https://github.com/LambdaTest/agent-skills/tree/main/real-device-skill

Requires Node.js 18 or higher. License: MIT.
