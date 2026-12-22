# Local Lens Studio + CLAD + Preview Verification Runbook

> **Why this file exists:** The cloud environment used to scaffold and unit-test RoofScope Round 3 does not have Lens Studio desktop or the `lens-studio` / CLAD MCP server installed. **Interactive Preview verification has NOT been performed yet.** Follow these exact steps on your local machine with Lens Studio 5.25.1+ to wire the scene via CLAD, verify end-to-end in Interactive Preview, and run all LEAF tests.

---

## Step 1: Pull the `round-3-rebuild` Branch Locally

Once you push/fetch the `round-3-rebuild` branch to your machine:

```bash
git fetch origin
git checkout round-3-rebuild
```

Verify the pure Core unit tests pass locally (requires Node.js 22+):

```bash
node --test tests/roofscope-r3.test.mjs
```

Expected: all unit tests pass with exit code `0`.

---

## Step 2: Open the Project in Lens Studio 5.25.1+

1. Launch **Lens Studio 5.25.1** (or newer SPECS-compatible version).
2. Open `roofscope.esproj`.
3. Wait for Lens Studio to regenerate `Cache/` and `Support/` and compile the new TypeScript files under:
   - `Assets/Scripts/RoofScopeR3/Core/`
   - `Assets/Scripts/RoofScopeR3/Runtime/`
   - `Assets/Tests/RoofScopeR3/`
4. Check the **Logger** panel: confirm **0 TypeScript compile errors** across all 14 new `.ts` files.
   - Note: `Assets/Scene.scene` has already been cleaned of all Round 2 custom objects while preserving the 6 official Snap/Base Template objects (`ThemeManager`, `Camera Object`, `Lighting`, `InteractionKit`, `AiPreviewAgent Handler`, `LEAF Plugin Bridge`).

---

## Step 3: Wire the Round 3 Scene via CLAD

Start your coding agent (Claude Code / Codex / Cursor) inside the `roofscope/` project folder with Lens Studio open, confirm `lens-studio` MCP and the `ls-clad` plugin are connected, and paste this prompt:

> Read `devpost/design-brief.md` and inspect the already-written Round 3 scripts in `Assets/Scripts/RoofScopeR3/` and LEAF tests in `Assets/Tests/RoofScopeR3/`. Do NOT reuse or re-add any Round 2 files. Wire the Round 3 SceneObjects in `Assets/Scene.scene` cleanly:
> 1. `RoofScopeApp` with `RoofScopeAppController` (high in Scene Hierarchy so it initializes first).
> 2. `PreviewRoofStandIn` (~190 cm in front of the start camera, 240 cm × 180 cm sloped box/plane tilted at 26.57° for 6/12 pitch, with `ColliderComponent`, SIK `Interactable`, bright additive wireframe/grid visual, and `standInBannerText` wired to `PreviewRoofStandIn`).
> 3. `RoofSurfaceReticle` with bright cyan additive dot visual (~1.5 cm at 1 m) and `spanReadoutText` wired to `RoofSurfaceReticle`.
> 4. `RoofPolygonVisualizer` with a parent `VisualRoot`, primitive sphere (`cornerPinMesh`), primitive unit box/cylinder (`tapeSegmentMesh`), bright cyan unlit `draftTapeMaterial`, and bright emerald unlit `closedFacetMaterial`.
> 5. `MeasureControlDock` positioned ~90 cm away and ~18 cm below eye level with 6 large UIKit `Button` components (`Drop Point`, `Undo`, `Close Plane`, `Pitch`, `Material`, `Estimate`) and `statusText` wired to `MeasureControlDock`.
> 6. `EstimateSummaryPanel` (starts disabled until opened) with a ~62 × 44 cm additive-safe UIKit frame/panel, high-contrast `breakdownText`, and 4 large UIKit `Button` components (`Material`, `Waste %`, `Resume`, `Reset`) wired to `EstimateSummaryPanel`.
> 7. `RoofScopeR3LeafIndex` SceneObject with the `RoofScopeR3LeafIndex` component attached.
>
> Then run all 3 LEAF scenarios in `RoofScopeR3LeafIndex`, verify the experience in Interactive Preview, fix any placement/legibility/wiring issues, and report exact LEAF pass/fail results.

---

## Step 4: Verify in Interactive Preview (Manual Walkthrough)

Open **Interactive Preview** in Lens Studio (WASD to move, Q/E down/up, right-drag or Shift to look, left-click = pinch) and confirm every step:

1. **Initial view:** Confirm the labeled `PREVIEW STAND-IN ROOF DECK (6/12 • 26.6°)` sits clearly ahead, the reticle tracks across the roof deck, and the Measure Control Dock sits cleanly below center view without dark/vanishing UI.
2. **Drop 4 corners + Undo:**
   - Aim at corner 1 (bottom-left eave) → click **Drop Point** (or click roof deck directly).
   - Aim at corner 2 (bottom-right eave) → confirm live span readout (`ft' in"`) → click **Drop Point**.
   - Drop a deliberate mistake point → click **Undo** → confirm point pops cleanly.
   - Drop corner 3 (top-right ridge) and corner 4 (top-left ridge).
3. **Close Plane & Pitch check:**
   - Click **Close Plane** → confirm outline turns bright emerald and the floating **Facet 1** badge displays accurate sloped sq ft and inferred `6/12` pitch.
   - Click **Pitch** (`6/12 → 8/12`) → confirm Facet 1 sloped sq ft recalculates immediately.
4. **Estimate Summary & Live What-Ifs:**
   - Click **Estimate** → confirm reticle and dock hide, and the Estimate Summary Panel opens ~110 cm ahead, slightly below eye level, fully readable.
   - Confirm itemized lines appear: shingle bundles, synthetic underlayment rolls, drip edge/starter sticks, ridge cap bundles, and sample USD range + disclaimer.
   - Click **Material** (`Standing Seam Metal`) and **Waste %** (`15%`) → confirm order squares and cost range recalculate live.
5. **Multi-Facet Resume & Two-Pinch Reset:**
   - Click **Resume** → confirm Facet 1 stays anchored and intact.
   - Drop & close a second facet → reopen **Estimate** → confirm `Facets: 2` and combined totals.
   - Click **Reset** once → confirm label changes to `Sure?` and data is NOT cleared yet.
   - Click **Sure?** → confirm all facets, corner pins, tape lines, and badges clear cleanly.

---

## Step 5: Run LEAF Scenarios & Update Docs

1. Open the LEAF panel in Lens Studio and run all 3 scenarios from `RoofScopeR3LeafIndex`:
   - `roofscope-r3-measure-close-facet`
   - `roofscope-r3-estimate-material-waste`
   - `roofscope-r3-multifacet-reset`
2. Once all 3 pass and Interactive Preview looks clean:
   - Update the status banner in `README.md` and `devpost/checklist.md` with the verified results.
   - Commit the wired `Assets/Scene.scene` (and generated `.meta` files) on `round-3-rebuild`.
   - Record the under-2-minute demo video using `devpost/demo-script.md`.
