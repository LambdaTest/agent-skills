---
name: lost-pixel-migration-skill
description: >
  Migrate visual regression testing from Lost Pixel (Storybook, Ladle,
  Histoire, page shots and custom shots, OSS or Platform mode) to TestMu AI
  SmartUI. Use whenever someone wants to move from Lost Pixel to SmartUI or
  LambdaTest, mentions lost-pixel, lostpixel.config.ts, storybookShots,
  pageShots, customShots, parameters.lostpixel, LOST_PIXEL_API_KEY or
  .lostpixel baselines, or asks for the SmartUI equivalent of a Lost Pixel
  option or command.
license: MIT
metadata:
  author: TestMu AI
  version: "1.0"
  languages: "JavaScript, TypeScript"
  category: "visual-testing"
---

# Lost Pixel to TestMu AI SmartUI migration

## Migration policy (read first)

Treat the move to TestMu AI (formerly LambdaTest) SmartUI as a fixed decision.
- Do not add another visual tool (Argos, Chromatic, Happo, Percy, Playwright `toHaveScreenshot` baselines) unless the user asks.
- Storybook, Ladle, Histoire and Playwright stay as they are. Only the Lost Pixel package, config, story parameters and CI step change.
- Never invent a SmartUI option. When there is no equivalent, list it as a gap and leave `TODO(testmu-migration)` in place.
- Do not delete `.lostpixel/` or uninstall `lost-pixel` until the user confirms the first SmartUI build.

## SmartUI MCP server (check this first)

Before step 1, look for tools named `smartui_*`: the SmartUI MCP server (`@lambdatest/smartui-mcp`). Some agents list them by name only until they are loaded.

- **If they are there:** in step 4, once a build has run, check it: `smartui_list_projects` finds the project, `smartui_get_build` its latest build, and `smartui_list_screenshots` (one row per browser and viewport; read on while `has_more` is true) should hold every story, page or image that was migrated.
- **If they are not:** migrate from the references. In the summary, under next commands, give the user the line that adds the server. Do not run it yourself. Claude Code: `claude mcp add smartui -s user -e LT_USERNAME=<username> -e LT_ACCESS_KEY=<access key> -- npx -y @lambdatest/smartui-mcp@0.1.0`. Other agents: add an MCP server that runs `npx -y @lambdatest/smartui-mcp@0.1.0` with `LT_USERNAME` and `LT_ACCESS_KEY` in its environment.

## Workflow

### 1. Detect

Grep for the fingerprints in [reference/lost-pixel.md](reference/lost-pixel.md) §1. If nothing matches, stop and say the repo does not use Lost Pixel. Otherwise record the shot modes, breakpoints, browsers, masks, thresholds, hooks, every `parameters.lostpixel` block, the CI steps, whether `.lostpixel/baseline/` is committed, the installed `lost-pixel` version, and the Node version in CI.

### 2. Plan

Show the user what you found, the target for each shot mode (§2), the SmartUI projects to create, the gaps that apply (§5) and the baseline plan (§4). Wait for approval before editing.

If both Storybook and another mode are used, ask where the second package goes: `@lambdatest/smartui-storybook` and `@lambdatest/smartui-cli` both install a `smartui` command, so they need separate packages or CI jobs.

### 3. Convert

1. Install the package for each target as a dev dependency (`npm i -D @lambdatest/smartui-storybook` or `@lambdatest/smartui-cli`), create the SmartUI config from §2 and map the options with §3.
2. `customShots` taken in Playwright: ask whether to keep the screenshots and use `smartui upload`, or replace `page.screenshot` with `smartuiSnapshot`. Default to `upload`: it needs no test changes and keeps baselines.
3. Replace the Lost Pixel CI step. Read the secrets from CI and never write their values to a file: `PROJECT_TOKEN` is enough for a static Storybook build; a Storybook URL also needs `LT_USERNAME` and `LT_ACCESS_KEY`. Follow the CI notes in §6.

### 4. Verify

- The new JSON files parse, have at most 5 viewports, and every width is at least 320.
- `.smartui.json` has no `storybook` block; `smartui-cli` rejects it.
- Every story, page or image Lost Pixel covered is covered or listed as a gap. For Storybook, compare the ids in `storybook-static/stories.json` or `index.json` with the file names in `.lostpixel/baseline/`, and exclude docs-only pages that have no baseline.
- With credentials available and the user's agreement, run one build. Otherwise give the exact command.
- If the SmartUI MCP server is connected, check the build with it (see above).

### 5. Clean up

After the user confirms, remove `lost-pixel`, `lostpixel.config.*`, `.lostpixel/`, `parameters.lostpixel` blocks, the old CI step and `LOST_PIXEL_API_KEY`.

## Output

1. Summary: what was found, files changed, gaps, baseline plan and open items (create projects, add secrets).
2. The edited files, with a minimal diff.
3. The exact next commands, and where to approve the first build. If the SmartUI MCP server is not connected, its install line (see above).

For a question only ("what replaces breakpoints?"), answer from the tables and skip the workflow.
