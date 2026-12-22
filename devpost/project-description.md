# Devpost Project Description Draft — RoofScope (Round 3)

> **Status:** Draft ready for Daniel's review after Lens Studio Interactive Preview verification and demo recording. Do not submit until preview verification checkboxes are complete.

---

## Elevator Pitch / Tagline
Hands-free AR roof measurement and instant material/cost estimation for Snap Spectacles — drop 3D corners right on a roof slope, calculate pitch-adjusted squares in place, and review an itemized takeoff without touching a phone.

## Inspiration
Roofing estimators and storm-damage adjusters still bridge an awkward gap between the physical roof and the estimate sheet: measuring dimensions on-site while balancing tools or climbing ladders, jotting rough notes on a phone or clipboard, and manually converting raw lengths into sloped roofing squares, waste allowances, shingle bundles, underlayment rolls, drip edge, and labor ranges back at a desk.

**RoofScope** brings that entire measure-to-estimate loop directly onto **Snap Spectacles (SPECS)** so the estimator keeps their eyes on the roof plane and hands free while world-anchored tape lines and live estimates appear where the work actually happens.

> **Prior-Idea Disclosure (Round 2):** An earlier RoofScope concept was submitted in Learn AR with SPECS Round 2 as a marker-pinning, tagging, and voice-note inspection prototype where measurements were explicitly out of scope. This Round 3 submission is a **100% fresh clean-room rebuild written in-window starting Dec 22, 2026**, focused on an end-to-end 3D roof measurement and estimation workflow with zero reused Round 2 code. Full details are in `devpost/prior-idea-disclosure.md`.

## What It Does
RoofScope delivers one focused, complete **roof measure-and-estimate loop** built for SPECS' additive display and narrow 37° × 32° field of view:

1. **Real-Scale 3D Corner Placement:** Aim at roof corners (demonstrated in Lens Studio Interactive Preview on a clearly labeled real-scale `240 cm × 180 cm`, `6/12` sloped stand-in roof deck, with a 2.0 m fallback ray on misses) and pinch **Drop Point** (or pinch directly on the roof plane) to place world-anchored corner pins connected by additive-bright cyan tape lines and live `ft' in"` dimension readouts.
2. **Forgiving Editing:** Pinch **Undo** at any time to pop a misplaced corner without restarting the facet.
3. **3D Plane Area & Pitch Inference:** Pinch **Close Plane** once 3+ corners are placed. RoofScope computes the polygon's best-fit 3D plane using Newell's normal method, projects the vertices onto an orthonormal 2D plane basis for accurate Shoelace surface area, classifies eaves/ridges/rakes, infers the closest standard residential pitch (`4/12`–`12/12`), and anchors a bright emerald **Facet Badge** (`sq ft`, roofing squares, and pitch) directly above the slope.
4. **Multi-Facet Accumulation:** Measure one slope or multiple roof planes; every closed facet accumulates automatically into the project total.
5. **On-Demand Itemized Estimate Panel:** Pinch **Estimate** to summon a centered summary panel (~110 cm away, slightly below eye level) showing per-facet areas, total sloped sq ft, raw vs. waste-adjusted roofing squares, itemized quantities (shingle bundles or metal panel squares, synthetic underlayment rolls, 10 ft drip edge/starter sticks, ridge cap bundles), and a transparent sample USD material + labor range.
6. **Live Material & Waste What-Ifs + Safe Reset:** Pinch **Material** (`Architectural Shingle`, `3-Tab Asphalt`, `Standing Seam Metal`) or **Waste %** (`10%`, `15%`, `20%`) inside the Estimate panel to watch quantities and cost ranges recalculate immediately, **Resume** to keep measuring, or use the two-pinch **Reset → Sure?** guard to clear the session cleanly.

## How We Built It
- **Architecture:** Clean separation between a pure ES2021 TypeScript domain engine (`Assets/Scripts/RoofScopeR3/Core/`) and thin Lens Studio 5.25.1 runtime controllers (`Assets/Scripts/RoofScopeR3/Runtime/`) built on **Spectacles Interaction Kit (SIK)** and **UIKit**.
- **3D Geometry & Takeoff Engine:** Written from scratch in centimeters (Lens Studio native units) with exact `30.48 cm/ft` conversion, Newell's plane normal estimation, 3D-to-2D orthonormal projection, Shoelace area, pitch slope multipliers ($\sqrt{1 + (\text{rise}/12)^2}$), edge classification, and residential roofing takeoff rounding.
- **Automated Testing:**
  - Pure Core unit test suite (`tests/roofscope-r3.test.mjs`) verifying geometry math, sloped vs. flat pitch scaling, material takeoffs, multi-facet aggregation, and two-pinch reset transitions.
  - Lens Studio **LEAF** scenarios (`Assets/Tests/RoofScopeR3/`) testing end-to-end facet measurement, live material/waste recalculation, and multi-facet resume/reset inside Lens Studio. *(Pending Daniel's local Lens Studio execution — update this bullet with exact pass counts once run.)*

## What Is Proven vs. Unproven
Following Learn AR with SPECS honesty guidelines:
- **Logic Proven (once preview & LEAF verification completes):** 3D polygon projection math, pitch inference and override scaling, roofing square/bundle/underlayment/drip-edge/ridge-cap takeoff calculations, multi-facet totals, live material/waste switching, and two-pinch safe reset.
- **Feel Unproven (requires physical SPECS hardware):** Outdoor sunlight legibility on additive optics, real-world world-mesh depth noise at 3–6 m roof distances, hand-tracking pinch precision while wearing work gloves, and ergonomics over a 20-minute roof walk.
- **Stand-Ins Used in Preview:** A clearly labeled virtual `6/12` sloped roof test deck stands in for a physical exterior roof plane, and static U.S. residential reference unit prices stand in for live regional supplier quotes.

## Challenges We Ran Into
- Designing for SPECS' narrow ~37° × 32° field of view and additive display meant keeping the measurement dock compact below eye level, hiding the Estimate panel until requested, and choosing bright cyan/emerald/white visuals rather than dark panels that turn transparent.
- Handling Lens Studio's right-handed camera convention (where a camera faces `-Z` / `transform.back`) carefully in raycasting and panel placement so reticles and panels always spawn in front of the user.
- Ensuring 3D polygon area works accurately both on sloped 3D stand-in planes (without double-multiplying pitch!) and on flat preview surfaces when users test on a room floor or wall.

## What's Next
- On-device SPECS testing outdoors to validate world-mesh accuracy on real shingles and sunlight contrast tuning.
- Adding roof-feature deductions (skylights, chimneys) and local contractor rate presets.
- Exporting structured takeoff JSON/CSV summaries via a companion mobile handoff once the estimator is safely back on the ground.
