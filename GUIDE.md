# JiggleLab user guide

[Overview](README.md) · [Pose studio](#pose-studio) · [Compare and export](#compare-and-export) · [Scene controls](#scene-controls) · [Motion measurements](MOTION.md)

JiggleLab is an interactive, real-time simulator for breast and glute motion, soft tissue and clothing. Experiment with gravity, movement, fabric tension and hand contact on a stylized 3D model.

Download [JiggleLab.html](./JiggleLab.html) and open it in a browser with WebGL 2. The scene, simulation, styles, icons, fonts and licenses are embedded. The local file runs offline without a server or Node.js.

## Choose a simulation area

Use the selector next to the logo. Switching area resets the running scene and clears the clip. Settings for the hidden region stay available when you switch back.

| Mode | Model | Camera on reset |
| --- | --- | --- |
| **Breasts** | Original torso and chest physics | Front three-quarter |
| **Breasts & Butt** | Neck to shoes with both pairs active | Rear three-quarter |
| **Butt** | Waist to shoes with hip physics | Rear |
| **Full body** | Stylized adult athlete with articulated arms, hands, face and hair | Front three-quarter |

### Full body and studio lighting

Choose **Full body** in the header. Missing clothing is filled in with a sports top and leggings. Try **Presets → Loft · mirror** or **Gym · squats** for a ready-made scene.

- **Settings → Character** offers Balanced, Sprinter, Tall, Curvy and Strong. Adjust height, body weight, muscle, body fat, widths, arm length, forward lean and breathing. Find pelvic width and thigh volume under **Butt geometry**. Weight drives visual proportions. Muscle and fat also influence hip response. The sliders are artistic controls.
- **Save JSON** downloads the current proportions, geometry, composition, face and hair. **Import JSON** checks a local character file before applying it. The movement selection, outfit, room and censorship setting stay in place. Applying a profile rebuilds the model and clears its clip. Save a preset to keep the scene settings too.
- **Face & hair** controls skin, eye and hair colors, face and jaw widths, hairstyle and motion. Choose **Portrait** in the camera menu for a closer view. Try Ponytail, High bun or Bob.
- **Scene & camera** switches between Grid, Neutral studio, Photo studio, Gym and Loft. Place a mirror on either side. Soft shadows follow the character and ambient occlusion darkens nearby surfaces. Raise **Depth of field** to blur distant objects. **Focus offset** moves the sharp plane closer with negative values or farther with positive ones. The mirror, soft shadows, occlusion and blur start off. Disable the mirror first if playback slows down.
- **Studio lighting** adjusts key strength and direction, fill, warmth and contact shadows. **Skin light wrap** softens the light transition on the character. The model finish setting applies to the mannequin views.

Choose **Motion → Treadmill** for a moving belt. Set speed from 1 to 16 km/h and incline from −5% to 15%. At 7.5 km/h the gait switches to running. Use Side to inspect the slope. The player speed selector slows simulation time down to 0.05× without changing the gait.

### Frame rate and quality

Open **Settings → Graphics** in any view. Start with **Auto**. It adjusts resolution as the frame rate changes and uses a lighter mesh in wide views. **Performance** favors fewer pixels and a lighter surface. **High** keeps the dense surface for close inspection. The simulation frequency stays the same. On the standard model, a lighter mesh can soften folds and change how tightly clothing fits. Choose quality before fitting a garment or recording. Changing mesh detail can refit clothing. While a clip is retained, its mesh stays fixed so the same fabric nodes are available for replay.

The panel shows FPS, drawing buffer dimensions and the target of 60 FPS on desktop or 30 on touch-first devices. **CPU** shows average time spent preparing and submitting a frame for this model. **GPU** samples draw time separately when the browser exposes WebGL timers. **n/a** means no valid sample is available. These numbers overlap and should not be added. **WASM** indicates that the browser loaded the embedded WebAssembly routines. **JS** indicates the JavaScript fallback.

If CPU time stays high, try Performance or the fixed HD suit. If GPU time stays high, turn off the mirror, depth of field, ambient occlusion and soft shadows. The HD pack is optional and needs no separate graphics driver or plug-in.

### HD athlete and graphics

1. Select **Full body** and open **Settings → Graphics**. Choose **Load HD** to fetch the optional 4.75 MB pack from the same site. If you start on Grid, this selects **Neutral studio**. Other rooms stay selected. You can always change rooms in **Scene & camera**.
2. Wait for **saved offline**. On your next visit, **Full body** reopens the cached athlete automatically when preferences and cached data are available. Select **Use standard** to remember the standard model instead. A and B remember their choices independently. If the pack changes or the cache is cleared, choose **Load HD** again. **This session** means the model is in memory only. The portable HTML also works by itself. To add HD locally, download the matching [athlete-v1.bin](https://github.com/dubiousvibecoder/JiggleLab/raw/refs/heads/main/assets/athlete-v1.bin) and choose **Open HD pack**. Some browsers restrict storage on local files and need a new import each session.
3. In HD, **High** smooths the silhouette with a denser mesh. The first switch may briefly pause playback while the browser creates the mesh. [Frame rate and quality](#frame-rate-and-quality) explains the controls and timing readout. Render quality applies to the current session. Links never start the download.
4. Try **Portrait** to inspect the smoky liner, rose lipstick, moving lashes and loose strands. Adjust **Studio lighting → Light direction** to see the reflections change. In Neutral studio, Contact only draws a broad floor shadow. Select Soft shadows for a shadow map that follows the pose. Use **Character** and **Face & hair** for builds, posture and colors. The HD athlete wears a fixed training suit. The main proportions and marker displacements drive the visible mesh. Fine shape changes and contacts are approximate. Switching to mesh or heat inspection temporarily reveals the standard model. Contact tools and wardrobe editing return to standard mode. Choose **Use HD** to switch back.

### Pose studio

1. In **Full body**, open **Settings → Pose studio → Edit pose**. This pauses motion and starts from Rest. Drag mint wrist markers and amber ankle markers with a mouse or finger. Rotate the camera to change the drag plane.
2. Choose a joint group for precise position, bend, twist, elbow direction, wrist and ankle controls. Lower the hips to bend the knees. Targets beyond reach stop at the limb's length. Choose **Neutral** to reset the pose.
3. Enter a name and choose **Save pose**. Reusing a name replaces that pose. Choose a saved pose and press **Load** to apply it at the current playhead.
4. Choose **Set key**, move the playhead, adjust or load another pose and set a second key. The 10-second timeline uses 0.05-second increments. Scrubbing previews the interpolation. Click a time chip to update or remove a key.
5. **Loop** plays from the first key to the last. Match their poses for a continuous loop. **Stop** returns to editing. **Exit editor** restores the previous motion. Picking another motion also leaves the editor.

**Try a two-second wave.** Set a neutral key at 0 s. Move to 1 s, raise one wrist and choose **Set key**. Move to 2 s, choose **Neutral**, then **Set key** again. Press **Loop**. To change the height, click the 1 s key, move the wrist and press **Set key** to replace that key.

Named poses and the timeline are stored locally for each comparison slot when browser storage is available. A settings link excludes these data. Extreme poses may intersect the body or clothing.

### Compare and export

Open **Settings → Compare & video → Compare A / B**. B starts with a copy of A’s settings and censorship enabled. Adjust its motion and appearance with **B · Settings**. Each view has its own player and camera. Portrait phones stack the views. **Sync motion** follows A’s timing, pose and movement while keeping B’s appearance and tissue settings. Uncheck it to resume B’s own motion. Save any settings you want to keep before closing B.

Select an available format and choose **Record video**. **Stop video** downloads the scene, including both models during comparison. The download link remains available until the next export or page close. Recording stops automatically after 60 seconds and includes no audio or interface. Format availability (WebM or MP4) and frame rate depend on browser and hardware. The separate red player button records an in-memory replay.

| What you want to keep | Control | Scope |
| --- | --- | --- |
| A model configuration | **Presets → Copy link** | One model’s settings. Camera, timeline and the other model are excluded. |
| A reusable pose | **Pose studio → Save pose** | One named pose in the current slot’s browser storage. Set keys separately to build a loop. |
| A clip you can inspect from another angle | Red button on the player | Up to 30 seconds in memory. Use Replay to change camera or step through the clip. |
| A file you can share | **Compare & video → Record video** | Up to 60 seconds of the rendered scene. Two models appear side by side in the file, even when stacked on a phone. |

### Lower body controls

- **Butt geometry** sets overall size from 60% to 150%. The Brazilian default uses 126% size, 109% projection, 106% width and roundness, and 18% sag. Choose **Presets → Classic · walk** to use the smaller Classic dimensions with the updated contours. Presets that saved explicit dimensions retain them. Older links that omitted default fields now use the new values. Try Side view for projection and sag, then Back for spacing, width and asymmetry. Advanced includes upper and lower fullness, crease definition, pelvic width and thigh volume. The estimated masses appear below the sliders.
- **Butt tissue** has separate mass, elasticity, viscosity, stiffness, density, extensibility, compression, volume preservation, damping, muscle tone and skin tension. Fat and muscle fractions add up to 100%. Both sides receive the same controls. Each side has its own state, muscle activation and contact response. **Layer motion** blends in movement between the muscle and fat layers. **Abdomen & legs** changes the secondary motion of the thighs and calves, plus the abdomen in Full body. Try a slow replay of a landing to see the delay.
- **Pelvis** sets tilt, rotation and roll relative to the torso. Choose Manual pelvis to adjust angles without a repeating movement. Walk, Run, Stairs and Lunges counter-rotate the pelvis. Try Squats, Hip sway, Hip circles, Dance and Sit. In Sit the model hinges forward, lowers onto a seat and recovers upright. Restart to see the descent again. Gyroscope works in all four areas.
- **Simulation** offers Ice, Jade, Terracotta and Graphite finishes. If the frame rate drops in an expanded view, the app can reduce pixel density. High mesh resolution and complex outfits increase the workload.
- **Lower clothing** offers briefs, a thong, shorts, leggings, jeans, a skirt, latex shorts, running shorts and a hip harness. Set color, tension, folds, support, slip rate and pull distance. A dress or bodysuit in combined mode temporarily replaces the lower selection and uses the upper color. Pull, Slide and Take off work on these panels too. Removing either half of a full outfit takes off both panels.
- **Hand (5)** supports two simultaneous grips on soft tissue. On desktop hold Shift on release to pin the first hand, then start a second grip. On a touchscreen place a finger on each side in Hand mode. Use Esc or × to release. Grab and Press work on the rear surface as well.

## Hosting and touch controls

Serve the entire [dist](./dist/) directory over HTTPS or localhost. A custom Content Security Policy needs to allow embedded scripts, styles and fonts, the same-origin service worker and a worker created from a Blob.

To install [JiggleLab](https://jigglelab.pages.dev/), tap **Install** in the header. In Safari on iPhone or iPad, choose **Share → Add to Home Screen → Add**. Launch once online and wait for **Ready offline**. After an update finishes caching, reopen the app to use the new build.

- In portrait mode the panels open below the model. In landscape they open to the right. Tap the current tab again to return to a full view.
- Drag with one finger to use the active tool. Orbit with two fingers and pinch to zoom. Tap the frame icon to reset the view.
- Tap the pin before grabbing to maintain contact when you lift your finger. Tap × to release. The Contact panel includes depth and finger curl. With Move torso selected, use + and − to adjust depth.
- On slower devices, try lowering Mesh resolution and Iterations under Simulation.

## Phone motion

Open [Gyroscope mode](https://jigglelab.pages.dev/#jl=1&mode=gyro) on a phone or select **Settings → Motion → Gyroscope**. Hold the phone at a comfortable angle, tap **Enable motion** and grant access if prompted. The first orientation becomes the neutral pose. Keep playback running at **1×** for a direct response.

- **Tilt sensitivity** scales rotation relative to the neutral pose. Tap **Recenter** to change it. Rotating the screen also resets the reference.
- **Acceleration sensitivity** scales the inertial load on tissue and clothing. The app uses linear acceleration without gravity. Set either sensitivity to zero to isolate the other effect.
- The status shows which sensors are providing data. When orientation is unavailable the app can integrate angular rates, which may drift over time. Recenter as needed. If no readings arrive, check motion permissions and open the HTTPS site in your phone browser.
- **Stop motion**, choosing another mode or putting the app in the background stops sensor input. Enable it again to resume.

## Clothing

Choose a sports bra, cupped bra, lace bralette, leather or crossed harness, satin or ribbed dress, latex bodysuit, latex bustier or lace-up corset. Each garment has a default color, support and compression. Pick a swatch or use the color wheel. Save combinations in Presets. Earlier sports bra presets are supported.

**Pull fabric (6)** lifts a small patch. Hold a point and drag, then scroll or adjust Pull distance in Clothing. Release to let the fabric settle.

**Slide fabric (7)** moves a wider patch along the body. Drag up, down or sideways to reposition a cup or hem. When you release the grip, the fabric retains its new position. Gravity and torso acceleration can then move it along the skin. Higher Friction in Contact resists slipping. Adjust Slip rate under Clothing to change how quickly it moves, or set it to 0% to stop the drift. To keep the hand attached, release with Shift or use the pin. Press Esc or tap × to release it. Restart to restore the initial fit.

### Using the hand to take things off

Start playback and choose **Take off (8)**, the shirt with a down arrow. The hand pinches the part under the pointer or fingertip. The progress bar shows the gesture for that part. Release when the bar fills. Release early or press **Esc** to cancel the current gesture without undoing previous ones.

| Grab | Gesture | Result |
| --- | --- | --- |
| Gold clasp in the middle of the front band | Drag sideways | The front panels swing apart around the sides. The back stays connected. |
| Upper part of one narrow strap near the shoulder | Drag down or out | The released strap hangs in a loop from its two ends. The other strap stays on the shoulder. |
| Other fabric, such as the side of a cup or a dress hem | Drag up or down | The whole outfit comes off, including any skirt. You can skip the clasp and straps. |
| Exposed pastie | Drag in any direction | The patch curls up from the grip and detaches. The other patch stays in place. |

**Cupped bra**, **Lace bralette**, **Leather harness** and **Crossed harness** have a front clasp and two independent straps. **Latex bustier** and **Lace-up corset** have a front clasp only. The sports bra, both dresses and the latex bodysuit come off as one piece.

Use **Clothing → Refasten & reapply** to close the clasp, return the straps to the shoulders and restore a missing patch from the selected pair. Once an entire garment or both patches are gone, select the garment or pattern again in Clothing.

### Fabric and contact

Each garment has its own mesh with stretch and bending constraints. The solver checks nearby points on the moving body during each step and checks the fine cloth mesh again after interpolating the deformation. It limits node travel on sudden drags. The contact shell accounts for surface relief and pasties. The stress map shows relative stretch. Fabric tension adjusts the fit, while Folds adjusts slack and fine wrinkles.

The bodice and skirt of a dress meet at the waist. The hem swings with inertia. Large folds follow the mesh. Fine procedural wrinkles flatten under tension. Both panels exchange contact forces while the sewn waistband stays together. Support and compression act separately on the tissue model according to each garment's coverage.

**Cloth self-collision is automatic.** Try dropping a strap, then switch from resting to running. The loose loop can strike the cup or another strap. Open the clasp and drag one panel toward the other with **Pull fabric (6)** to see the layers press against each other.

The solver groups nearby nodes in a spatial grid. It tests edges against other edges and vertices against triangles, using the previous step to track which side each layer came from. The solver excludes local neighbours and the sewn waistband overlap. A final pass checks the detailed surface after folds and hand-guided motion are applied.

These checks use discrete steps and approximate thickness. Very fast drags, tightly compressed layers and sudden changes in shape can still produce brief intersections.

After a slide the solver stores local contact offsets. Tangential load above a friction threshold moves these offsets within the limits imposed by the seams.

The hand guides the strap over the shoulder. On release, the cloth solver frees the shoulder nodes and keeps both ends sewn to the garment. Gravity, torso acceleration, rotation, air resistance and skin contact determine the motion. Try releasing just one strap at rest, then switch to running. Reduce **Gravity** to see the difference in the hanging loop.

Opening the clasp disconnects stretch and bending constraints across the front seam. Each panel has an elastic opening bias around its side seam. Fabric tension affects the opening angle. The panels can then move independently while remaining joined at the back. Both gestures reduce support on the affected side. The arms do not articulate. During whole-garment removal the cloth gathers around a moving outline of the torso. Only the detailed surface pass remains active once the garment clears its attachments.

Choose crosses, hearts, stars, flowers, circles, diamonds or butterflies under Clothing. Adjust their size and color. Pull and Slide leave both patches attached. If fabric covers a patch, move the fabric aside or remove it first. Use **Take off (8)** to peel each exposed patch separately.

## Anatomy and censorship

Censorship is on at startup and after resetting settings. It removes nipple and areola color and relief, including during replay. Pasties remain visible. Loading a preset preserves the current censorship setting.

Turn censorship off under Anatomy to adjust nipple diameter (5–18 mm), height (0–9 mm), areola diameter (20–65 mm) and both colors. Changes appear immediately. Pasties flatten the relief underneath.

## Scene controls

| Tool | Action |
|---|---|
| 1 · Rotate model | Drag to turn the torso with inertia. Right-drag to orbit with any tool. When paused or replaying, the rotate tool also orbits. Scroll to zoom. F resets the view. |
| 2 · Move torso | Drag in X and Y, hold Shift to rotate or scroll to move along Z. |
| 3 · Grab soft tissue | Drag the surface. Start with Shift to pin a point and repeat for additional points. Esc releases all pins. |
| 4 · Press | Hold and move the pressure point. Scroll to adjust depth during contact. |
| 5 · Squeeze with hand | Click and drag. Scroll to curl the fingers or Shift-scroll to change depth. Release with Shift to pin. Esc releases the grip. |
| 6 · Pull fabric | Hold and drag a garment away from the body. Scroll to change lift. |
| 7 · Slide fabric | Drag a garment along the body. Use the horizontal arrow icon on touchscreens. |
| 8 · Take off | Slide the clasp sideways, pull one strap down, peel an exposed pastie or drag other fabric vertically. Release when the bar fills. |
| Space, period, R | Pause or resume, step forward, restart with current settings. |

For a side profile, choose Rest and Side. Breast size changes overall geometry. Geometry also provides individual controls for radius, projection, vertical scale, spacing, vertical position and asymmetry. Motion continues while the surface updates. Sag lowers the front relative to the fixed base. Lower fullness rounds out the underside. Their defaults are 25% and 65%. Both preserve calculated mass and are saved in presets. Gravity and garment support also influence the shape. The scales are illustrative.

To inspect finger impressions, choose Rest and keep playback running. Press 5, grab the surface and release with Shift. Reduce Hand opacity to 0% in Contact. You can change finger curl, pressure and grip strength while holding. Right-drag to inspect from another angle.

**Walk · heels** starts with a shorter stride, less vertical bounce and a narrower knee track. Use **Presets → Heels · full view** to see both regions in sportswear. Under **Motion**, adjust **Heel height** from 0 to 15 cm in 0.5 cm steps. The default is 8 cm. As the heel rises, the step shortens and the feet track closer together. Zero uses the flat walking gait. Switch to **Walk · flat** to keep the heel setting for later.

In every view with legs, **Physics mesh** shows the joints. Watch the feet from the side. During walking, the heel lands first. The support point travels backwards as on a treadmill, then the heel rises and the toe leaves the floor. In **Lunges**, one foot stays in place while the other steps back. In **Stairs**, the treads descend with the supporting foot. In **Sit**, the pelvis moves back over the seat with the feet planted. Existing version 1 links without a motion field retain the flat walk.

Motion also includes Rest, Run, Jump and Bend. Speed adjusts movement tempo. The multiplier below the model changes the playback rate of the entire experiment. Additional accelerations in Environment use world axes. Positive Y acceleration increases the downward load.

Combine the mesh, stress map and force arrows or select Surface to clear the overlays. **Motion paths** draws one second of travel for the visible side of the model. The chart follows one surface marker per side in the torso or pelvis frame. In **Breasts & Butt** and **Full body**, choose either region or both. Solid lines represent the chest and dashed lines represent the hips. The ranges appear in that order. Restarting establishes the zero position after settling. Choose displacement, velocity or acceleration. X is lateral, Y vertical and Z forward and back. The readout shows the peak-to-peak range over the visible four seconds for the model's left and right sides.

For running, try a slower playback rate. The [trajectory report](Trajectories.html) compares recorded model configurations with study data. Change projection or scrub through the stride. The report uses fixed data and is independent of the current settings.

## Presets and recording

To share the current setup, choose **Presets → Copy link**, then paste the link into a message. If automatic copying is blocked, copy the selected address manually. The downloadable HTML creates links to the hosted JiggleLab app.

The part after `#jl=1` contains the shared settings. Older links without a motion field open with the flat walk. Anyone with the link can read them. Opening the link restores the simulation area, model finish, hip settings, body proportions, studio lights, motion mode, treadmill settings, clothing, clasp, strap and patch selections. It starts a new simulation with censorship on. Sensor permission, calibration, recordings, camera position, hand contact and momentary cloth deformation are excluded. A gyro link requires the recipient to enable motion. Copy a fresh link after changing settings.

- Save named settings in Presets. Browser local storage may become unavailable after moving the file, switching browsers or clearing site data.
- The red button starts or stops recording. The adjacent button replays the clip. Press it again to return to the live scene. Pause, single-step and camera controls work during replay.
- The app keeps one clip of up to 30 seconds in memory. Starting a new recording, changing geometry or mesh resolution, loading a preset, resetting settings or closing the page clears the clip. Mesh and area changes are disabled while recording. Clips include the active tissue pairs, leg pose, hand contacts and clothing deformation.

## Model and limitations

Each side uses a tetrahedral mesh. A fixed-step XPBD solver constrains edge lengths and cell volumes. The fixed nodes attach to the chest wall or pelvis. Hip contact uses paired surface nodes near the midline. Leg flexion blends the thigh surface around a hip joint. The seat uses a local contact plane. Muscle fraction changes the stiffer core, and leg flexion and tone modulate the restoring force. Node loads account for torso translation and rotation, node position and velocity. The visible surface interpolates node displacements.

Bulk motion uses three coupled directions with elastic return and damping. Its influence increases from the base to the front surface. The local XPBD mesh takes the remaining load. See [motion measurements](MOTION.md) for calibration and limitations.

Base mass applies to one side at the reference geometry, density of 1,000 kg/m³ and zero asymmetry. Simulated mass scales with density and the product of three mesh dimensions. Glandular tissue controls the size of the stiffer core. The remainder represents fat. Distributed restoring forces model ligaments with increasing resistance to stretch. Clothing adds support, damping, compression and surface edge resistance.

The hand has a palm and five fingers with three segments each. Squeezing gathers tissue toward the grip. Finger pads press on the volume mesh, with finer impressions resolved on the visible surface. These indentations are not measured separately in the chart. Strong compression may cause intersections. Relative edge strain drives the stress map and the arrows approximate the resulting load. This is a visual simulation without biomechanical validation.

The [hip measurements](MOTION.md#hip-motion) cover walking excursion and hip angles. The gait model uses phased leg swing, pelvic rotation and a load pulse at each footfall. During squats the thighs turn out, the pelvis rolls back near the bottom and extension increases muscle recruitment. The legs use inverse kinematics. The upper body ends at the neck and upper arms. Ground contact is procedural and does not compute reaction forces. Extreme settings can move a foot target beyond reach. We have no measured 3D glute trajectory for running or squats. In combined mode the upper and lower clothing panels solve separately, including their own self-contact. Extreme joint angles, rapid pulls and removal can expose clipping. The removal animation uses a guided displacement. The different lower styles use approximate material behavior.

## Development

Install Node.js 24 and run `npm ci`, then `npm run check`. This tests the simulator, regenerates `JiggleLab.html` and the web app in `dist/`, and verifies the packaged files. Initial dependency installation requires access to npm. See [Development](DEVELOPMENT.md) for browser tests, the local preview and Codex Cloud setup.
