# @testmuai/web-automation-skill

Installs the TestMu AI web automation skill, so your AI coding agent can run your existing Selenium, Playwright, Cypress and WebdriverIO tests on the TestMu AI cloud browser grid quickly, with HyperExecute as an optional next step.

```bash
npx @testmuai/web-automation-skill             # install or update
npx @testmuai/web-automation-skill uninstall   # remove
```

It installs the `web-automation-skill` skill into the agents it finds on your machine: Claude Code (`~/.claude/skills`), and Codex CLI and Gemini CLI (`~/.agents/skills`). It only replaces or removes folders it installed itself; add `--force` to override.

It copies instructions and a few small Node.js scripts only. Your agent then needs your TestMu AI credentials in `LT_USERNAME` and `LT_ACCESS_KEY` (https://accounts.lambdatest.com/security). The TestMu AI MCP server (`https://mcp.lambdatest.com/mcp`) is optional and helps with failure triage.

No tests yet? Ask your agent to "try a TestMu AI sample": it clones an official sample in Java, Python or JavaScript and runs one test, after one yes from you.

Skill source: https://github.com/LambdaTest/agent-skills/tree/main/web-automation-skill

Requires Node.js 18 or higher. License: MIT.
