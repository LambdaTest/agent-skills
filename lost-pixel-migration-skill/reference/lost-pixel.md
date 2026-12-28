# Lost Pixel to SmartUI mapping

Source: Lost Pixel v3.22.0 source (`src/config.ts`, `src/crawler/`), `@lambdatest/smartui-cli` 4.1.94 and `@lambdatest/smartui-storybook` 1.5.0. SmartUI details: [smartui-target.md](smartui-target.md).

## 1. Fingerprints

`lost-pixel`, `lostpixel.config.{ts,js,cjs,mjs}`, `.lostpixel/`, `parameters.lostpixel`, `storybookShots`, `ladleShots`, `histoireShots`, `pageShots`, `customShots`, `LOST_PIXEL_`, `lost-pixel/lost-pixel@`, `lostpixel/lost-pixel`.

With no shot mode in the config, Lost Pixel defaults to `storybookShots` on `storybook-static`.

Other defaults: `browser` chromium, `waitBeforeScreenshot` 1000 ms, `threshold` 0. With no `breakpoints`, take the width from the images in `.lostpixel/baseline/`.

This mapping is for v3.22.0. Check the installed version first: older ones ignore some options (2.17.0 has no `breakpoints`). Tell the user about any option that had no effect before you map it.

## 2. Shot modes

| Lost Pixel | SmartUI |
|---|---|
| `storybookShots` | `@lambdatest/smartui-storybook`: `npx smartui storybook <dir or url> --config .smartui-storybook.json` |
| `pageShots` | `@lambdatest/smartui-cli`: `npx smartui capture urls.json --config .smartui.json` |
| `ladleShots` | `smartui capture`; list the stories with the script below |
| `histoireShots` | `smartui capture`; list the variants with the script below |
| `customShots` | `npx smartui upload <dir> --ignoreResolutions`, or `smartuiSnapshot` in the test under `smartui exec` |

`.smartui-storybook.json`:
```json
{ "storybook": { "browsers": ["chrome"], "viewports": [[375], [1280]], "waitForTimeout": 1000 } }
```

Storybook 6.x needs `features: { buildStoriesJson: true }` in `.storybook/main.js`, unless `storyStoreV7` is already on. Without it the build has no `stories.json` and the CLI finds no stories.

Per-story `parameters.lostpixel.breakpoints` and `waitBeforeScreenshot` become `customViewports` inside the `storybook` block:
```json
"customViewports": [
  { "stories": ["^Example/Button: Primary$"], "styles": { "width": 500 }, "waitForTimeout": 3000 }
]
```
- `stories` takes case-insensitive regular expressions matched against the screenshot name, `<title>: <story name>`. Anchor them: a bare `Primary` also matches every other story with "primary" in its name. Story ids do not match.
- Every entry needs `styles.width`, even when only the wait differs; the renderer skips entries without it. Use one entry per width.
- An entry's `waitForTimeout` applies only to that entry's width; the main `viewports` keep the global wait. For a story that only needs a longer wait, add an entry per main width. This adds no duplicate screenshots, but check the first build: if the story is captured too early, raise the global `waitForTimeout`.
- These viewports are added to the main `viewports`; Lost Pixel's per-story breakpoints replace the global ones. Tell the user to expect extra screenshots.
- The `{ browser, viewport }` form of `customViewports` is for `.smartui.json` only.

`.smartui.json`:
```json
{ "web": { "browsers": ["chrome"], "viewports": [[375], [1280]] }, "waitForTimeout": 1000 }
```

`urls.json`:
```json
[
  {
    "name": "pricing",
    "url": "http://localhost:3000/pricing",
    "execute": { "beforeSnapshot": "document.querySelectorAll('.live-price').forEach(e => e.style.visibility = 'hidden')" }
  }
]
```
The app must be running. Capture opens pages from the machine it runs on, so localhost works.

Ladle and Histoire: do not list stories by hand. Lost Pixel reads them from `/meta.json` (Ladle) and `/histoire.json` (Histoire), and [stories-to-urls.mjs](../scripts/stories-to-urls.mjs) does the same. Copy it into the repo and run it before each capture, with the tool serving:
```bash
node stories-to-urls.mjs ladle http://localhost:61000 > urls.json
```
It leaves out Ladle stories with `lostpixel.disable` and keeps their `waitBeforeScreenshot`. Apply `filterShot`, masks and per-story breakpoints yourself.

## 3. Options

| Lost Pixel | SmartUI |
|---|---|
| `breakpoints` (top level, mode or page) | `viewports: [[375], [1280]]`; the most specific level wins in Lost Pixel. `urls.json` has no viewport key, so pages with their own breakpoints need a second config and run |
| `browser` | `chromium` -> `chrome`, `webkit` -> `safari`, `firefox` -> `firefox` |
| `waitBeforeScreenshot` | `waitForTimeout` in ms (config, or per entry in `urls.json`) |
| `waitForSelector` | none; use `waitForTimeout` or wait in the Playwright test |
| `mask: [{ selector }]` | capture: hide it in `execute.beforeSnapshot`; SDK: `ignoreDOM: { cssSelector: [...] }`; Storybook: gap |
| `threshold` below 1 (fraction) | SDK: `approvalThreshold` in percent (`0.01` -> `1`); other modes: project comparison settings |
| `threshold` of 1 or more (pixels) | gap; ask for a percentage |
| `parameters.lostpixel.threshold` | gap; SmartUI has no per-story threshold for Storybook, Ladle or Histoire |
| `filterShot`, `parameters.lostpixel.disable` | Storybook `include` / `exclude` patterns (`id:`, `title:`, `path:`, `name:`), for example `"exclude": ["id:/^example-button--large$/"]` |
| `beforeScreenshot` | capture: `execute.beforeSnapshot`; Storybook: `play` function |
| `pagesJsonUrl` | script that writes `urls.json` before the capture |
| `shotConcurrency` | `--parallel` on `smartui capture` |
| `failOnDifference` | Storybook: `--fail-on unreviewed` (exit 4); others: `--fetch-results results.json` and a script |
| `lost-pixel update` | approve in the SmartUI dashboard |
| `apiKey`, `lostPixelProjectId` | `PROJECT_TOKEN`, `LT_USERNAME`, `LT_ACCESS_KEY` |

## 4. Baselines

- Custom shots, OSS mode: baselines carry over. In a new project, upload the old folder first, then the current screenshots. File names must match.
  ```bash
  npx smartui upload .lostpixel/baseline --ignoreResolutions --buildName "lost-pixel-baseline"
  npx smartui upload ./screenshots --ignoreResolutions --buildName "first-compare"
  ```
  `--ignoreResolutions` matches on name alone, so an image whose height changed is still compared. Use it on every upload in the project, including the baseline.
- If `.lostpixel/baseline/` also holds story or page shots, upload only the custom ones.
- Lost Pixel reads only the `.png` files at the top level of `currentShotsPath`. `smartui upload` also reads subfolders and other image types. Add `--files png`, and `--ignoreDir <a,b>` for each subfolder, to both uploads.
- Stories and pages: start a new baseline from the main branch. SmartUI renders and names these screenshots itself, so old images do not match.
- Platform mode keeps no baselines in the repo.

## 5. Gaps

List each one that applies and ask the user what to do.
- Storybook masks: add ignore regions in the dashboard, or make the story render fixed data.
- `elementLocator` on stories: use a Playwright test with the SDK `element` option.
- Per-story `threshold`: use the project comparison settings, or move that story to a Playwright test with the SDK `approvalThreshold`.
- `extraShots` and `args`: write each variation as its own story.
- More than 5 breakpoints, or widths under 320.
- `flakynessRetries`, `compareEngine`, `shotNameGenerator`: no equivalent.

## 6. CI notes

- In CI, pass the built folder: `npx smartui storybook ./storybook-static`. It needs no running Storybook and only `PROJECT_TOKEN`. A URL such as `http://localhost:6006` suits local runs.
- Use Node 20.3 or later. Storybook 6 on webpack 4 then needs `NODE_OPTIONS=--openssl-legacy-provider` for `build-storybook`.
- The Storybook CLI refuses a second build for the same commit and branch (exit 3), so re-running a job fails. Add `--force-rebuild` to the CI command if jobs are re-run.
- The first build in a project becomes its baseline. Run it on the main branch before enabling the step for other branches.
