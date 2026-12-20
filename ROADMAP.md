# JiggleLab roadmap

[Current controls](GUIDE.md) · [Model](PHYSICS.md) · [Measurements](MOTION.md) · [Change history](CHANGELOG.md)

These are proposals. Each row suggests a small experiment and a way to judge its result. There are no scheduled release dates.

## First priority — glute motion

Glute simulation is still a work in progress. The current model has separate left and right tissue bodies, coupled muscle and fat strips, leg-dependent activation, pelvic motion and approximate contact. The [hip motion comparison](MOTION.md#hip-motion) covers selected measurements. Running and squat angles alone cannot validate soft tissue displacement.

| Experiment | Evidence to collect |
| --- | --- |
| Track a surface point and the center of mass through a full stride | Compare three-axis curves in the pelvis frame, peak speeds, timing after foot strike and differences between sides. Label measured data and model predictions separately. |
| Compare the coupled strips with a separate skin layer | Compare local sliding and settling after the same impulse at several muscle fractions. Check for volume drift and inverted cells. |
| Vary activation by muscle region | Compare support and swing phases on opposite sides, then descent and ascent at the same squat depth. Check for sudden jumps at phase changes. |
| Refine the fold between the thigh and glute | Review side and rear views through deep flexion and seated contact. Measure penetration and check that the surface releases on standing. |
| Improve pelvic loading | Compare the current footfall pulse with a joint and ground contact model at matched cadence. Track foot sliding, pelvic tilt and torso acceleration. |
| Test propagation of secondary motion | Compare the delay between upper and lower markers after landing. Check decay at rest and stability at different rendering rates. |

Start with repeatable measurements before changing forces. Run `node tools/measure-hips.mjs` for Brazilian and Classic settings where applicable. Record the settings and any extra probes needed to reproduce each result. Keep a separate validation stride when suitable data is available.

## Other experiments

| Area | Candidate change | How to evaluate it |
| --- | --- | --- |
| Full body | Check shoulder and elbow motion against independent recordings | Compare wrist paths, arm swing and shoulder rotation at matched walking and running speeds. |
| Pose studio | Reduce self-intersections at extreme joint angles | Test overhead reaches, crossed arms and deep squats from the front, side and back. |
| Comparison and video | Check long recordings across mobile browsers | Compare the first and last frames of synchronized A/B exports and track memory use during a full minute. |
| Clothing | Share contact between upper and lower garments in combined mode | Pull a loose upper panel across a waistband. Inspect overlap during release and check frame cost. |
| Rendering | Check ambient occlusion around folds and garment edges | Compare matching views under several finishes. Check for shadows that persist after separation. |
| Presets and movement | Add repeatable motion sequences for turns, stairs or asymmetric loading | Verify playback, reset and shared links, including links made before the change. |
| Performance | Profile mobile, balanced and high-detail settings | Compare frame times and memory on a phone and the reference laptop in all four simulation areas, then repeat with A/B comparison enabled. Measure physics and rendering separately. |

Keep WebGL 2 and offline use available. Consider a WebGPU path only if profiling identifies a bottleneck that it can address. Record hardware, browser, scene, resolution and solver settings with performance results.
