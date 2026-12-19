# Physics model

[Architecture](ARCHITECTURE.md) · [Measurements and sources](MOTION.md) · [Regression tests](test/)

JiggleLab models deformable tissue and garment motion for visual experiments. The controls combine physical units with empirical response parameters. A stiffness slider value is not a measured elastic modulus. The strain map and force arrows cannot establish injury risk.

## Units and frames

| Quantity | Internal convention |
| --- | --- |
| Coordinates | Centimetres, X lateral, Y up, Z forward. The rear surface extends toward negative Z. |
| Time | Seconds. Tissue step `dt = 1 / hz`, normally 1/120 s, with four solver iterations. |
| External acceleration | Inputs in m/s², converted to cm/s². Normal gravity drives Y at −981 cm/s². |
| Material | Base mass in kg, density in kg/m³. Shape and density scale mass separately for each side. |
| Chart | Relative displacement in mm, velocity in cm/s, acceleration in m/s². It samples surface markers in the torso or pelvis frame. |

[Motion](src/motion.js) generates a target pose from phase, cadence and manual input. A filtered pose feeds a separate `TorsoFrame` for each moving frame. For local position `x`, velocity `v`, world origin `o` and rotation `R`, the inertial drive follows

```text
Rᵀ (gravity − external acceleration − o″ − R″ x − 2 R′ v)
```

Finite differences operate on basis vectors rather than wrapped Euler angles. Moving the model changes the sampled accelerations. Orbiting the camera alone should leave them unchanged. Reset frame history after discontinuous pose changes to avoid a spurious impulse.

## Soft bodies

[physics.js](src/physics.js) builds one `Tissue` per side. For resolution N there are `(N+1)² × (ceil(N/2)+1)` nodes. The attachment plane has zero inverse weight. The remaining lattice uses edge lengths and signed tetrahedral volumes as constraints. Node references in packed solver arrays are offsets into XYZ triplets.

1. **Settle.** Reset to rest and settle each pair under the selected gravity and external accelerations. Save the resulting marker as the displacement baseline. Changing a load later can move the mean away from zero.
2. **Bulk motion.** Three coupled damped modes approximate shear and compression. Mobility grows with depth from the fixed wall. Ligament stiffness, size, density, viscosity, clothing support and muscle activation influence the response.
3. **Local dynamics.** Subtract the prior bulk offset and its velocity, predict local motion under the remaining drive and elastic return, then iterate constraints. Edge compliance depends on extensibility, stiffness, core fraction and skin. Fabric resists extension more than buckling.
4. **Contact.** Project grip, pressure and finger constraints, with wall, seat and travel limits. Restore the new bulk offset and update velocities. Medial contact between the hip bodies runs after both have advanced.
5. **Surface.** [sculpt.js](src/sculpt.js) interpolates solver displacement onto the render surface. Fine finger-pad corrections are applied after interpolation and need not appear in marker traces.

For constraint error C, gradient g, inverse weights w, accumulated multiplier λ and step-scaled compliance α, the XPBD correction has the form

```text
Δλ = (−C − α λ) / (Σ wᵢ |gᵢ|² + α)
Δxᵢ = wᵢ gᵢ Δλ
```

Multipliers accumulate within a time step and reset for the next one. The tetrahedral constraint uses the scalar triple product, six times signed volume, consistently at rest and during projection. Volume preservation is approximate. Contact, limited iteration counts, shape offsets and render interpolation can change visible volume.

## Pelvis and legs

[hips.js](src/hips.js) uses a shared control set for two independent bodies. A full walk or run stride spans two footfalls. Phase curves drive flexion and a filtered load pulse near stance. Squat flexion peaks around the deepest position as the pelvis rolls back. The thighs turn outward, and the extension phase increases recruitment.

Flexion widens and lengthens the posterior envelope. The reciprocal depth factor `1 / ((1 + widen) × (1 + lengthen))` redistributes bulk. This is an approximate deformation layered on the local solver. Muscle fraction changes core stiffness. Muscle and fat currently share one lattice per side. The leg blend, paired medial contacts and seat plane are approximations.

## Garments and touch

[Drape](src/drape.js) samples a coarse constraint lattice from a garment surface. It predicts motion, solves stretch and bend constraints, projects against skin and neighboring fabric, then commits velocity. The fine surface interpolates offsets, adds folds and receives a second contact pass. Cloth has its own elapsed-time subdivision. Its update count can differ from the tissue solver's.

[SkinContact](src/contact.js) samples tangent planes on the moving skin. [SelfContact](src/selfContact.js) checks nearby cloth primitives and a final surface pass separates close points. Upper and lower panels in combined mode solve separately. Support feeds back through garment settings and fit, rather than integrating measured pressure at every contact.

A grasp binds skin patches using rest coordinates. Spherical presses and articulated finger pads use live positions. Sliding cloth changes the contact reference, with friction and gravity controlling slip. Detaching a strap releases anchors. Opening a clasp changes connectivity. Whole-garment removal follows a guided path.

## How to evaluate a change

- Compare `node tools/measure.mjs` and `node tools/measure-hips.mjs` before and after. Keep reference frame, camera, geometry, support, cadence, amplitude and solver settings fixed. Distinguish the waist-relative camera comparison from the pelvis-relative chart.
- Inspect phase, direction, peak speed, amplitude on all axes and settling after a release. Compare a supported case as well as an unsupported one.
- Exercise the same case at different solver frequencies and check for finite coordinates, fixed attachments, sustained drift and visible clipping. Add a regression in the relevant [test suite](test/).
- Retain the distinction between tuning observations and independent validation. [MOTION.md](MOTION.md) documents the datasets, residual errors and comparison limits.
