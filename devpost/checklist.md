# Submission Readiness Checklist — RoofScope (Round 3)

**Target:** Learn AR with SPECS — Round 3  
**Deadline:** **January 25, 2027, 5:00 PM ET**  
**Owner:** Daniel (manual review & final submission — no automated submission performed)

---

## 1. Clean-Room & Rules Compliance
- [x] Created dedicated clean branch (`round-3-rebuild`) preserving Round 2 baseline (`main` @ `086a79d`) for audit transparency.
- [x] Removed 100% of Round 2 scripts, tests, custom materials/meshes, and Round 2 custom SceneObjects from `round-3-rebuild`.
- [x] Authored 100% new Round 3 TypeScript core engine, Lens Studio runtime controllers, and LEAF scenarios in-window (Dec 22, 2026+).
- [x] Documented Round 2 prior-idea disclosure in both [`README.md`](../README.md) and [`devpost/prior-idea-disclosure.md`](prior-idea-disclosure.md).
- [ ] Daniel reviews and merges `round-3-rebuild` into `main` (or pushes `round-3-rebuild` and verifies public GitHub repo state before submission).

## 2. Cloud-Verified Code & Tests (Completed in Cloud VM)
- [x] Pure 3D roof geometry math (`RoofGeometryMath.ts`) implemented in centimeters (cm) with Newell's plane normal + Shoelace projection.
- [x] Pitch scaling, material takeoff, and cost range calculator (`RoofEstimateCalculator.ts`) implemented with explicit sample-pricing disclaimer.
- [x] Reactive session state machine (`MeasureSessionState.ts`) implemented covering drop, undo, close, pitch/material/waste cycle, multi-facet, resume, and two-pinch reset.
- [x] Automated Node unit test suite (`tests/roofscope-r3.test.mjs`) passes 100% with zero failures.
- [x] TypeScript type-checking of core modules passes cleanly with zero errors.

## 3. Local Lens Studio + CLAD + Preview Verification (**REQUIRED — NOT YET RUN**)
> **FLAG:** Lens Studio desktop and CLAD MCP tools are not available in this cloud VM. Daniel must complete every box below locally before submitting! Follow [`devpost/lens-studio-verification-steps.md`](lens-studio-verification-steps.md).

- [ ] Open `roofscope.esproj` in **Lens Studio 5.25.1+** on local machine.
- [ ] Confirm `lens-studio` MCP server and `ls-clad` (CLAD) plugin are connected.
- [ ] Run CLAD against `devpost/design-brief.md` to create & wire the Round 3 SceneObjects (`RoofScopeApp`, `PreviewRoofStandIn`, `RoofSurfaceReticle`, `RoofPolygonVisualizer`, `MeasureControlDock`, `EstimateSummaryPanel`, `RoofScopeR3LeafIndex`) in `Assets/Scene.scene` with UIKit buttons, colliders, and additive-safe unlit materials.
- [ ] Verify zero TypeScript / Lens Studio Logger errors on Play.
- [ ] Run all 3 LEAF scenarios in `RoofScopeR3LeafIndex` and record pass results:
  - [ ] `roofscope-r3-measure-close-facet` — PASS
  - [ ] `roofscope-r3-estimate-material-waste` — PASS
  - [ ] `roofscope-r3-multifacet-reset` — PASS
- [ ] Walk around in **Interactive Preview** (WASD + mouse) and verify all 5 Done Criteria in `devpost/design-brief.md`:
  - [ ] Stand-in 6/12 roof deck, reticle, and lower dock are clear and legible on additive background.
  - [ ] Drop 4 corners + Undo + re-drop shows live tape lines & `ft' in"` labels.
  - [ ] Close Plane locks emerald outline + Facet 1 badge (`6/12` inferred) + live Pitch cycle works.
  - [ ] Estimate panel opens ~110 cm ahead, readable, live Material & Waste % toggles update bundles and USD range.
  - [ ] Resume keeps Facet 1, second facet accumulates cleanly, two-pinch `Reset → Sure?` clears everything.
- [ ] Update `README.md` and `devpost/project-description.md` to replace the "Pending" flag with the verified Lens Studio preview & LEAF pass results.

## 4. Demo Video & Devpost Submission (Daniel Executes)
- [ ] Record demo video following [`devpost/demo-script.md`](demo-script.md) — confirm length is **under 2 minutes**.
- [ ] Upload demo video to YouTube (public) and double-check audio/legibility.
- [ ] Capture 2–3 clean screenshots from Interactive Preview (measuring corners on roof deck, closed facet badge, Estimate Summary panel) for the Devpost gallery.
- [ ] Confirm GitHub repo `z143dk/roofscope` is **Public** and contains the verified Lens Studio project + `devpost/` folder.
- [ ] Paste final reviewed text from `devpost/project-description.md` and disclosure snippet from `devpost/prior-idea-disclosure.md` into Devpost.
- [ ] Final sanity check & submit on Devpost before **Jan 25, 2027 5:00 PM ET**.
