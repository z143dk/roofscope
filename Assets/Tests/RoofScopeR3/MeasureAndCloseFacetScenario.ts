/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * LEAF Scenario 1: Drop 4 corners on a sloped 6/12 roof plane, test Undo +
 * re-drop, close the plane, and verify inferred 6/12 pitch and calculated area.
 */

import { Scenario } from "Leaf.lspkg/Scenarios/scenario/Scenario"
import type { ScenarioConfig } from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import { RoofScopeAppController } from "../../Scripts/RoofScopeR3/Runtime/RoofScopeAppController"

@component
export class MeasureAndCloseFacetScenario extends Scenario {
  async run(_config?: ScenarioConfig): Promise<void> {
    const app = RoofScopeAppController.getInstance()
    if (!app) {
      throw new Error("FAILED: RoofScopeAppController instance not found in scene.")
    }

    app.resetAll()

    // 4-corner 6/12 sloped roof plane (~304.8 cm wide x ~272.6 cm sloped rake => ~89.4 sq ft).
    const p1 = { x: -152.4, y: 100.0, z: -220.0 }
    const p2 = { x: 152.4, y: 100.0, z: -220.0 }
    const p3Err = { x: 152.4, y: 160.0, z: -300.0 }
    const p3 = { x: 152.4, y: 221.92, z: -463.84 }
    const p4 = { x: -152.4, y: 221.92, z: -463.84 }

    if (!app.dropCornerAtAim(p1)) throw new Error("FAILED: Could not drop corner 1.")
    if (!app.dropCornerAtAim(p2)) throw new Error("FAILED: Could not drop corner 2.")
    if (!app.dropCornerAtAim(p3Err)) throw new Error("FAILED: Could not drop corner 3 (mistake).")

    if (!app.undoCorner()) throw new Error("FAILED: Undo corner returned false.")
    if (app.getSnapshot().draftVerticesCm.length !== 2) {
      throw new Error("FAILED: Expected 2 draft vertices after undo.")
    }

    if (!app.dropCornerAtAim(p3)) throw new Error("FAILED: Could not drop corner 3.")
    if (!app.dropCornerAtAim(p4)) throw new Error("FAILED: Could not drop corner 4.")

    if (!app.closeCurrentFacet(true)) {
      throw new Error("FAILED: Could not close 4-corner roof plane.")
    }

    const snap = app.getSnapshot()
    if (snap.facets.length !== 1) {
      throw new Error(`FAILED: Expected 1 closed facet, got ${snap.facets.length}.`)
    }
    const facet = snap.facets[0]
    if (facet.inferredPitch !== "6/12") {
      throw new Error(`FAILED: Expected inferred pitch 6/12, got ${facet.inferredPitch}.`)
    }
    if (facet.slopedAreaSqFt < 85 || facet.slopedAreaSqFt > 95) {
      throw new Error(
        `FAILED: Expected ~89.4 sq ft sloped area, got ${facet.slopedAreaSqFt}.`
      )
    }
  }
}
