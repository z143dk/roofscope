/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * LEAF Scenario 3: Verify multi-facet aggregation, Resume preserving state,
 * and two-pinch safe Reset ('Sure?' -> confirm clear).
 */

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import type { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { RoofScopeAppController } from "../../Scripts/RoofScopeR3/Runtime/RoofScopeAppController"

@component
export class MultiFacetAndResetScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const app = RoofScopeAppController.getInstance()
    if (!app) {
      throw new Error("FAILED: RoofScopeAppController instance not found in scene.")
    }

    app.resetAll()

    // Facet 1 (10 ft x 8 ft = 80 sq ft base)
    app.dropCornerAtAim({ x: 0, y: 100, z: -200 })
    app.dropCornerAtAim({ x: 304.8, y: 100, z: -200 })
    app.dropCornerAtAim({ x: 304.8, y: 100, z: -443.84 })
    app.dropCornerAtAim({ x: 0, y: 100, z: -443.84 })
    app.closeCurrentFacet(false)

    // Resume and measure Facet 2 (10 ft x 8 ft = 80 sq ft base)
    app.openEstimateSummary()
    app.resumeMeasuring()
    if (app.getSnapshot().facets.length !== 1) {
      throw new Error("FAILED: Resume did not preserve Facet 1.")
    }

    app.dropCornerAtAim({ x: 350, y: 100, z: -200 })
    app.dropCornerAtAim({ x: 654.8, y: 100, z: -200 })
    app.dropCornerAtAim({ x: 654.8, y: 100, z: -443.84 })
    app.dropCornerAtAim({ x: 350, y: 100, z: -443.84 })
    app.closeCurrentFacet(false)

    app.openEstimateSummary()
    const twoFacetSnap = app.getSnapshot()
    if (twoFacetSnap.facets.length !== 2 || !twoFacetSnap.estimate) {
      throw new Error("FAILED: Expected 2 closed facets in summary.")
    }

    // Two-pinch Reset: step 1 arms ("Sure?"), step 2 clears.
    const step1 = app.triggerResetStep()
    if (!step1.armed || step1.cleared || app.getSnapshot().facets.length !== 2) {
      throw new Error("FAILED: First Reset pinch must arm without clearing facets.")
    }

    const step2 = app.triggerResetStep()
    if (!step2.cleared || app.getSnapshot().facets.length !== 0) {
      throw new Error("FAILED: Second Reset pinch must clear all facets and reset state.")
    }
  }
}
