/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * On-demand Roof Estimate Summary panel positioned ~110 cm in front of the
 * user slightly below eye level. Shows facet breakdown, roofing squares,
 * itemized materials, sample USD cost range, and live material/waste toggles.
 */

import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import { BaseButton } from "UIKit.lspkg/Scripts/Components/Button/BaseButton"
import {
  formatEstimateBreakdownText,
  MATERIAL_CATALOG,
} from "../Core/RoofEstimateCalculator"
import type { MeasureSessionSnapshot } from "../Core/RoofEstimateModels"
import {
  RoofScopeAppController,
  type RoofScopeSummaryBridge,
} from "./RoofScopeAppController"

@component
export class EstimateSummaryPanel
  extends BaseScriptComponent
  implements RoofScopeSummaryBridge
{
  @input
  @allowUndefined
  @hint("Root container SceneObject for the Estimate Summary panel (~62 x 44 cm at 110 cm).")
  public panelRoot!: SceneObject

  @input
  @allowUndefined
  @hint("Primary Text component displaying the formatted estimate breakdown.")
  public breakdownText!: Text

  @input
  @allowUndefined
  @hint("UIKit Button: cycles roofing material live inside the estimate view.")
  public switchMaterialButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: cycles waste allowance (10% / 15% / 20%) live.")
  public cycleWasteButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: resumes measuring to add another roof facet.")
  public resumeButton!: BaseButton

  @input
  @allowUndefined
  @hint("UIKit Button: two-pinch safe reset ('Reset' -> 'Sure?').")
  public resetButton!: BaseButton

  @input
  @allowUndefined
  @hint("Optional Text label on the Material button.")
  public materialButtonLabel!: Text

  @input
  @allowUndefined
  @hint("Optional Text label on the Waste button.")
  public wasteButtonLabel!: Text

  @input
  @allowUndefined
  @hint("Optional Text label on the Reset button ('Reset' or 'Sure?').")
  public resetButtonLabel!: Text

  @input
  @hint("Forward placement distance in centimeters when opening the panel.")
  public placementDistanceCm: number = 110.0

  @input
  @hint("Vertical offset below eye level in centimeters for neck comfort.")
  public eyeOffsetYCm: number = -8.0

  private app: RoofScopeAppController | null = null
  private worldCamera!: WorldCameraFinderProvider
  private wasVisible: boolean = false

  onAwake(): void {
    this.worldCamera = WorldCameraFinderProvider.getInstance()

    this.createEvent("OnStartEvent").bind(() => {
      this.app = RoofScopeAppController.getInstance()
      this.bindButtons()
      if (this.app) {
        this.app.registerSummary(this)
      }
    })
  }

  public syncFromSnapshot(snapshot: MeasureSessionSnapshot): void {
    const visible = snapshot.phase === "estimate_summary"
    if (!isNull(this.panelRoot)) {
      this.panelRoot.enabled = visible
      if (visible && !this.wasVisible) {
        this.placeInFrontOfUser()
      }
    }
    this.wasVisible = visible

    if (!isNull(this.materialButtonLabel)) {
      this.materialButtonLabel.text =
        MATERIAL_CATALOG[snapshot.materialId].shortLabel
    }
    if (!isNull(this.wasteButtonLabel)) {
      this.wasteButtonLabel.text = `Waste ${snapshot.wastePercent}%`
    }
    if (!isNull(this.resetButtonLabel)) {
      this.resetButtonLabel.text = snapshot.resetArmed ? "Sure?" : "Reset"
    }

    if (!isNull(this.breakdownText)) {
      this.breakdownText.text = snapshot.estimate
        ? formatEstimateBreakdownText(snapshot.estimate)
        : "No closed roof planes yet."
    }
  }

  private placeInFrontOfUser(): void {
    if (isNull(this.panelRoot)) {
      return
    }
    const camPos = this.worldCamera.getWorldPosition()
    let lookFlat = this.worldCamera.back()
    lookFlat.y = 0
    if (lookFlat.length < 0.001) {
      lookFlat = new vec3(0, 0, -1)
    } else {
      lookFlat = lookFlat.normalize()
    }
    const targetPos = new vec3(
      camPos.x + lookFlat.x * this.placementDistanceCm,
      camPos.y + this.eyeOffsetYCm,
      camPos.z + lookFlat.z * this.placementDistanceCm
    )
    const tf = this.panelRoot.getTransform()
    tf.setWorldPosition(targetPos)
    const toCam = camPos.sub(targetPos)
    toCam.y = 0
    if (toCam.length > 0.001) {
      tf.setWorldRotation(quat.lookAt(toCam.normalize(), vec3.up()))
    }
  }

  private bindButtons(): void {
    if (!isNull(this.switchMaterialButton)) {
      this.switchMaterialButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.cycleMaterial()
        }
      })
    }

    if (!isNull(this.cycleWasteButton)) {
      this.cycleWasteButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.cycleWastePercent()
        }
      })
    }

    if (!isNull(this.resumeButton)) {
      this.resumeButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.resumeMeasuring()
        }
      })
    }

    if (!isNull(this.resetButton)) {
      this.resetButton.onTriggerUp.add(() => {
        if (this.app) {
          this.app.triggerResetStep()
        }
      })
    }
  }
}
