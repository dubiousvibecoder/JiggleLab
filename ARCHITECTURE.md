# JiggleLab architecture

[Development](DEVELOPMENT.md) · [Solver notes](PHYSICS.md) · [User guide](GUIDE.md)

JiggleLab is a static application. The browser owns simulation state, rendering, input, presets and replay. The hosted version adds installation and offline caching. No application backend or database is involved.

## From input to a frame

```mermaid
flowchart TD
    UI[Settings, presets and shared URL] --> Main[main.js]
    Input[Pointer, hand and phone input] --> Main
    Main --> Pose[Motion and pose]
    Pose --> Frames[Torso and pelvis acceleration]
    Frames --> Tissue[Active tissue pairs]
    Tissue --> Markers[Chart, motion paths and recording]
    Tissue --> Surface[Skin interpolation]
    Surface --> Clothes[Cloth contact and rendering]
    Clothes --> WebGL[Three.js scene]
    Main -->|Shape edits| Worker[Resize worker]
    Worker -->|Geometry and bindings| Surface
```

[main.js](src/main.js) owns the mutable settings object, active bodies, clock, samples and recording. Each animation frame accumulates playback time and consumes fixed-size physics steps. Each step applies contacts, advances the pose, updates local accelerations, steps the active tissue pairs and samples the markers. [studio.js](src/studio.js) updates visible geometry, advances cloth over the elapsed simulation time and draws the scene.

| Area | Tissue state | Scene behavior |
| --- | --- | --- |
| Breasts | `state.bodies` | Original torso and upper wardrobe. |
| Breasts & Butt | Both arrays | Upper mesh cropped at the waist, lower surface blended into the torso. The pelvis is a child of the torso. |
| Butt | `state.lower` | Upper mesh hidden and chest stepping skipped. Default view faces the back. |

Each pair is ordered by side `[-1, +1]`. The chart displays the model's left side first. For picking, use the hit object's frame. A hand on the hips must move with the pelvis while the torso rotates.

## Where changes belong

| Change | Start with | Follow through |
| --- | --- | --- |
| Slider, default, preset | [settings.js](src/settings.js), [ui.js](src/ui.js) | [share.js](src/share.js), recording and rebuild logic in main, responsive CSS. |
| Sensor or movement | [gyro.js](src/gyro.js), [motion.js](src/motion.js), [hips.js](src/hips.js) | Frame sampling, pose replay, marker measurements. |
| Soft tissue or anatomy | [physics.js](src/physics.js), [sculpt.js](src/sculpt.js), [hips.js](src/hips.js) | [resize.js](src/resize.js), shader uniforms and contact surfaces. |
| Touch, grip or camera | [control.js](src/control.js), [hand.js](src/hand.js) | Studio hit tests, contact forces, pinning and replay. |
| Garment or pattern | [wardrobe.js](src/wardrobe.js), [patterns.js](src/patterns.js), [layers.js](src/layers.js), [lowerCloth.js](src/lowerCloth.js) | [fabric.js](src/fabric.js), [skirt.js](src/skirt.js), [fasteners.js](src/fasteners.js), [removal.js](src/removal.js). |
| Folds or clipping | [drape.js](src/drape.js), [contact.js](src/contact.js), [selfContact.js](src/selfContact.js) | [clothNormals.js](src/clothNormals.js), rendering and garment replay. |
| Layout or install | [index.html](src/index.html), [style.css](src/style.css), [mobile.css](src/mobile.css) | [pwa.js](src/pwa.js), [sw.js](src/sw.js), [icons](src/icons/). |

## Shape updates

The physics lattice and visible surface have different resolutions. Surface nets extract the skin from an implicit field. Bindings map nearby lattice displacements onto each moving vertex. The renderer can update the skin without extracting the entire surface every frame.

The build embeds the resize worker as source text. During a slider drag, the main thread coalesces edits, submits one outstanding job and discards stale replies after a rebuild. The worker returns mesh arrays, bindings and settled positions. A compatible replacement can retain displacement and velocity. The synchronous fallback remains important for browsers that block Blob workers.

## State and privacy

- **Presets** use the browser's `jigglelab.presets` local storage key with a legacy `forma.presets` fallback.
- **Share links** encode settings that differ from defaults in a `#jl=1` fragment. The parser validates ranges, step alignment, choices and compatible garment states. Changing a default also changes old links that omitted that field. Test this explicitly. Anyone who receives a link can read its settings.
- **Recording** stores one in-memory clip of up to 30 seconds, including tissue positions, pose, fabric and contacts. Replay temporarily replaces the live view and restores the saved state on exit. Changing topology invalidates the clip.
- **Phone motion** requires an explicit action. Leaving the sensor mode or hiding the page stops listeners. New sessions need their own permission and calibration flow.

## Build and delivery

[build.mjs](build.mjs) uses esbuild for the worker and application, embeds fonts, licenses and CSS, then produces two editions.

| Output | Purpose |
| --- | --- |
| [JiggleLab.html](JiggleLab.html) | Portable, single-file edition with an inline favicon. No install script or service worker registration. |
| [dist/](dist/) | Static Pages site containing the web edition, manifest, icons, social image and worker. The worker versions its cache using the page, worker source and icon assets. |
| [Trajectories.html](Trajectories.html) | Separate, checked-in analysis report. The normal app build does not regenerate this file. |

After the first successful installation, the worker serves the app shell and icon assets from the versioned cache. Query strings and fragments are excluded from navigation matching so shared configurations still open offline. The application reads the original fragment. See [DEVELOPMENT.md](DEVELOPMENT.md) for preview, CI and deployment.
