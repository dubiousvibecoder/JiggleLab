# JiggleLab motion measurements

## Conditions

After installing dependencies, run `node tools/measure.mjs`. To inspect the motion in the browser, reset settings, select a movement and wait at least six seconds. Switch axes with X, Y and Z below the chart. For a supported comparison, select the sports bra and wait for a steady cycle again.

The script tracks a fixed point on the right visible surface relative to the torso. It computes the peak-to-peak range for each cycle and averages five cycles after two warm-up cycles. One walking or running cycle is two steps. The browser chart uses a moving time window, so its values may differ slightly.

Settings were 100% size, 25% sag, 65% lower fullness, a 1/120 s time step and 100% amplitude. Walking used 1.7 steps/s, running 2.6 steps/s and jumping 1.25 jumps/s. Torso motion is procedural. The simulation does not reproduce treadmill speed or individual participants' trajectories. Results are specific to these settings.

## Unsupported range of motion

All values are in millimeters. The X / Y / Z order corresponds to lateral, vertical and forward/backward movement.

| Movement | Before | After | Published mean |
|---|---:|---:|---:|
| Walking | 21.7 / 34.6 / 14.9 | 24.5 / 31.8 / 14.7 | 21 / 36 / 16 |
| Running | 35.4 / 66.2 / 20.2 | 39.9 / 73.3 / 30.3 | 33 / 67 / 22 |
| Jumping | 45.7 / 95.2 / 12.8 | 46.4 / 95.8 / 15.2 | 52 / 95 / — |

During running, the right anterior marker's peak downward speed stayed at 0.906 m/s and peak upward speed rose from 0.425 to 0.458 m/s. Range increased on all axes, particularly Z, which now exceeds the group mean by 8.3 mm. [Norris et al., Table 2](https://pure.port.ac.uk/ws/portalfiles/portal/21790308/Do_static_and_dynamic_activities_induce.pdf#page=6) reports magnitudes of 0.912 ± 0.460 and 0.468 ± 0.232 m/s and mean ranges for 39 participants walking at 1.4 m/s and running at 2.8 m/s. The model marker is at the base of the nipple relief. Its speed excludes tip movement caused by rotation of the surface normal.

[Table 1 of a six-participant study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4519221/) reports two axes for maximal jumps with raised arms. The source lacks full jump trajectories. With the sports bra at 55% support, the model's vertical ranges were 11.5 / 43.5 / 51.1 mm for walking, running and jumping. The support scale is illustrative.

## Trajectory over a stride

Open the [interactive report](Trajectories.html). Each model curve averages five time-interpolated cycles. The mean of each coordinate is removed over observed segments. One circular shift per version, in 1% increments of a stride, minimizes mean squared error across the available coordinates. This preserves phase relationships and the original scales. The 3D error is the root mean square distance over phases with all three coordinates available. Alignment prevents evaluation of absolute timing relative to foot contact.

| Root mean square error, mm | X | Y | Z | 3D |
|---|---:|---:|---:|---:|
| Running, before | 3.63 | 4.54 | 3.33 | 6.81 |
| Running, after | 2.16 | 3.76 | 2.59 | 5.25 |
| Brisk walking, before | 9.81 | 14.00 | 9.76 | 19.69 |
| Brisk walking, after | 6.09 | 13.22 | 4.78 | 15.32 |

**Running.** [Mills, Exell, Jones and Wakefield-Scurr, 2025, Fig. 3a](https://pure.port.ac.uk/ws/portalfiles/portal/102323616/Modelling_Female_Breast_Motion_During_Running.pdf#page=5), CC BY. The study tracked the virtual center of mass of one participant's left breast while running unsupported at 3.40 m/s. To approximate that marker, the model assumes uniform rest density and assigns one quarter of each tetrahedron's mass to each of its four nodes. Values were read manually from the plot every 5% of a stride and linearly interpolated. The legend obscures X after 85%, leaving 86 of 100 points for X and 3D error. Figure resolution limits precision.

After adjusting shoulder rotation and weight transfer, the X / Y / Z ranges of the center of mass increased from 24.8 / 45.1 / 14.6 to 26.8 / 49.5 / 21.9 mm. Approximate reference values were 27 / 53 / 22 mm. Vertical error remains largest. The running baseline predates the last shoulder motion change. Walking and jumping comparisons retain results from the earlier adjustment to overall tissue mobility.

**Brisk walking.** [Liu et al., 2024](https://doi.org/10.1371/journal.pone.0299040), [DynaBreastLite](https://huggingface.co/datasets/liu-qilong/dyna-breast-lite). One participant walked unsupported at 6 km/h over 6,115 Vicon frames at 100 Hz. The derived walking curve in the report retains the original [CC BY-NC-SA 4.0 license](https://creativecommons.org/licenses/by-nc-sa/4.0/). Processing used a bidirectional fourth-order Butterworth filter with an 8 Hz cutoff. Anterior marker 28 was selected from the marker layout. Markers 25, 26 and 27 approximated the torso frame. The average covers 64 strides between alternate height maxima of marker 27. For this comparison, the model used the recorded cadence of 2.13 steps/s. The mean model trajectory spanned 42.8 mm vertically versus 13.3 mm in this recording. The choice of soft tissue reference markers affects the result.

## Reproduction

- `node --test` checks running speed and the coordinated motion of upper and lower regions at 44–58% depth relative to the front marker, among other properties.
- `node tools/trace.mjs` calculates the left center of mass and anterior marker coordinates. `tools/baseline.json` contains the results before retuning each mode.
- Rebuilding the report requires Python with NumPy and SciPy and [vicon_arr.npy](https://huggingface.co/datasets/liu-qilong/dyna-breast-lite/tree/main/landmark) in `.research`. Run `python tools/compare.py` to generate the standalone `Trajectories.html`. Viewing the report and running the simulation require no source recording.

These data were used for calibration. Independent validation requires additional participants and synchronized recordings of torso and tissue motion.
