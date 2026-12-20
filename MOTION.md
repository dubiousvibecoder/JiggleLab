# JiggleLab motion measurements

## Walk in heels

![Heel gait from behind, at a rear angle and in profile](docs/media/heels.gif)

The [high-heel gait report](https://github.com/Bindushree01524/Footwear-Gait-Analysis/blob/9988565364267df763db21395cc7e79452920da5/LumbarCompression/data/HighHeels/HH_Report.pdf) reports a 1.16 m stride, 0.57 m mean step, 1.11 s cycle and about 65% stance. The colored knee curves on page 4 peak around 50–55°. The heel height and trial conditions are unclear. We used these as timing and posture targets for the 8 cm setting. At default amplitude the belt travels 1.16 m per stride, up from 0.728 m. The default rate of 1.7 steps/s gives a 1.18 s cycle.

At the 1.06 s comparison stride, the 8 cm gait gives 25.7 mm lateral travel, 20.0 mm vertical travel and 12.5° marker rotation relative to the waist at 12 Hz. These are simulator outputs. The report does not validate tissue movement or the relationship between heel height and step length.

## Joint trajectory comparison

We compared the angle between the rendered thigh and shin with the magnitude of the right knee flexion angle in three motion files. The earlier model used a flat contact phase followed by a single lift pulse. The revised model rolls from heel to forefoot, raises the trailing leg later in running and moves the pelvis back earlier in squats. The errors below are mean absolute differences in degrees at the original sample times.

| Reference | Frames (zero-based) | Earlier | Revised |
| --- | --- | ---: | ---: |
| [OpenSim walking](https://raw.githubusercontent.com/opensim-org/opensim-core/main/Applications/Analyze/tests/resources/subject01_walk1_ik.mot) | 12–72 at 60 Hz | 18.52° | 5.90° |
| [OpenSim running](https://raw.githubusercontent.com/opensim-org/opensim-core/main/Applications/Analyze/tests/resources/subject02_running_arms_ik.mot) | 24–65 at 60 Hz | 8.91° | 4.46° |
| [OpenCap squat](https://raw.githubusercontent.com/opencap-org/opencap-processing/main/Moco/exampleSquat/squats1_videoAndMocap.mot) | 163–307 at 100 Hz | 33.60° | 5.37° |

![Knee flexion from recordings compared with simulated knee angles](docs/media/gait-comparison.svg)

At the beginning of the walking clip the simulated knee is more flexed than in the recording. During running, the first knee bend peaks earlier and lower. The model also sinks farther and slightly earlier during the squat.

Download the linked files under the names used below and run the comparison from the project root. To recreate the chart, append `--svg > docs/media/gait-comparison.svg` to the command.

```sh
node tools/compare-gait.mjs .research/walk.mot .research/run.mot .research/squat.mot
```

The script matches cadence and interpolates the fifth simulated cycle. Heel marker minima approximate contact. The walking clip ends before the next right contact, so the estimated period is twice the 38 frames between sides. The run spans 42 frames and the squat spans 145 frames between near-upright positions. There is no per-frame time warping. These recordings informed tuning, so the errors describe agreement with these examples only. OpenSim joint coordinates and the three-dimensional angle between the two simulated segments also differ in definition.

We inspected [OpenCap video and skeleton frames](https://github.com/opencap-org/opencap-core/blob/main/media/cut_fastAndSlow.gif) for weight transfer and [exercise photos](https://github.com/yuhonas/free-exercise-db/tree/main/exercises) for lunges, step-ups, hip hinges and squats. These are qualitative references. The other modes have no matched capture comparison.

## Leg angles

The measurement script reports three angles in degrees. `flex` is the control curve for tissue deformation. `solvedFlex` measures the sagittal projection of the thigh in the pelvis frame after fitting the leg to the foot target. `kneeFlex` measures the angle between thigh and shin, with zero at full extension. Negative hip angles indicate extension.

| Motion | Tissue input | Solved hip | Solved knee |
| --- | ---: | ---: | ---: |
| Flat walk | −10.1 to 29.7 | −12.5 to 35.1 | 7.0 to 63.5 |
| Heels, 8 cm | −4.7 to 25.8 | −5.9 to 33.3 | 5.0 to 53.5 |
| Run | −6.6 to 48.1 | −20.7 to 52.5 | 11.3 to 106.8 |
| Squat | 0.5 to 102.1 | 3.2 to 90.2 | 6.2 to 87.4 |

These ranges use the fixed cadences in the hip comparison below. The squat now uses an earlier forward hinge and less knee flexion. Its hip angle still falls about 12° short of the deep squat reference. The tissue inputs are separate control signals.

## Hip motion

![Walking from behind, running from a rear angle and squatting in profile](docs/media/hip-motion.gif)

The two-second preview uses the Brazilian profile with sportswear at 2 steps/s flat walking, 3 steps/s running and 0.5 squats/s. For comparison, run `node tools/measure-hips.mjs`. It measures the model without clothing to isolate the tissue response. The previous column uses commit `c9a18ef`. Both versions use the same sliders. The new profile places the surface landmarks closer together, so the changes reflect both shape and dynamics.

| Measurement | Previous | Current Brazilian | Published comparison |
| --- | ---: | ---: | ---: |
| Walk · lateral travel relative to waist, 12 Hz | 10.53 mm | 10.77 mm | 10.8 mm |
| Walk · vertical travel relative to waist, 12 Hz | 17.36 mm | 17.49 mm | 17.3 mm |
| Walk · marker line rotation, peak to peak, 12 Hz | 6.00° | 11.69° | 13.8° |
| Walk · peak hip flexion input | 29.7° | 29.7° | 29.6° |
| Run · maximum extension input | 6.6° | 6.6° | about 7° |
| Squat · peak hip flexion input | 102.1° | 102.1° | 102.4° |
| Squat · maximum anterior tilt | 10.6° | 24.7° | 10.7° |
| Squat · maximum posterior tilt | 10.7° | 0° | 10.8° |

The test uses a 120 Hz solver with 100% amplitude and speed. It discards four cycles and samples the fifth. A stride is two footfalls. Walk uses a 1.06 s stride for the paper comparison, run uses 2.6 steps/s and squat uses 0.45 repetitions/s. The UI starts at 1.7 steps/s for walking.

- **Walk.** [The walking study](https://www.jstage.jst.go.jp/article/fiber1944/41/1/41_1_T43/_pdf/-char/en) filmed 15 participants in close-fitting garments from behind. We subtract a posterior waist point from each surface marker and average peak-to-peak ranges across sides and all ten sampling offsets at 12 Hz. The full-rate ranges are 10.9 mm, 17.9 mm and 12.08°. The positive angle peak moved from 70% to 49% of the stride, about 13% of a stride after contact on that side. The timing is procedural. For the angle in section 3.6 the model still falls short. With roughly 163 mm separating the markers, a symmetric ±6.9° would require a height difference of about 20 mm at the peak. Increasing roll alone would compromise the vertical travel comparison. The Classic preset gives 11.99 mm, 15.02 mm and 11.21° at 12 Hz.
- **Local motion.** The in-app graph uses the moving pelvis frame. Its vertical surface excursions at the test settings changed from 8.2 to 7.2 mm walking, 34.3 to 33.0 mm running and 7.5 to 9.1 mm squatting. These are predictions. In the measurement output, `markerAngle12HzDeg` and `markerAngleRangeDeg` are peak-to-peak rotations at 12 Hz and solver rate respectively. The older `slope` field is half the full-rate range.
- **Run.** [Figure 5 of A Little Bit Faster](https://pure.roehampton.ac.uk/ws/files/860085/A_little_bit_faster_Lower_extremity_joint_kinematics_and_kinetics_as_recreational_runners_achieve_faster_speeds.pdf#page=5) informed the hip angle curve near 3 m/s. The tissue control curve peaks around 40° flexion in early stance and 48° in swing. The gait clock places contact at 34% of the internal cycle for one leg and half a cycle later for the other. The load peak follows contact by about 4% of a cycle. [Intramuscular EMG measurements](https://pubmed.ncbi.nlm.nih.gov/32563058/) support the stance-phase emphasis. The load curve is a control signal, not a recorded EMG trace. Cadence does not determine an exact treadmill speed.
- **Squat.** [Radiographic measurements of six participants](https://pubmed.ncbi.nlm.nih.gov/25506056/) informed the walking and squat angles. The flexion input peaks on either side of the deepest position as the pelvis rolls back. Angle extrema are tuning targets, not a fit to the full time history. A reciprocal depth scale approximates bulk redistribution during flexion. Local mesh constraints and the leg blend can change the final volume.

These are tuning targets. No independent 3D soft-tissue data were available for the running or squat comparisons. Garment support, surface landmarks, camera projection and participant differences limit the comparison.

### Layer motion comparison

The table compares the Brazilian profile at commit `b52cc7b` with the coupled layers at their defaults. Both runs use the fifth cycle, no clothing, a 120 Hz solver and the cadences above. The heels test uses the same stride time as flat walking with an 8 cm heel. Vertical range averages the two peak-to-peak excursions relative to the pelvis. Coordinate RMSE compares the two versions at matching times, pooling both sides and all three axes after subtracting each settled position.

| Motion | Previous vertical range | Current vertical range | Coordinate RMSE between versions |
| --- | ---: | ---: | ---: |
| Flat walk | 7.13 mm | 7.23 mm | 0.09 mm |
| Walk in heels | 5.67 mm | 5.86 mm | 0.07 mm |
| Run | 32.32 mm | 32.96 mm | 0.33 mm |
| Squat | 9.00 mm | 9.06 mm | 0.11 mm |

For flat walking relative to the waist at 12 Hz, vertical travel moved from 17.29 to 17.49 mm, slightly farther from the published 17.3 mm. Rotation moved from 11.61° to 11.69°, slightly closer to 13.8°. The small differences between model versions provide no independent validation of the layer parameters.

The remaining sections concern the original chest simulator.

## Conditions

The comparisons below use the original fixed presets. Full body reuses their leg trajectories and adds procedural arm swing, breathing and head motion. Treadmill speed in km/h equals stride length in cm times steps per second times 0.018. Its belt and planted foot use the same phase. The upper-limb animations, incline response and transition to running at 7.5 km/h are visual approximations without independent motion-capture validation.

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
