/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Center-gaze surface reticle using Lens Studio physics raycasting with a
 * deterministic 200 cm fallback along the camera look ray (-Z in Lens Studio).
 * Displays live span length from the previous draft corner in ft' in".
 */

import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import { cmToFeet, distanceCm, formatFeetInches } from "../Core/RoofGeometryMath"
import type { Point3D } from "../Core/RoofEstimateModels"
import {
  RoofScopeAppController,
  type RoofScopeReticleBridge,
} from "./RoofScopeAppController"

@component
export class RoofSurfaceReticle
  extends BaseScriptComponent
  implements RoofScopeReticleBridge
{
  @input
  @allowUndefined
  @hint("Optional SceneObject visual for the bright additive reticle dot (~1.5 cm at 1 m).")
  public reticleVisual!: SceneObject

  @input
  @allowUndefined
  @hint("Optional Text component floating beside the reticle to show live segment span.")
  public spanReadoutText!: Text

  @input
  @hint("Fallback ray distance in centimeters when no surface collider is hit.")
  public fallbackDistanceCm: number = 200.0

  @input
  @hint("Maximum raycast distance in centimeters.")
  public maxRayDistanceCm: number = 600.0

  private worldCamera!: WorldCameraFinderProvider
  private probe!: Probe
  private currentAimPointCm: Point3D = { x: 0, y: 120, z: -200 }
  private lastHitSurface: boolean = false
  private measuringVisible: boolean = true

  onAwake(): void {
    this.worldCamera = WorldCameraFinderProvider.getInstance()
    this.probe = Physics.createGlobalProbe()

    this.createEvent("OnStartEvent").bind(() => {
      const app = RoofScopeAppController.getInstance()
      if (app) {
        app.registerReticle(this)
      }
    })

    this.createEvent("UpdateEvent").bind(() => {
      this.updateReticlePose()
    })
  }

  public getAimPointCm(): Point3D {
    return {
      x: this.currentAimPointCm.x,
      y: this.currentAimPointCm.y,
      z: this.currentAimPointCm.z,
    }
  }

  public isHittingSurface(): boolean {
    return this.lastHitSurface
  }

  public setMeasuringVisible(visible: boolean): void {
    this.measuringVisible = visible
    if (!isNull(this.reticleVisual)) {
      this.reticleVisual.enabled = visible
    }
    if (!isNull(this.spanReadoutText)) {
      this.spanReadoutText.getSceneObject().enabled = visible
    }
  }

  private updateReticlePose(): void {
    if (!this.measuringVisible) {
      return
    }

    const origin = this.worldCamera.getWorldPosition()
    // In Lens Studio, cameras look along -Z (transform.back).
    const lookDir = this.worldCamera.back().normalize()
    const rayEnd = origin.add(lookDir.uniformScale(this.maxRayDistanceCm))
    const fallbackPos = origin.add(lookDir.uniformScale(this.fallbackDistanceCm))

    this.probe.rayCast(origin, rayEnd, (hit: RayCastHit | null) => {
      if (hit && !isNull(hit)) {
        this.lastHitSurface = true
        this.currentAimPointCm = {
          x: hit.position.x,
          y: hit.position.y,
          z: hit.position.z,
        }
        this.applyVisualTransform(hit.position, origin)
      } else {
        this.lastHitSurface = false
        this.currentAimPointCm = {
          x: fallbackPos.x,
          y: fallbackPos.y,
          z: fallbackPos.z,
        }
        this.applyVisualTransform(fallbackPos, origin)
      }
      this.updateSpanReadout()
    })
  }

  private applyVisualTransform(targetPos: vec3, cameraPos: vec3): void {
    if (isNull(this.reticleVisual)) {
      return
    }
    const tf = this.reticleVisual.getTransform()
    tf.setWorldPosition(targetPos)
    const toCam = cameraPos.sub(targetPos)
    if (toCam.length > 0.001) {
      tf.setWorldRotation(quat.lookAt(toCam.normalize(), vec3.up()))
    }
  }

  private updateSpanReadout(): void {
    if (isNull(this.spanReadoutText)) {
      return
    }
    const app = RoofScopeAppController.getInstance()
    if (!app) {
      return
    }
    const snap = app.getSnapshot()
    const count = snap.draftVerticesCm.length
    if (count === 0) {
      this.spanReadoutText.text = this.lastHitSurface
        ? "Surface locked — Drop Pt 1"
        : `2.0m guide — Drop Pt 1`
      return
    }
    const prev = snap.draftVerticesCm[count - 1]
    const distFt = cmToFeet(distanceCm(prev, this.currentAimPointCm))
    this.spanReadoutText.text = `Span: ${formatFeetInches(distFt)} (Pt ${count + 1})`
  }
}
