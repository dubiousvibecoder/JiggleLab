# Contributing to JiggleLab

For a reproducible bug report, start from **Reset settings** and list only the settings you changed. Include the browser, device, camera view and movement. For a cloth issue, name the garment, tool and drag direction. A short recording or screenshot helps.

## Local checks

1. Use Node.js 24 and run `npm ci` to install the locked dependencies. See [Development](DEVELOPMENT.md) for local and Codex Cloud setup.
2. Edit the modules in [src](src). For changes to the dynamics, add a regression case in [test](test) that measures the behavior you expect.
3. Run `npm run check` to test, build and verify packaging. Include changes to `JiggleLab.html` and `dist/` with the source. Avoid editing the bundles directly.
4. Run `npm run test:browser` with Chrome installed. Check the affected interaction with a mouse and at a narrow viewport. Mention which browsers or devices you actually used.

## Physics changes

Run `node tools/measure.mjs` before and after changing the solver. Include settings, axis, units and the marker being compared. Describe visible tradeoffs, especially changes to motion along other axes or at other time steps.

See [MOTION.md](MOTION.md) for the reference datasets and reproduction steps. Keep raw recordings, local measurements and scratch files in the ignored `.research/` directory. Preserve attribution and licensing for any derived data.

## Pull requests

Explain the user-visible change, how to reproduce it, and what you tested. For visual changes, include matching before and after views with the same garment, pose and camera. Keep unrelated formatting and dependency changes separate.
