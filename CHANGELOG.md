# Changelog

[Project](README.md) · [Roadmap](ROADMAP.md) · [Full commit history](https://github.com/dubiousvibecoder/JiggleLab/commits/main/)

## Unreleased

- Updated the [HD athlete](GUIDE.md#hd-athlete-and-graphics) with a new face sculpt, makeup, loose hair strands, earrings, relaxed hands and a graphite training suit. Download the updated 4.75 MB pack once.
- Full body now restores the chosen model from local storage where available. Switching to standard is remembered separately for each comparison view.
- Added [adaptive quality and frame timings](GUIDE.md#frame-rate-and-quality) to all four views. Wide shots can use a smaller mesh while charts track the same reference points.
- Accelerated surface deformation and normals with embedded WebAssembly. Added optional WebGPU smoothing to the shape-editing worker and retained WebGL 2 rendering and JavaScript fallbacks.
- Refined HD eyes, skin, hair and training suit details. High now smooths the athlete silhouette on demand.
- Rebalanced the Neutral studio lights and added a directional floor shadow. The HD suit now casts shadows with its animated proportions.

## 2026-12-21

- Added the optional [HD athlete and neutral studio](GUIDE.md#hd-athlete-and-graphics), a fixed training suit, animated hair and blinking. The pack supports offline caching or local import.
- Added Auto, Performance and High rendering modes with live FPS and resolution. Instanced repeated props, reused garment colors and skipped hidden model updates in HD.

## 2026-12-20

### Body dynamics, appearance and scenes

- Added coupled muscle and fat motion, thigh and seat compression, and secondary motion of the abdomen, thighs and calves. See the [trajectory comparison](MOTION.md#layer-motion-comparison).
- Added five builds, face and hair controls, posture, Portrait framing and local character files in [Full body](GUIDE.md#full-body-and-studio-lighting).
- Added a photo studio, gym and loft, a live mirror, physically based materials, skin light wrap, optional soft shadows, ambient occlusion and focus controls.

### Character and animation

- Added [Full body](GUIDE.md#full-body-and-studio-lighting) with sportswear, articulated arms, breathing, adjustable proportions, studio lights and soft ground shadows.
- Added [Pose studio](GUIDE.md#pose-studio) with draggable wrists and ankles, saved poses and a 10-second keyframe timeline.
- Added an adjustable treadmill, 0.05× playback and [A/B comparison with local video export](GUIDE.md#compare-and-export). Each model has its own controls. Optional sync follows A’s motion.

### Movement and contact

- Made **Walk · heels** the startup gait. **Walk · flat** preserves the earlier gait for legacy links. Added adjustable heels, shoes, ankle-length jeans and leggings.
- Retimed heel strike, push-off and leg recovery against [recorded joint trajectories](MOTION.md#joint-trajectory-comparison). Added a joint overlay, moving stair treads, reverse lunges, planted feet in Sit and a hip hinge in Squats.
- Reshaped the hips, lower back and thigh fold. Adjusted pelvic roll, regional tissue response and contact. Documented [walking marker rotation and timing](MOTION.md#hip-motion).

## 2026-12-19

- Added [Codex Cloud setup](DEVELOPMENT.md), [agent instructions](AGENTS.md), [architecture](ARCHITECTURE.md), [physics notes](PHYSICS.md) and a [roadmap](ROADMAP.md).
- Added automated tests, packaging checks and Chrome smoke tests to GitHub Actions. Added a local preview server for the hosted edition.
- Normalized line endings before generating the offline cache version for consistent Windows and Linux builds.
- Added **Butt** and **Breasts & Butt** modes, hip motion, lower garments and simultaneous hand contact. [ef28cc2](https://github.com/dubiousvibecoder/JiggleLab/commit/ef28cc2)
- Tuned walking, running and squats. Made Brazilian the default hip shape and kept Classic available. [61d4d71](https://github.com/dubiousvibecoder/JiggleLab/commit/61d4d71)
- Documented the remaining limits of glute realism. [220c0f3](https://github.com/dubiousvibecoder/JiggleLab/commit/220c0f3)

## 2026-12-18

- Published the initial browser simulator with soft tissue, garment interaction and a portable HTML build. [94c934c](https://github.com/dubiousvibecoder/JiggleLab/commit/94c934c)
- Added the live demo, visual guide, social previews, app icons and an installable PWA with a versioned offline cache. [8322e04](https://github.com/dubiousvibecoder/JiggleLab/commit/8322e04)
- Added interactive clasps, independent straps, peelable patches, freely hanging straps, opening panels and cloth self-contact. [4f49886](https://github.com/dubiousvibecoder/JiggleLab/commit/4f49886)
- Added opt-in phone motion controls and shareable settings links. [171dc12](https://github.com/dubiousvibecoder/JiggleLab/commit/171dc12)
