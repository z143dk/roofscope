/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * LEAF Scenario 2: Open Estimate Summary after closing a roof plane, then
 * switch material and waste factor and assert live order-square & cost updates.
 */

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import type { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { RoofScopeAppController } from "../../Scripts/RoofScopeR3/Runtime/RoofScopeAppController"

@component
export class EstimateMaterialAndWasteScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const app = RoofScopeAppController.getInstance()
    if (!app) {
      throw new Error("FAILED: RoofScopeAppController instance not found in scene.")
    }

    app.resetAll()

    // 10 ft x 10 ft flat plan deck (304.8 cm square) => 100 sq ft base.
    app.dropCornerAtAim({ x: 0, y: 100, z: -200 })
    app.dropCornerAtAim({ x: 304.8, y: 100, z: -200 })
    app.dropCornerAtAim({ x: 304.8, y: 100, z: -504.8 })
    app.dropCornerAtAim({ x: 0, y: 100, z: -504.8 })

    if (!app.closeCurrentFacet(false)) {
      throw new Error("FAILED: Could not close facet.")
    }
    if (!app.openEstimateSummary()) {
      throw new Error("FAILED: Could not open estimate summary.")
    }

    const before = app.getSnapshot()
    if (before.phase !== "estimate_summary" || !before.estimate) {
      throw new Error("FAILED: Expected estimate_summary phase with computed estimate.")
    }
    const archCost = before.estimate.subtotalUsd
    const squaresAt10 = before.estimate.orderSquares

    app.setMaterial("standing_seam")
    app.setWastePercent(15)

    const after = app.getSnapshot()
    if (!after.estimate) {
      throw new Error("FAILED: Estimate missing after material/waste update.")
    }
    if (after.estimate.orderSquares <= squaresAt10) {
      throw new Error("FAILED: Order squares did not increase when waste rose from 10% to 15%.")
    }
    if (after.estimate.subtotalUsd <= archCost) {
      throw new Error("FAILED: Standing seam metal subtotal should exceed architectural shingle subtotal.")
    }
  }
}
