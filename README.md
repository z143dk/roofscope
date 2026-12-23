# RoofScope — Learn AR with SPECS (Round 3 Fresh Rebuild)

**RoofScope (Round 3)** is a ground-up spatial AR roof measurement and material/cost estimation Lens designed for **Snap Spectacles (SPECS)** and built for **Learn AR with SPECS — Round 3** (approved Dec 22, 2026; submission deadline Jan 25, 2027, 5:00 PM ET).

> **Verification Status — Lens Studio 5.25.1 Interactive Preview & LEAF Verified (`round-3-rebuild`)**
> - **Pure Core Engine Tests:** `node --test tests/roofscope-r3.test.mjs` — **6/6 PASS**.
> - **Lens Studio 5.25.1.26112106 + CLAD Scene Wiring:** All 7 Round 3 SceneObjects (`RoofScopeApp`, `PreviewRoofStandIn`, `RoofSurfaceReticle`, `RoofPolygonVisualizer`, `MeasureControlDock`, `EstimateSummaryPanel`, `RoofScopeR3LeafIndex`), 10 UIKit 4.0 buttons, box collider, and additive-safe unlit materials wired into `Assets/Scene.scene`; **0 TypeScript compile errors** and **0 runtime errors** in SPECS 27 Interactive Preview.
> - **LEAF Preview Scenarios (`RoofScopeR3LeafIndex`):** **3/3 PASS** (`roofscope-r3-measure-close-facet`, `roofscope-r3-estimate-material-waste`, `roofscope-r3-multifacet-reset`).
> - **Interactive Preview Walkthrough:** All 5 Done Criteria in `devpost/design-brief.md` verified interactively in SPECS 27 Preview (`logic proven`; real SPECS hardware sunlight/comfort remains `feel unproven`). See [`devpost/lens-studio-verification-steps.md`](devpost/lens-studio-verification-steps.md) for the runbook.

---

## Prior-Idea Disclosure (Round 2)

RoofScope was previously explored as an early concept in **Learn AR with SPECS Round 2** (preserved on the `main` branch at commit `086a79d` for audit transparency).

- **What Round 2 was:** An inspection marker-pinning, category-tagging, and voice-note checklist prototype where **roof measurements were explicitly out of scope** (`"No measurements in v1"`).
- **What Round 3 is:** A **100% fresh, clean-room rebuild written in-window starting Dec 22, 2026**, focused on one complete end-to-end **3D roof measurement, pitch-adjusted area calculation, roofing-square takeoff, and material/labor cost estimate loop**.
- **Code reuse policy:** **Zero Round 2 scripts, tests, materials, meshes, or custom scene objects were reused.** All Round 2 custom assets were removed from the `round-3-rebuild` branch and every TypeScript file under `Assets/Scripts/RoofScopeR3/` and `Assets/Tests/RoofScopeR3/` was authored from scratch for Round 3. See [`devpost/prior-idea-disclosure.md`](devpost/prior-idea-disclosure.md) for the full disclosure statement.

---

## End-to-End Roof Measure & Estimate Loop

1. **Aim & Drop Corners:** Look at roof corners on the real-scale preview stand-in sloped roof deck (or any surface collider / 2.0 m fallback ray) and pinch **Drop Point** (or click directly on the roof plane in Interactive Preview) to place world-anchored 3D corners with live additive-bright tape lines and segment lengths (`ft' in"`).
2. **Undo / Refine:** Pinch **Undo** to remove a mis-placed corner without restarting the plane.
3. **Close Plane:** Once 3+ corners are placed, pinch **Close Plane** to lock the 3D facet, infer pitch from the 3D plane normal (or apply the chosen pitch), compute true sloped sq ft and roofing squares (`1 square = 100 sq ft`), and anchor a floating **Facet Badge** above the roof centroid.
4. **Add Multi-Facet Measurements (Optional):** Pinch **Drop Point** again to measure a second slope; all closed facets accumulate automatically.
5. **Review Full Estimate:** Pinch **Estimate** to summon the centered, additive-safe **Estimate Summary Panel** (~110 cm away, slightly below eye level) showing:
   - Per-facet sloped area & pitch
   - Total sloped sq ft, raw squares, and waste-adjusted order squares
   - Itemized takeoff: Shingle/Metal units, Synthetic Underlayment rolls, Drip Edge & Starter sticks, and Ridge Cap bundles
   - Materials + Labor subtotal and ±10% sample USD cost range (clearly labeled as preview reference rates)
6. **Live Recalculation & Safe Reset:** Cycle **Material** (`Architectural Shingle`, `3-Tab Asphalt`, `Standing Seam Metal`) and **Waste %** (`10%`, `15%`, `20%`) directly inside the Estimate panel to see instant updates, **Resume** to add another facet, or use the two-pinch **Reset → Sure?** confirmation to clear the session cleanly.

---

## Repository Structure

```text
roofscope/
├── roofscope.esproj                           # Lens Studio 5.25.1 SPECS project manifest
├── tsconfig.json                              # Lens Studio TypeScript config
├── Assets/
│   ├── Scene.scene                            # Cleaned scene (Base Template + SIK + UIKit + LEAF bridge only)
│   ├── Render/                                # Base Template render target, camera texture, HDR
│   ├── Scripts/RoofScopeR3/
│   │   ├── Core/                              # Pure ES2021 geometry, takeoff, and state engine (unit-tested)
│   │   │   ├── RoofEstimateModels.ts
│   │   │   ├── RoofGeometryMath.ts
│   │   │   ├── RoofEstimateCalculator.ts
│   │   │   └── MeasureSessionState.ts
│   │   └── Runtime/                           # Lens Studio BaseScriptComponent controllers (SIK + UIKit)
│   │       ├── RoofScopeAppController.ts
│   │       ├── RoofSurfaceReticle.ts
│   │       ├── RoofPolygonVisualizer.ts
│   │       ├── MeasureControlDock.ts
│   │       ├── EstimateSummaryPanel.ts
│   │       └── PreviewRoofStandIn.ts
│   └── Tests/RoofScopeR3/                     # Brand-new LEAF test scenarios
│       ├── RoofScopeR3LeafIndex.ts
│       ├── MeasureAndCloseFacetScenario.ts
│       ├── EstimateMaterialAndWasteScenario.ts
│       └── MultiFacetAndResetScenario.ts
├── Packages/                                  # Official Snap SDK packages (InteractionKit, UIKit, Leaf, etc.)
├── tests/
│   └── roofscope-r3.test.mjs                  # Automated Node unit tests for the Core engine
└── devpost/
    ├── design-brief.md                        # Fresh Round 3 design brief for CLAD
    ├── project-description.md                 # Devpost submission write-up draft
    ├── prior-idea-disclosure.md               # Round 2 prior-idea & clean-room disclosure
    ├── demo-script.md                         # Under-2-minute preview demo video script
    ├── checklist.md                           # Pre-submission review & verification checklist
    └── lens-studio-verification-steps.md      # Exact local Lens Studio + CLAD + LEAF verification guide
```

---

## Running Core Engine Tests (Cloud / Local Node)

```bash
node --test tests/roofscope-r3.test.mjs
```

For full Lens Studio Interactive Preview & LEAF verification on Daniel's local machine, follow [`devpost/lens-studio-verification-steps.md`](devpost/lens-studio-verification-steps.md).
