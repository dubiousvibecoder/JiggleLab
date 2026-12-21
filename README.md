<p align="center">
  <a href="https://jigglelab.pages.dev/"><img src="docs/media/cover.png" alt="Open JiggleLab — real-time soft tissue and cloth physics. Surface, strain and mesh views." width="100%"></a>
</p>

<h2 align="center"><a href="https://jigglelab.pages.dev/">▶ Live demo · jigglelab.pages.dev</a></h2>

<p align="center"><strong>100% vibe-coded.</strong> But who gives a shit? It’s a boob physics simulator. Everybody loves boob physics.</p>

<p align="center">
  <strong><a href="https://github.com/dubiousvibecoder/JiggleLab/raw/refs/heads/main/JiggleLab.html">Download offline</a></strong>
  &nbsp; · &nbsp; <a href="GUIDE.md">User guide</a>
  &nbsp; · &nbsp; <a href="MOTION.md">Motion measurements</a>
  &nbsp; · &nbsp; <a href="#development">Development</a>
</p>

**JiggleLab** is a browser-based simulator for breast, glute and garment physics. Change the stride, adjust tissue stiffness, then watch how the same motion travels through the body and the fabric. Every control updates the simulation as it runs.

Open the demo in a **WebGL 2** browser on desktop or mobile. No account is required.

## One stride, two views

<p align="center"><a href="https://jigglelab.pages.dev/#jl=1&amp;region=both&amp;mode=run&amp;freq=2.5&amp;cloth=true&amp;bottom=sport"><img src="docs/media/dual.gif" alt="Side and rear views of the same running stride in slow motion, with a sports top, shorts and motion paths" width="800"></a></p>

| Simulation area | Open an example | What to watch |
| --- | --- | --- |
| **Breasts** · default | [Walking](https://jigglelab.pages.dev/) | Watch the chest move relative to the rib cage. |
| **Breasts & Butt** | [Run with a sports top and shorts](https://jigglelab.pages.dev/#jl=1&region=both&mode=run&freq=2.5&cloth=true&bottom=sport) | Compare solid chest curves and dashed hip curves on the same scale. |
| **Butt** | [Squats in leggings](https://jigglelab.pages.dev/#jl=1&region=butt&mode=squat&freq=0.45&bottom=leggings) | Start from behind. Switch to Side to inspect hip flexion and the shape under load. |
| **Full body** | [Walk on a 3% incline](https://jigglelab.pages.dev/#jl=1&region=full&mode=treadmill&beltSpeed=5&incline=3&cloth=true&bottom=leggings) | Adjust speed, incline, body proportions, breathing and lighting. |

### Compare a stride from two angles

Open the **Full body** example above. Under **Settings → Compare & video**, choose **Compare A / B** and enable **Sync motion**. Set B’s camera to **Side**. Pause or step through the stride with A’s player to inspect foot contact from both angles. Turn sync off to give B a different motion.

![Two synchronized views of the same treadmill step, in perspective and from the side](docs/media/full-comparison.jpg)

*Captured in headless Chromium with software WebGL. The frame counter reflects that test environment.*

To make your own animation, [save poses and set keyframes](GUIDE.md#pose-studio). You can [record a video](GUIDE.md#compare-and-export) of one model or both directly in the browser.

> [!NOTE]
> **Butt physics is experimental.** The [walking comparison](MOTION.md#hip-motion) tracks waist-relative motion and the angle between surface markers. Running and squat tissue motion still lack independent 3D validation. I’ll keep refining it over time.

**Walk · heels** is the startup gait. Choose **Presets → Heels · full view** for the combined view in sportswear. Adjust **Motion → Heel height** between 0 and 15 cm. The knees and ankles follow the changing footpath. Toggle **Physics mesh** to see the joints. [See the heel walk from three angles](docs/media/heels.gif). Choose **Walk · flat** to reproduce the walking comparisons.

The **Brazilian** profile is the default for all views that include the hips. Choose **Presets → Classic · walk** for a smaller profile. [Watch walking, running and squatting side by side](docs/media/hip-motion.gif).

Select **Motion paths** for the last second of travel. The chart covers four seconds. Try **Sit** to see the seat limit downward motion, then switch to **Manual pelvis** and change the tilt.

### Move your phone or share a setup

- **[Try Gyroscope](https://jigglelab.pages.dev/#jl=1&mode=gyro)** on a phone. Hold it steady and tap **Enable motion** in **Settings → Motion**. Tilt to rotate the torso, move the phone to apply acceleration, or tap **Recenter** to change the neutral position.
- **Presets → Copy link** captures the current settings without saving a named preset. Send the link to open the same configuration on another device. [Try a running setup](https://jigglelab.pages.dev/#jl=1&mode=run&freq=2.6&cloth=true). Sensor access, recordings and live gestures stay local.

### Install and use offline

1. Open [JiggleLab](https://jigglelab.pages.dev/) and tap **Install** in the top bar. On narrow screens, look for the download arrow.
2. On Android, confirm the browser prompt or use **Add to Home screen** in Chrome. On iPhone or iPad, open Safari and choose **Share → Add to Home Screen → Add**.
3. Launch the installed app once while online. Wait for **Ready offline** before disconnecting. Clearing site data removes the offline copy.

For a portable desktop version, download [JiggleLab.html](JiggleLab.html) and open it directly.

<table>
<tr>
<td width="50%"><img src="docs/media/run.gif" alt="Slow-motion running cycle with the relative strain map enabled" width="100%"></td>
<td width="50%"><img src="docs/media/pull.gif" alt="A simulated hand pinches and pulls the skirt of a satin dress, then releases the fabric" width="100%"></td>
</tr>
<tr>
<td><strong>Follow the load</strong><br>Watch areas of higher strain move during a running stride in slow motion.</td>
<td><strong>Pull and release</strong><br>Grab a patch of cloth and watch the surrounding folds stretch and settle.</td>
</tr>
</table>

## Try a 30-second experiment

1. Choose **Run** under Motion. Leave the playback rate at **1×** and wait six seconds.
2. In the chart, select **Displacement** and **Y**. Note the two peak-to-peak ranges in millimeters.
3. Choose **Clothing → Sports bra**. Wait another six seconds and compare the same readings.
4. Switch to **Side** and select **Z** to see how support changes forward and backward motion.

The chart follows a surface point on each side relative to the torso. The [trajectory report](https://github.com/dubiousvibecoder/JiggleLab/raw/refs/heads/main/Trajectories.html) also shows the estimated center of mass during running. Download and open the report to scrub through a stride.

![JiggleLab desktop workspace with the live displacement chart, model controls and settings](docs/media/studio.jpg)

## Frame rate

Open **Settings → Graphics** in any view. **Auto** adjusts resolution and surface detail, **Performance** favors smooth playback and **High** keeps the dense mesh. The panel reports FPS, CPU time and GPU time when supported. [Choosing a quality mode](GUIDE.md#frame-rate-and-quality)

## HD athlete

Select **Full body → Settings → Graphics → Load HD** to study a stride in a neutral studio. The optional 4.75 MB pack includes a sculpted face, smoky eye makeup, rose lipstick, animated hair and a fixed graphite training suit. When browser storage is available, Full body remembers the choice and reopens the model offline. For the single-file edition, [download the pack](https://github.com/dubiousvibecoder/JiggleLab/raw/refs/heads/main/assets/athlete-v1.bin) separately and select **Open HD pack**. [Graphics controls](GUIDE.md#hd-athlete-and-graphics) · [Asset credits](assets/README.md)

Choose **High** for close-ups and **Auto** for adaptive resolution. The two portraits show the same frame before and after the face, hair and suit update. [View the athlete from three angles](docs/media/studio-views.jpg) · [See the Graphics panel](docs/media/athlete.jpg)

![HD portrait in Neutral studio, previous rendering on the left and updated rendering on the right](docs/media/studio-comparison.jpg)

*Captured in Chromium with software rendering, High quality and the interface hidden.*

## Build a character

Try **Presets → Loft · mirror** to watch the same step from the front and back, or **Gym · squats** to inspect the change in shape under load. In **Full body**, open **Settings → Character** to pick a build and save a character file. Switch the camera to **Portrait** while editing **Face & hair**. See the [character and scene guide](GUIDE.md#full-body-and-studio-lighting).

![Full body walking in heels in the loft, with a live mirror and scene controls](docs/media/loft.jpg)

*Captured in headless Chromium with software WebGL and extra background blur. The frame counter reflects software rendering.*

## What you can change

| Area | Controls |
| --- | --- |
| Motion | Walk in heels or with a flat step, run, jump, bend, squat, lunge, climb stairs, sway, circle, sit or dance. Drive the model manually or move your phone. Adjust cadence, sway, amplitude, external acceleration and sensor sensitivity. |
| Shape | Vary size, sag, lower fullness, spacing, projection and asymmetry independently. Censorship starts on. |
| Hips | Change size, width, height, projection, roundness, sag, spacing, asymmetry, fullness, crease, pelvis width and thigh volume. Muscle fraction, tone and skin tension affect the response on both sides. |
| Tissue | Explore elasticity, damping, density, volume preservation, ligament stiffness and skin stiffness. |
| Contact | Grab a point, press the surface or close a five-finger hand. Pin a hand and use another, or touch two places at once. |
| Inspection | Combine the volume mesh, stress map and force vectors. Plot displacement, velocity or acceleration along any axis. |
| Character | Adjust proportions, body composition, posture, face, hair and colors. Save or import a JSON profile. |
| Scene | Choose a grid, photo studio, gym or loft. Add a mirror, soft shadows, ambient occlusion and depth of field. |
| Animation | Drag wrists and ankles, adjust joint targets, save named poses and loop a sequence of keyframes. |
| Playback | Slow down to 0.05×, advance one step at a time or replay up to 30 seconds in memory. |
| Video | Save up to 60 seconds as WebM or MP4, depending on browser support. |

## Clothing and contact

![Sports bra, satin dress, lace bralette, latex bodysuit and lace-up corset rendered in JiggleLab](docs/media/styles.png)

Mix ten upper garments with nine lower options, including briefs, a thong, shorts, leggings, jeans, a skirt, latex shorts, running shorts and a hip harness. In **Breasts & Butt** and **Full body**, dresses and the latex bodysuit include their own lower panel. Choose a garment and adjust its color, support, compression, tension and folds. Seven adhesive patterns can be worn separately or under clothing.

With **Take off (8)**, slide a gold clasp sideways or pull a single strap down from the shoulder. Support changes on the affected side. Drag an exposed pastie to peel it off independently. See the [gesture guide](GUIDE.md#using-the-hand-to-take-things-off) for compatible garments and how to restore the fit.

| Tool | Gesture | On release |
| --- | --- | --- |
| **6 · Pull** | Lift a small patch away from the body. Scroll to change depth. | The cloth settles back. |
| **7 · Slide** | Shift a wider patch along the skin. | Friction holds the new fit until gravity or movement makes it slip. |
| **8 · Take off** | Grab a clasp, shoulder strap or patch. Drag other fabric vertically for the whole outfit. | Release at a full bar to finish or release early to cancel. |

On touchscreens, select the matching toolbar icon and drag with one finger. Use two fingers to orbit or zoom. The [full guide](GUIDE.md) covers pinning, shortcuts, touch controls and hosting.

## How it works

```mermaid
flowchart LR
    A[Torso motion] --> B[Local acceleration]
    B --> C[Soft tissue solver]
    C --> D[Skin surface]
    D --> E[Cloth contact]
    F[Hand input] --> C
    F --> E
    D --> G[WebGL 2]
    E --> G
```

- **Motion and inertia.** [motion.js](src/motion.js) drives the torso procedurally. Translation and rotation determine the inertial loads in the torso frame.
- **Pelvis and legs.** [hips.js](src/hips.js) builds the lower surface and two independent soft bodies. Each uses its own hip flexion and muscle activation. Both share one set of sliders. [lowerCloth.js](src/lowerCloth.js) fits the lower garments and models a skirt spanning both legs.
- **Soft tissue.** [physics.js](src/physics.js) combines three coupled bulk motion modes with a tetrahedral mesh. Extended Position-Based Dynamics (XPBD) constrains edge lengths and cell volumes at a fixed time step. The default solver rate is 120 Hz. [dynamics.js](src/dynamics.js) adds coupled muscle and fat motion at each hip and damped motion of the abdomen, thighs, calves and hair.
- **Surface and contact.** [sculpt.js](src/sculpt.js) builds a smooth surface from an implicit shape and interpolates the volume mesh onto it. [hand.js](src/hand.js) models the palm and articulated fingers. [contact.js](src/contact.js) samples the moving skin for cloth collision checks.
- **Cloth.** [drape.js](src/drape.js) solves stretch and bending constraints on a coarse lattice, then transfers the motion to a finer garment mesh. Released straps swing under gravity and torso acceleration. Unclasping disconnects the front edges in both meshes so the panels can swing apart. Garment support and compression act separately on the tissue solver.
- **Cloth self-collision.** [selfContact.js](src/selfContact.js) checks nearby edges and triangles so loose straps, folds and open panels push each other apart. In the chest view, a dress shares contact between the bodice and skirt. The extended view solves upper and lower panels separately. A second pass separates close points on the detailed surface.
- **Rendering.** [studio.js](src/studio.js) uses Three.js and custom shaders. A Web Worker rebuilds the surface after shape changes. [esbuild](build.mjs) packages the application, worker, Lucide icons and Manrope font into one file.

## What the measurements mean

For the [hip motion comparison](MOTION.md#hip-motion), we checked rear-view walking excursions, running hip angles and squat depth against published measurements. The table below covers **Breasts** mode only.

The [calibration notes](MOTION.md) compare model trajectories with published measurements. The table shows root mean square 3D position error after aligning each stride in time. Lower values indicate a closer fit.

| Comparison | Before tuning | After tuning |
| --- | ---: | ---: |
| Running · left center of mass | 6.81 mm | **5.25 mm** |
| Brisk walking · left surface marker | 19.69 mm | **15.32 mm** |

Each comparison uses one participant and the same data used for tuning. Walking still has a substantial vertical mismatch. The stress map shows relative mesh strain. It cannot predict injury or clinical outcomes. Fine wrinkles are procedural. Fast pulls or tightly packed layers can still cause brief clipping, especially during whole-garment removal.

## Development

[![JiggleLab CI](https://github.com/dubiousvibecoder/JiggleLab/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dubiousvibecoder/JiggleLab/actions/workflows/ci.yml)

To work from your phone, follow the [Codex Cloud setup](DEVELOPMENT.md#first-cloud-task). For local development, use Node.js 24 and run these commands from the repository root. The browser test uses installed Chrome.

```sh
npm ci
npm run check
npm run test:browser
npm run preview
```

The [development guide](DEVELOPMENT.md) explains the checks, browser setup and deployment. Open [the preview](http://127.0.0.1:4173/) after the server starts.

The build writes a self-contained [JiggleLab.html](JiggleLab.html) for local use. Serve the entire [dist](dist/) directory over HTTPS or localhost for installation and offline caching. The service worker saves a versioned copy of the simulator, manifest and icons. Once a new version finishes caching, reopen the app to use it. Run `node tools/measure.mjs` to reproduce the motion ranges.

| For help with | Read |
| --- | --- |
| Assigning a task to Codex | [Agent instructions](AGENTS.md) · [Example phone prompt](DEVELOPMENT.md#example-phone-prompt) |
| Finding code and understanding the solver | [Architecture](ARCHITECTURE.md) · [Physics](PHYSICS.md) · [Data sources and attribution](MOTION.md#trajectory-over-a-stride) |
| Tracking changes and proposing improvements | [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/dubiousvibecoder/JiggleLab/issues/new/choose) |

Third-party software and font licenses are embedded in the HTML builds. The derived walking curve in the report retains the [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) terms of DynaBreastLite.
