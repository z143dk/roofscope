/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Compact lower-view UIKit control dock for hands-free roof measurement.
 * Kept ~90 cm away and slightly below eye level so the center roof view stays clear.
 */

import { BaseButton } from "UIKit.lspkg/Scripts/Components/Button/BaseButton"
import { MATERIAL_CATALOG } from "../Core/RoofEstimateCalculator"
import type { MeasureSessionSnapshot } from "../Core/RoofEstimateModels"
import {
  RoofScopeAppController,
  type RoofScopeDockBridge,
} from "./RoofScopeAppController"

@component
export class MeasureControlDock
  extends BaseScriptComponent
  implements RoofScopeDockBridge
{
  @input
  @allowUndefined
  @hint("Root container SceneObject for the compact measurement dock.")
  public dockRoot!: SceneObject

  @input
  @allowUndefined
  @hint("UIKit Button: drops a roof corner at the current gaze point.")
  public dropPointButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: removes the most recent draft corner.")
  public undoButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: closes the active roof plane once >= 3 corners exist.")
  public closePlaneButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: cycles roof pitch (4/12..12/12).")
  public pitchButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: cycles roofing material (Arch. Shingle / 3-Tab / Metal Seam).")
  public materialButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: opens the full Estimate Summary panel once >= 1 facet is closed.")
  public estimateButton!: BaseButton

  @input
  @allowUndefined
  @hint("Text component showing live status, facet count, and running squares.")
  public statusText!: Text

  @input
  @allowUndefined
  @hint("Optional Text label on the Pitch button.")
  public pitchButtonLabel!: Text

  @input
  @allowUndefined
  @hint("Optional Text label on the Material button.")
  public materialButtonLabel!: Text

  private app: RoofScopeAppController | null = null

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => {
      this.app = RoofScopeAppController.getInstance()
      this.bindButtons()
      if (this.app) {
        this.app.registerDock(this)
      }
    })
  }

  public syncFromSnapshot(snapshot: MeasureSessionSnapshot): void {
    const visible = snapshot.phase !== "estimate_summary"
    if (!isNull(this.dockRoot)) {
      this.dockRoot.enabled = visible
    }

    if (!isNull(this.pitchButtonLabel)) {
      this.pitchButtonLabel.text = `Pitch ${snapshot.activePitch}`
    }

    if (!isNull(this.materialButtonLabel)) {
      this.materialButtonLabel.text =
        MATERIAL_CATALOG[snapshot.materialId].shortLabel
    }

    if (!isNull(this.statusText)) {
      const sqLine = snapshot.estimate
        ? ` | ${snapshot.estimate.totalSlopedAreaSqFt.toFixed(0)} sq ft (${snapshot.estimate.orderSquares.toFixed(2)} sq)`
        : ""
      this.statusText.text = `Facets: ${snapshot.facets.length} | Draft Pts: ${snapshot.draftVerticesCm.length}${sqLine}\n${snapshot.statusMessage}`
    }
  }

  private bindButtons(): void {
    if (!isNull(this.dropPointButton)) {
      this.dropPointButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.dropCornerAtAim()
        }
      })
    }

    if (!isNull(this.undoButton)) {
      this.undoButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.undoCorner()
        }
      })
    }

    if (!isNull(this.closePlaneButton)) {
      this.closePlaneButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.closeCurrentFacet(true)
        }
      })
    }

    if (!isNull(this.pitchButton)) {
      this.pitchButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.cyclePitch()
        }
      })
    }

    if (!isNull(this.materialButton)) {
      this.materialButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.cycleMaterial()
        }
      })
    }

    if (!isNull(this.estimateButton)) {
      this.estimateButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.openEstimateSummary()
        }
      })
    }
  }
}
