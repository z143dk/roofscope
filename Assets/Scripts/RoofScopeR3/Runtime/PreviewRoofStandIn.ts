/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Explicit Preview Stand-In Sloped Roof Deck (240 cm x 180 cm, 6/12 = 26.57 deg).
 * Lets evaluators in Lens Studio Interactive Preview walk around a real-scale
 * sloped roof section and either click directly on the roof plane or use the
 * Drop Point button to verify end-to-end 3D measurement and pitch inference.
 */

import { Interactable } from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import type { InteractorEvent } from "InteractionKit.lspkg/Core/Interactor/InteractorEvent"
import { RoofScopeAppController } from "./RoofScopeAppController"

@component
export class PreviewRoofStandIn extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Optional Interactable on the stand-in roof plane so direct pinches drop corners on the hit point.")
  public roofPlaneInteractable!: Interactable

  @input
  @allowUndefined
  @hint("Optional Text banner labeling the preview stand-in roof plane.")
  public standInBannerText!: Text

  @input
  @hint("Stand-in roof plane width (eave length) in centimeters (default 240 cm ~ 7'10\").")
  public widthCm: number = 240.0

  @input
  @hint("Stand-in roof slope length (rake length) in centimeters (default 180 cm ~ 5'11\").")
  public rakeLengthCm: number = 180.0

  @input
  @hint("Stand-in pitch rise per 12 (default 6 => 6/12 = 26.57 deg).")
  public pitchRisePerTwelve: number = 6.0

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => {
      if (!isNull(this.standInBannerText)) {
        const deg = (
          (Math.atan(this.pitchRisePerTwelve / 12) * 180) /
          Math.PI
        ).toFixed(1)
        this.standInBannerText.text = `PREVIEW STAND-IN ROOF DECK (${this.pitchRisePerTwelve}/12 • ${deg}°)`
      }

      if (!isNull(this.roofPlaneInteractable)) {
        this.roofPlaneInteractable.onTriggerEnd.add((event: InteractorEvent) => {
          const app = RoofScopeAppController.getInstance()
          if (!app) {
            return
          }
          const hitPos = event.interactor?.targetHitPosition
          if (hitPos) {
            app.dropCornerAtAim({ x: hitPos.x, y: hitPos.y, z: hitPos.z })
          } else {
            app.dropCornerAtAim()
          }
        })
      }
    })
  }
}
