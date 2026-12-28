# Lost Pixel to SmartUI mapping

Source: Lost Pixel v3.22.0 source (`src/config.ts`, `src/crawler/`), `@lambdatest/smartui-cli` 4.1.94 and `@lambdatest/smartui-storybook` 1.5.0. SmartUI details: [smartui-target.md](smartui-target.md).

## 1. Fingerprints

`lost-pixel`, `lostpixel.config.{ts,js,cjs,mjs}`, `.lostpixel/`, `parameters.lostpixel`, `storybookShots`, `ladleShots`, `histoireShots`, `pageShots`, `customShots`, `LOST_PIXEL_`, `lost-pixel/lost-pixel@`, `lostpixel/lost-pixel`.

With no shot mode in the config, Lost Pixel defaults to `storybookShots` on `storybook-static`.

## 2. Shot modes

| Lost Pixel | SmartUI |
|---|---|
| `storybookShots` | `@lambdatest/smartui-storybook`: `npx smartui storybook <dir or url> --config .smartui-storybook.json` |
| `pageShots` | `@lambdatest/smartui-cli`: `npx smartui capture urls.json --config .smartui.json` |
| `ladleShots` | `smartui capture`, one entry per story: `<ladleUrl>/?story=<id>&mode=preview` |
| `histoireShots` | `smartui capture`, one entry per variant: `<histoireUrl>/__sandbox.html?storyId=<id>&variantId=<id>` |
| `customShots` | `npx smartui upload <dir> --ignoreResolutions`, or `smartuiSnapshot` in the test under `smartui exec` |

`.smartui-storybook.json`:
```json
{ "storybook": { "browsers": ["chrome"], "viewports": [[375], [1280]], "waitForTimeout": 1000 } }
```

Per-story `parameters.lostpixel.breakpoints` and `waitBeforeScreenshot` become `customViewports` inside the `storybook` block:
```json
"customViewports": [
  { "stories": ["Primary"], "styles": { "width": 500 }, "waitForTimeout": 3000 }
]
```
- `stories` takes story names (`Primary`) or component titles (`Example/Button`). Story ids do not match.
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
| `filterShot`, `parameters.lostpixel.disable` | Storybook `include` / `exclude` patterns (`id:`, `title:`, `path:`, `name:`) |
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
- Stories and pages: start a new baseline from the main branch. SmartUI renders and names these screenshots itself, so old images do not match.
- Platform mode keeps no baselines in the repo.

## 5. Gaps

List each one that applies and ask the user what to do.
- Storybook masks: add ignore regions in the dashboard, or make the story render fixed data.
- `elementLocator` on stories: use a Playwright test with the SDK `element` option.
- `extraShots` and `args`: write each variation as its own story.
- More than 5 breakpoints, or widths under 320.
- `flakynessRetries`, `compareEngine`, `shotNameGenerator`: no equivalent.
