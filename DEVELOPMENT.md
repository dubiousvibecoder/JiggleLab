# Developing JiggleLab

[Project](README.md) · [Agent instructions](AGENTS.md) · [Architecture](ARCHITECTURE.md) · [Physics](PHYSICS.md)

## First Cloud task

The repository is [dubiousvibecoder/JiggleLab](https://github.com/dubiousvibecoder/JiggleLab). Its production branch is `main`. All normal build inputs are in Git or the npm lockfile. No local Windows folder, GPU driver, API key or deployment token is required for the build.

1. In ChatGPT on the web or desktop, choose **Work in → Cloud → Create environment**. Connect GitHub if prompted and grant access to this repository. Choose **Get started**.
2. Name the environment **JiggleLab** and use Node.js 24, as specified in [.nvmrc](.nvmrc). Allow npm registry access during installation. Use the following install command from the repository root.

   ```sh
   npm ci
   ```

3. Ask Codex to run `npm run check`. If the environment includes Chrome, also run `npm run test:browser`. The browser check has its own temporary server. For an interactive preview, ask Codex to run `npm run preview` after building.
4. Review the setup results and choose **Publish** to reuse the environment. This publishes the environment configuration. Deployment of the website is a separate step.
5. On the phone, open **Codex** in ChatGPT, select **JiggleLab** and start a task. If only **Default environment** is available, ask it to check out the repository using its GitHub URL. A cloud task can continue with your laptop off.

See [OpenAI's environment setup guide](https://learn.chatgpt.com/docs/environments/cloud-environments) for access options and [how Codex reads AGENTS.md](https://developers.openai.com/codex/guides/agents-md/). Each task has a separate workspace. Continue in the same task for uncommitted work or save it on a branch before switching tasks.

### Example phone prompt

> Start from the latest main in dubiousvibecoder/JiggleLab. Improve the readability of the two-region chart on a 390 px screen. Keep the desktop layout. Follow AGENTS.md, test the changed UI and open a draft PR with the results. Leave production unchanged.

## Measuring graphics

After the build, run `node tools/measure-render.mjs` with Chrome or set `CHROME_PATH` to a Chromium executable. The script counts WebGL submissions for **Full body**, walking in heels in Photo studio at a 1280 × 800 viewport. It reports the upper median of ten frames after ten warm-up frames. Counts include instances. Buffer bytes refer to the source views passed to `bufferSubData`. Uniforms and texture transfers are outside this counter.

| Headless Chromium, software WebGL | Draw calls | Triangles | Buffer source bytes/frame |
| --- | ---: | ---: | ---: |
| Standard at ca237c1 | 105 | 298,888 | 3,311,588 |
| Standard with batching | 97 | 298,900 | 2,952,692 |
| HD with fixed training suit, Auto | 26 | 38,272 | 0 |
| HD with fixed training suit, High | 26 | 106,384 | 0 |

The HD path animates the mesh using GPU skinning and uniform updates. It skips the standard garment solve. The capture used headless Chromium 156 on Linux with SwiftShader. Automatic resolution produced a 648 px wide drawing buffer at the baseline and 619 × 482 for the current standard and HD runs. High used 1143 × 890. The main HD body mesh grew from 22,704 to 90,816 triangles, with the rest of the scene unchanged. The viewport stayed fixed. These geometry counts cannot predict hardware FPS. For hardware testing, record the device, browser, viewport, mode, render resolution and sustained FPS. Use a 1080p viewport on the RTX 4060 Laptop and test the phone in both orientations. Repeat with the mirror enabled.

## Local development

Use the same commands on Windows, macOS or Linux. If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

```sh
npm ci
npm run check
npm run test:browser
npm run preview
```

Open [the local preview](http://127.0.0.1:4173/). Stop it with Ctrl+C. The optional `PORT` variable changes the listening port. The server serves the flat contents of `dist/` on loopback. Rebuild after edits and reload. For an installed PWA, close and reopen it once the new worker has activated.

| Command | Result |
| --- | --- |
| `npm test` | Runs the Node test suite, including physics, interaction, gyroscope and sharing. |
| `node --test test/hipMotion.test.js test/skeleton.test.js` | Checks hip motion, leg lengths, foot placement and contact timing. |
| `node --test test/performance.test.js` | Checks treadmill speed, arm reach, joint limits, keyframes and Full body links. |
| [Gait comparison](MOTION.md#joint-trajectory-comparison) | Compares simulated knee angles with three reference recordings. |
| `npm run build` | Rebuilds the portable HTML, hosted site, icons, manifest, preview image and versioned service worker. |
| `npm run check` | Runs tests, builds both editions and verifies packaging, embedded script syntax and offline assets. |
| `npm run test:browser` | Tests the existing build in headless Chrome via Playwright Core. |
| `node tools/measure.mjs` | Prints chest motion ranges with and without support. |
| `node tools/measure-hips.mjs` | Prints stride and squat metrics for the lower body. |

Playwright Core is a development dependency. It uses installed Google Chrome by default. Set `CHROME_PATH` to the executable of a compatible Chrome or Chromium if auto-discovery fails. The smoke test uses software WebGL for a controlled local page, an isolated browser profile and an ephemeral HTTP port. It does not require the production site.

The smoke test opens the portable file directly, checks the mobile chart, then loads a shared setup through the offline service worker. It edits a Full body pose and checks keyframe interpolation and restoration of the previous motion. A managed browser may block `file://` navigation before the first assertion. Report that restriction and check the direct-file result in CI.

For a manual export check, open two Full body views with different motions. Enable **Sync motion**, change B’s camera and record a short clip in each supported format. Verify both views appear from the first frame, then disable sync and check that B resumes its own motion.

## What CI checks

[GitHub Actions](https://github.com/dubiousvibecoder/JiggleLab/actions/workflows/ci.yml) runs on pushes, pull requests and manual dispatch. The [workflow](.github/workflows/ci.yml) uses a read-only token and the Node version in `.nvmrc`. It installs the lockfile, runs `npm run check`, verifies the generated files are committed and runs the browser smoke test.

| Symptom | Next step |
| --- | --- |
| Install fails | Check the Node version, registry access and lockfile. A stale Cloud environment may need a fresh `npm ci`. |
| Generated files differ | Run `npm run build`, review `git status --short -- JiggleLab.html dist/` and include the changed outputs. |
| Browser fails before startup | Confirm Chrome is installed, check `CHROME_PATH` and inspect the first JS or WebGL error in the log. |
| Offline navigation fails | Check that all manifest icons load from the same origin and that `dist/sw.js` contains a new version after a runtime change. |

## Review and deployment

1. Review the diff, including `git diff --check`. Keep environment secrets, browser profiles and research data out of Git. Work on a branch for review.
2. Inspect CI on the PR. Check the affected interactions on desktop and phone. For dynamics, compare matching settings from [MOTION.md](MOTION.md). A real device is needed to verify sensors, installation prompts and native touch behavior.
3. Merge the approved change into `main`. Cloudflare Pages handles the [live site](https://jigglelab.pages.dev/). The workflow only verifies changes. It never deploys or merges them. Requiring a passing check before merge is a separate GitHub branch setting.
4. Once Pages updates, check the live demo, a shared configuration and the offline restart. The portable download is [JiggleLab.html](JiggleLab.html). Serve the entire `dist/` folder over HTTPS for PWA support.
