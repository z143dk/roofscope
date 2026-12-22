---
status: draft
---

# Design brief: RoofScope (Round 3 — AR Roof Measure & Estimate Loop)

<!-- Fresh Round 3 design brief for Learn AR with SPECS (approved Dec 22, 2026; deadline Jan 25, 2027 5 PM ET). Replaces the Round 2 inspection-marker brief. -->

## The one spatial moment
A roofing estimator wearing SPECS looks directly at a sloped roof section, pinches to drop real-scale 3D corner pins connected by bright virtual tape lines right on the roof plane, closes the facet to see its pitch-adjusted square footage and roofing squares anchored over the slope, and pinches **Estimate** to review a complete itemized material takeoff and cost range without putting down tools or opening a phone.

## Why it belongs on glasses
- Uses: **shares your view**, **draws in the world**, and **leaves your body free**.
- Why it's better than the phone or laptop version: Measuring a roof on-site normally requires juggling a tape measure or climbing ladders, jotting dimensions on paper or a phone, and manually converting raw lengths into sloped squares, shingle bundles, underlayment rolls, and cost ranges back at a desk. Glasses keep the estimator's hands free and eyes on the roof plane while drawing real-scale tape spans directly on the surface and computing the full estimate on demand.

## Product or overlay
- Type: **overlay** — draws world-anchored 3D measurement vertices, tape segments, and area badges directly on real roof planes (for roofing estimators, storm-damage adjusters, and exterior contractors).
- What the real version would sense: Real exterior roof planes and gable slopes via SPECS world-mesh surface ray hits, using the 3D polygon's Newell normal to infer roof pitch automatically.
- Stand-in for the preview:
  - **Roof surface:** A clearly labeled real-scale **Preview Stand-In Roof Deck** (`240 cm × 180 cm`, tilted at `26.57°` = `6/12` pitch, positioned ~190 cm in front of the user with a physics collider, `Interactable`, and bright additive wireframe outline). Estimators can walk around it with WASD and click directly on the roof plane or aim with the center reticle and click **Drop Point**.
  - **Surface miss fallback:** If the gaze ray hits no collider, the reticle places points at a deterministic **200 cm (2.0 m)** distance along the camera look ray (`-Z` in Lens Studio).
  - **Pricing rates:** Hard-coded sample U.S. residential material and labor unit rates per roofing square (`Architectural Asphalt`, `3-Tab Asphalt`, `Standing Seam Metal`), explicitly labeled on the Estimate panel as sample preview reference pricing.

## Where things live
- Where the user is looking during the main task: Ahead at the sloped roof plane (~160–240 cm away), keeping the center of view completely unobstructed.
- **Preview Stand-In Roof Deck:** World-anchored ~190 cm in front of the start pose, centered slightly below eye level (eave ~100 cm height, sloping up at `26.57°` = `6/12`), `240 cm` wide × `180 cm` rake length, with an obvious bright header banner: `PREVIEW STAND-IN ROOF DECK (6/12 • 26.6°)`.
- **Surface Reticle & Span Readout:** Bright additive cyan-white dot (~1.5 cm visual diameter at 1 m) seated on the live raycast hit point (or 200 cm fallback), with a small live span readout (`Span: 7' 10"`) beside it once at least one corner is placed.
- **3D Corner Pins, Tape Lines, & Edge Labels:** World-anchored directly on the roof plane (`3.6 cm` corner pins, `1.2 cm` bright cyan draft tape lines turning bright emerald once closed, plus midpoint `ft' in"` labels floating `4.5 cm` above each edge).
- **Facet Badge:** World-anchored `8 cm` above the centroid of each closed roof facet, displaying `Facet 1 • 46.5 sq ft (0.47 sq) • Pitch 6/12`.
- **Compact Measure Control Dock:** Positioned ~90 cm away and ~18 cm below eye level (~38 × 11 cm `(default)`), well inside SPECS' narrow 37° × 32° view without blocking the roof plane. Holds big, forgiving UIKit buttons: **Drop Point**, **Undo**, **Close Plane**, **Pitch**, **Material**, and **Estimate**, plus a compact status line.
- **Estimate Summary Panel:** Hidden during measurement; appears centered ~110 cm in front of the user and `8 cm` below eye level (~62 × 44 cm, inside Snap's 53 × 77 cm usable envelope at 110 cm) when **Estimate** is pinched. Lists every closed facet, total sloped sq ft, order squares (with waste %), itemized materials (bundles/panels, underlayment rolls, drip edge/starter, ridge cap), sample USD material/labor cost range + disclaimer, and four big UIKit buttons: **Material**, **Waste %**, **Resume**, and two-pinch **Reset / Sure?**.

## Hands and input
- **Drop corner:** Pinch **Drop Point** on the Measure Control Dock (or click/pinch directly on the Preview Stand-In Roof Deck) to place the next 3D corner. Duplicate points closer than `15 cm` are rejected cleanly.
- **Undo corner:** Pinch **Undo** on the dock to pop the last draft corner.
- **Close roof plane:** Pinch **Close Plane** once ≥ 3 corners are placed to lock the facet, infer pitch, and compute area & squares.
- **Adjust pitch:** Pinch **Pitch** on the dock to cycle `4/12 → 6/12 → 8/12 → 10/12 → 12/12` and watch the active facet's sloped sq ft recalculate immediately.
- **Open estimate:** Pinch **Estimate** on the dock once ≥ 1 facet is closed.
- **Recalculate material & waste live:** Pinch **Material** (`Arch. Shingle` / `3-Tab Asphalt` / `Metal Seam`) or **Waste %** (`10%` / `15%` / `20%`) inside the Estimate panel.
- **Add another facet:** Pinch **Resume** inside the Estimate panel to return to measurement with all saved facets intact.
- **Clear session:** Two-pinch **Reset** inside the Estimate panel — first pinch arms (**"Sure?"**), second pinch clears all facets, draft points, and visuals.
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: None required in Round 3 — every action is a single reliable SIK/UIKit pinch target that works identically with the mouse in Interactive Preview and LEAF.

## When things show
- **Surface Reticle & Live Rubber-Band Tape:** Visible during active measurement; hides automatically while the Estimate Summary Panel is open.
- **3D Corner Pins, Tape Lines, & Facet Badges:** Appear immediately as corners are dropped and closed; remain world-anchored until a confirmed two-pinch **Reset**.
- **Measure Control Dock:** Visible during measurement; hides cleanly while the Estimate Summary Panel is open so the two panels never overlap.
- **Estimate Summary Panel:** Hidden by default during measurement; appears only when **Estimate** is pinched; hides when **Resume** is pinched or after a confirmed **Reset**.
- If something needs attention out of view: None — the stand-in roof plane and compact dock sit together in front of the user, and every closed facet is summarized on the Estimate panel.

## Done criteria
Each one can be checked in Lens Studio's Interactive Preview and via LEAF tests (`Assets/Tests/RoofScopeR3/`):
1. Launch RoofScope in Interactive Preview and confirm the clearly labeled **Preview Stand-In Roof Deck (6/12)**, reticle, and compact lower-view Measure Control Dock render clearly on the additive display without blocking center view.
2. Drop 4 corners around the sloped roof deck, test **Undo** on a mis-placed corner and re-drop it, and verify live 3D tape lines and midpoint `ft' in"` labels appear between vertices.
3. Pinch **Close Plane** and confirm the outline turns emerald, a world-anchored **Facet 1** badge displays accurate sloped sq ft and inferred `6/12` pitch, and cycling **Pitch** updates the facet's sloped area live.
4. Pinch **Estimate** to open the Estimate Summary Panel centered ~110 cm ahead; verify itemized materials (shingle bundles, underlayment rolls, drip edge/starter, ridge cap) and the sample USD range render legibly, then cycle **Material** (`Standing Seam Metal`) and **Waste %** (`15%`) to verify live recalculation.
5. Pinch **Resume** to confirm Facet 1 stays intact, add a second facet, reopen **Estimate** to confirm 2-facet totals, and perform the two-pinch **Reset → Sure?** confirmation to clear all state cleanly — with all 3 LEAF scenarios in `RoofScopeR3LeafIndex` passing.

## Out of scope
- No cloud sync, backend pricing API, user accounts, or PDF export.
- No live camera/SnapML roof segmentation or automatic gutter/chimney detection (replaced by explicit corner placement + stand-in sloped roof deck in preview).
- No multi-user Connected Lenses or cross-session persistence.
- No people recording, tracking, or identification.

## Risks and open questions
- **Outdoor sunlight legibility & additive optics:** High-contrast cyan/emerald/white visuals are chosen for additive displays, but bright outdoor roof sunlight legibility and long-session neck comfort remain **feel unproven** until tested on physical SPECS hardware.
- **Real-world world-mesh depth accuracy at roof distance:** Preview verifies 3D Newell-plane projection math (`logic proven`), whereas real outdoor roof-mesh noise at 3–6 m distance and real hand-pinch precision remain **feel unproven**.
- **Sample pricing disclaimer:** Static U.S. reference rates prove the end-to-end estimate UX (`logic proven`), not live contractor bidding accuracy.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Wire the existing fresh Round 3 TypeScript scripts under `Assets/Scripts/RoofScopeR3/` and LEAF scenarios under `Assets/Tests/RoofScopeR3/` into `Assets/Scene.scene`, verify all visuals in Interactive Preview, and run every LEAF scenario.
- Report which LEAF scenarios pass and which done criteria still need manual confirmation.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the control dock 10 cm lower. Make the Close Plane button wider. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 2 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
