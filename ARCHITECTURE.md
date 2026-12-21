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
| Full body | Both arrays | Separate shoulder surface, articulated character and optional pose targets. |

Each pair is ordered by side `[-1, +1]`. The chart displays the model's left side first. For picking, use the hit object's frame. A hand on the hips must move with the pelvis while the torso rotates.

## Where changes belong

| Change | Start with | Follow through |
| --- | --- | --- |
| Slider, default, preset | [settings.js](src/settings.js), [ui.js](src/ui.js) | [share.js](src/share.js), recording and rebuild logic in main, responsive CSS. |
| Legs and shoes | [skeleton.js](src/skeleton.js), [footwear.js](src/footwear.js) | Foot targets in stage coordinates, pelvis-local skinning in [hips.js](src/hips.js), joint overlay and replay. |
| Sensor or movement | [gyro.js](src/gyro.js), [motion.js](src/motion.js), [hips.js](src/hips.js) | Frame sampling, pose replay, marker measurements. |
| Soft tissue or anatomy | [physics.js](src/physics.js), [sculpt.js](src/sculpt.js), [hips.js](src/hips.js) | [resize.js](src/resize.js), shader uniforms and contact surfaces. |
| Touch, grip or camera | [control.js](src/control.js), [hand.js](src/hand.js) | Studio hit tests, contact forces, pinning and replay. |
| Garment or pattern | [wardrobe.js](src/wardrobe.js), [patterns.js](src/patterns.js), [layers.js](src/layers.js), [lowerCloth.js](src/lowerCloth.js) | [fabric.js](src/fabric.js), [skirt.js](src/skirt.js), [fasteners.js](src/fasteners.js), [removal.js](src/removal.js). |
| Folds or clipping | [drape.js](src/drape.js), [contact.js](src/contact.js), [selfContact.js](src/selfContact.js) | [clothNormals.js](src/clothNormals.js), rendering and garment replay. |
| Layout or install | [index.html](src/index.html), [style.css](src/style.css), [mobile.css](src/mobile.css) | [pwa.js](src/pwa.js), [sw.js](src/sw.js), [icons](src/icons/). |

## Shape updates

The physics lattice and visible surface have different resolutions. Surface nets extract the skin from an implicit field. Bindings map nearby lattice displacements onto each moving vertex. The renderer can update the skin without extracting the entire surface every frame.

The build embeds the resize worker as source text. During a slider drag, the main thread coalesces edits, submits one outstanding job and discards stale replies after a rebuild. The worker returns mesh arrays, bindings and settled positions. A compatible replacement can retain displacement and velocity. The synchronous fallback remains important for browsers that block Blob workers.

## Character, timeline and comparison

- [appearance.js](src/appearance.js) owns builds, validated character fields and the shared waist contour. [characterPanel.js](src/characterPanel.js) imports and exports version 1 JSON profiles locally. The allowlist excludes motion, garments, scene settings and privacy controls.
- [dynamics.js](src/dynamics.js) stores coupled layer state per hip and secondary motion per model. The fixed step advances both. Replay stores the resulting lattice positions and secondary offsets.
- [rooms.js](src/rooms.js) builds procedural interiors and the planar reflector. [lens.js](src/lens.js) shares one depth texture between ambient occlusion and depth of field. With both disabled the renderer draws directly to the canvas.
- [character.js](src/character.js) builds the stylized head and limbs. [performance.js](src/performance.js) handles arm motion, pose limits, interpolation and belt cadence. [stage.js](src/stage.js) owns the lights, projected shadows, optional shadow maps and moving belt.
- [editor.js](src/editor.js) and [handles.js](src/handles.js) edit one timeline per slot. Named poses and keys use local storage under `jl-editor-1-a` and `jl-editor-1-b`. Replay snapshots include joint targets.
- [comparison.js](src/comparison.js) loads the same embedded bundle into an on-demand local frame. A draws B in the same animation callback. Optional sync transmits motion samples to the separate solver. [video.js](src/video.js) composites the WebGL buffers before presentation and uses MediaRecorder for local download.

## Frame preparation

[sculpt.js](src/sculpt.js) and [hips.js](src/hips.js) extract dense and compact meshes from the same field. The compact grid samples every second cell in each dimension. Both levels bind to the same solver nodes. Displacement charts always follow the dense reference marker. [studio.js](src/studio.js) selects a level with zoom hysteresis, keeps garment topology stable during automatic scaling and locks the mesh for retained recordings. A manual quality switch can refit clothing. The coarse level uses wider material node spacing for broad panels. Narrow trim on leggings and shorts is shaded per pixel.

[kernels.js](src/kernels.js) runs the embedded [AssemblyScript kernels](tools/kernels.ts) with a reusable WebAssembly scratch area. They interpolate cage displacement and compute area-weighted normals. Active contacts and heat views keep their extra corrections in JavaScript. The JavaScript path remains available if compilation or memory growth fails.

[resize.js](src/resize.js) prepares both mesh levels on a worker after a shape edit. When a hardware WebGPU device is available, [meshCompute.js](src/meshCompute.js) can smooth the dense surface on the GPU while the worker settles the cages. Seven passes share a packed adjacency list and alternate between two buffers. Only the finished positions are read back. The first edit, unavailable adapters and device loss use CPU smoothing. The animation loop uses WebGL 2 and never waits on a WebGPU readback.

## Optional athlete renderer

[graphics.js](src/graphics.js) keeps the quality mode and HD selection outside the shareable settings. [hdPack.js](src/hdPack.js) checks the byte count and SHA-256 from the build before interpreting any mesh data. The web edition checks a scoped Cache Storage entry keyed by the digest first. The model is never part of service worker installation. Cache failure allows an in-memory session. The portable edition accepts the same file through a file picker and uses a cache-only placeholder key when local storage is available. An explicit HD choice is stored per page and comparison view. On first entering Full body, a remembered choice triggers a verified cache-only read. A missing, outdated or corrupt entry requires a user action to download or import.

[athlete.js](src/athlete.js) maps the existing IK endpoints to eleven transforms for GPU skinning. The training suit takes the four settled-relative marker displacements, secondary motion, breathing and body proportions as shader inputs. Eyelids and lashes share a blink signal. The suit and its depth pass use the same vertex deformation. The normal solver, charts and recording clock continue. While this mesh is active the standard surface and clothing updates are skipped. Fine cloth contact and heat or wire overlays use standard geometry.

[finish.js](src/finish.js) builds a small mipmapped texture for skin, cloth and hair. Vertex visibility is baked on the rest mesh and follows the skin. This approximates local shading around the eyelids, lips and joints. It cannot capture changes in occlusion when limbs cross. High subdivides the main HD mesh once on demand. Each edge gets a shared midpoint with a tangent correction, averaged attributes and four normalized joint weights. Switching back to Auto or Performance reuses the original mesh. The portrait UV set follows this same subdivision. The shader blends the portrait into the base atlas and shades the eyes separately. Tapered strands share one mesh and receive the ponytail motion weighted by distance from the root.

[renderBudget.js](src/renderBudget.js) caps pixel count and uses separate thresholds for reducing and restoring resolution. Fixed-step integration stays independent of this feedback. Static room objects with matching geometry and materials share instanced draws within each removable wall.

## State and privacy

- **Presets** use the browser's `jigglelab.presets` local storage key with a legacy `forma.presets` fallback.
- **Share links** encode one model’s settings in a `#jl=1` fragment. The v1 parser keeps flat walking as the fallback for older links. Full body links include explicit upper and lower clothing choices. The parser validates ranges, step alignment, choices and compatible garment states. Changing a default also changes old links that omitted that field. Test this explicitly. Anyone who receives a link can read its settings.
- **Replay** stores one in-memory clip per model of up to 30 seconds, including tissue positions, pose, fabric and contacts. Replay temporarily replaces the live view and restores the saved state on exit. Changing topology invalidates the clip.
- **Video** captures a silent stream for up to 60 seconds. The encoder requests 30 frames per second and limits the output to 1920 × 1080. Browser support determines the available formats.
- **Phone motion** requires an explicit action. Leaving the sensor mode or hiding the page stops listeners. New sessions need their own permission and calibration flow.

## Build and delivery

[build.mjs](build.mjs) uses esbuild for the worker and application, embeds fonts, licenses and CSS, then produces two editions.

| Output | Purpose |
| --- | --- |
| [JiggleLab.html](JiggleLab.html) | Portable, single-file edition with an inline favicon. No install script or service worker registration. |
| [assets/athlete-v1.bin](assets/README.md) | Optional HD mesh and textures. The build copies the pack into the site separately. |
| [dist/](dist/) | Static Pages site containing the web edition, manifest, icons, social image and worker. The worker versions its cache using the page, worker source and icon assets. |
| [Trajectories.html](Trajectories.html) | Separate, checked-in analysis report. The normal app build does not regenerate this file. |

After the first successful installation, the worker serves the app shell and icon assets from the versioned cache. Query strings and fragments are excluded from navigation matching so shared configurations still open offline. The application reads the original fragment. See [DEVELOPMENT.md](DEVELOPMENT.md) for preview, CI and deployment.
