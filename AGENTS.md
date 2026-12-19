# Working on JiggleLab

JiggleLab is an offline-capable Three.js simulator for stylized adult anatomy and clothing. Keep the interface and project documentation in English. Reply to the person requesting the change in their language.

## Start here

- Check `git status -sb`. Keep unrelated work intact. Work from the repository root.
- Read [DEVELOPMENT.md](DEVELOPMENT.md) for Cloud setup and checks. [ARCHITECTURE.md](ARCHITECTURE.md) maps features to modules. Consult [PHYSICS.md](PHYSICS.md) and [MOTION.md](MOTION.md) for dynamics or measurements.
- Use [GUIDE.md](GUIDE.md) for current controls. [ROADMAP.md](ROADMAP.md) contains ideas, not requirements for every task.
- Use Node.js 24 and npm with the committed lockfile. Run `npm ci` in a fresh checkout or after the lockfile changes. Ordinary development needs no API tokens or Cloudflare credentials.

## Preserve existing behavior

- Start in **Breasts** with censorship enabled. Keep **Breasts & Butt** and **Butt** selectable. The two hip bodies share controls and have independent simulation state. Keep Brazilian as the hip default and Classic available as a preset unless the request changes these choices.
- Support mouse and touch, narrow portrait and landscape layouts, keyboard controls and offline use. Ask for phone sensor access only after a user action. Keep sensor readings, permissions and recordings local.
- For settings changes, check defaults, range steps, UI binding, preset restoration, replay and link parsing together. Maintain older `#jl=1` links. Never use a link to disable censorship.
- Change source in `src/` or the build script. Generate `JiggleLab.html` and `dist/` with `npm run build`. Keep both editions self-contained at runtime. Do not edit generated files by hand or add a runtime CDN dependency.
- Preserve the fixed simulation step and model-local units. Target 60 FPS on the reference RTX 4060 laptop. Report the actual hardware or emulation used when discussing performance. Do not treat headless CI timing as a GPU benchmark.

## Verify and hand off

1. Add regression coverage for changed behavior in `test/`. Run `npm run check` for code and build changes. This rebuilds the checked-in outputs. Include the affected outputs in the same change.
2. For UI, rendering, install or offline changes, run `npm run test:browser` after building when Chrome is available. If a dependency or browser is unavailable, report what was skipped and check the corresponding CI result when available.
3. For physics work, capture before and after results with `node tools/measure.mjs` or `node tools/measure-hips.mjs`. Match the preset, cadence, frame of reference and units. Compare the trajectory as well as the range. Keep raw measurements and scratch files under ignored `.research/`.
4. Update affected guides and add a concise changelog entry for user-visible changes. Preserve data attribution. Run `git diff --check` and inspect the changed file list.
5. Summarize the visible result, checks and remaining limitations. Use a draft PR for review when requested. Publish to `main` only when authorized. A push there can update the live site.
