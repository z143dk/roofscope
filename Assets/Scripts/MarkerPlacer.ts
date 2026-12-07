// MarkerPlacer.ts — Gaze reticle, world-mesh raycast with 2.5m fallback, IK pinch placement, and 6s launch hint fade.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import {Interactor, InteractorInputType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {IK} from "InteractionKit.lspkg/IK"
import {MarkerManager} from "./MarkerManager"
import {
  findCameraObject,
  findSceneObjectInWorld,
  MarkerRecord
} from "./RoofScopeTypes"
import {applyTextRole, obj} from "./UIKitHelpers"

const FALLBACK_DISTANCE_CM = 250.0 // 2.5 m (B3)
const MAX_RAYCAST_DISTANCE_CM = 1200.0 // 12 m
const MIN_HIT_DISTANCE_CM = 25.0
const RETICLE_ANGULAR_DIAMETER_AT_1M_CM = 0.55 // ~1.5 cm visual diameter at 1 m (mesh radius = 1)
const HINT_HOLD_SECONDS = 5.0
const HINT_FADE_SECONDS = 1.2 // fades out around ~6 s (B8)
const PLACE_DEBOUNCE_SECONDS = 0.16
const MAX_LOOK_DRAG_DOT_DROP = 0.002 // ~3.6 degrees of camera rotation cancels click-to-place

@component
export class MarkerPlacer extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Reference to MarkerManager component")
  markerManager: MarkerManager

  @input
  @allowUndefined
  @hint("Main perspective Camera SceneObject")
  cameraObject: SceneObject

  @input
  @allowUndefined
  @hint("Scene-authored GazeReticle SceneObject")
  gazeReticle: SceneObject

  @input
  @allowUndefined
  @hint("Scene-authored HintText SceneObject")
  hintTextHost: SceneObject

  @input
  @allowUndefined
  @hint("Sphere primitive mesh for reticle dot")
  sphereMesh: RenderMesh

  @input
  @allowUndefined
  @hint("Cylinder primitive mesh for reticle dark outline ring")
  cylinderMesh: RenderMesh

  @input
  @allowUndefined
  @hint("Base unlit material cloned for reticle visuals")
  unlitMaterial: Material

  private deviceTracking: DeviceTracking | null = null
  private worldQuerySession: HitTestSession | null = null
  private latestWorldQueryHit: {position: vec3; normal: vec3; timestamp: number} | null = null
  private lastWorldQueryCastTime: number = -10
  private lastPlacementTime: number = -10

  // Cached current gaze target (updated every frame for both reticle and instant pinch placement)
  private currentGazePos: vec3 = new vec3(0, 0, -FALLBACK_DISTANCE_CM)
  private currentGazeNormal: vec3 = vec3.up()
  private currentGazeHitSurface: boolean = false

  // Interactor tracking so UI / marker pinches NEVER also spawn a new marker
  private boundInteractors: Set<Interactor> = new Set()
  private startedOnInteractableMap: Map<Interactor, boolean> = new Map()
  private triggerStartCamForwardMap: Map<Interactor, vec3> = new Map()
  private interactorHandledPinchTime: number = -10
  private prevHandPinching: Record<string, boolean> = {right: false, left: false}
  private handPinchStartedOnUi: Record<string, boolean> = {right: false, left: false}

  // Visual handles
  private reticleContent: SceneObject | null = null
  private hintTextComp: Text | null = null
  private hintContent: SceneObject | null = null
  private hintElapsed: number = 0
  private hintFinished: boolean = false

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  private onStart(): void {
    if (!this.markerManager || isNull(this.markerManager)) {
      const root = findSceneObjectInWorld("MarkerRoot")
      if (root) {
        const comp = root.getComponent(MarkerManager.getTypeName()) as MarkerManager | null
        if (comp) this.markerManager = comp
      }
    }
    if (!this.cameraObject || isNull(this.cameraObject)) {
      const cam = findCameraObject()
      if (cam) this.cameraObject = cam
    }
    if (!this.gazeReticle || isNull(this.gazeReticle)) {
      const found = findSceneObjectInWorld("GazeReticle")
      if (found) this.gazeReticle = found
    }
    if (!this.hintTextHost || isNull(this.hintTextHost)) {
      const found = findSceneObjectInWorld("HintText")
      if (found) this.hintTextHost = found
    }

    if (this.cameraObject && !isNull(this.cameraObject)) {
      const dt = this.cameraObject.getComponent("Component.DeviceTracking") as DeviceTracking | null
      if (dt && !isNull(dt)) {
        this.deviceTracking = dt
        try {
          if (dt.worldOptions) {
            dt.worldOptions.enableWorldMeshesTracking = true
          }
        } catch (_e) {
          // Ignore if worldOptions is read-only in preview
        }
      }
    }

    this.initWorldQuery()
    this.buildReticleVisual()
    this.buildHintTextVisual()
    this.bindInteractors()
    this.bindHandPinchFallback()

    if (this.markerManager) {
      this.markerManager.onSummaryVisibilityChanged.add((open: boolean) => {
        if (this.reticleContent && !isNull(this.reticleContent)) {
          this.reticleContent.enabled = !open
        }
        if (this.hintContent && !isNull(this.hintContent) && !this.hintFinished) {
          this.hintContent.enabled = !open
        }
      })
    }

    console.log("[MarkerPlacer] Initialized (gaze reticle, world raycast + 2.5m fallback, IK pinch listener).")
  }

  private initWorldQuery(): void {
    try {
      const wq = require("LensStudio:WorldQueryModule") as WorldQueryModule
      if (wq) {
        const opts = HitTestSessionOptions.create()
        opts.filter = true
        this.worldQuerySession = wq.createHitTestSessionWithOptions(opts)
        this.worldQuerySession.start()
        console.log("[MarkerPlacer] WorldQueryModule HitTestSession started.")
      }
    } catch (err) {
      console.log(`[MarkerPlacer] WorldQueryModule unavailable in this preview (${err}); using DeviceTracking + 2.5m fallback.`)
      this.worldQuerySession = null
    }
  }

  private buildReticleVisual(): void {
    if (!this.gazeReticle || isNull(this.gazeReticle)) {
      this.gazeReticle = global.scene.createSceneObject("GazeReticle")
    }
    this.reticleContent = obj(this.gazeReticle, "GazeReticleContent")

    // Subtle dark outer ring + crisp bright white inner dot so it's legible against bright sky and dark roofing
    if (this.cylinderMesh && !isNull(this.cylinderMesh) && this.unlitMaterial && !isNull(this.unlitMaterial)) {
      const ring = obj(this.reticleContent, "ReticleOutlineRing")
      ring.getTransform().setLocalScale(new vec3(1.6, 0.08, 1.6))
      ring.getTransform().setLocalRotation(quat.fromEulerAngles(Math.PI / 2, 0, 0))
      const rmv = ring.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      rmv.mesh = this.cylinderMesh
      const mat = this.unlitMaterial.clone()
      mat.mainPass.baseColor = new vec4(0.05, 0.06, 0.08, 1.0)
      mat.mainPass.depthTest = false
      mat.mainPass.depthWrite = false
      rmv.clearMaterials()
      rmv.addMaterial(mat)
      rmv.setRenderOrder(10)
    }

    if (this.sphereMesh && !isNull(this.sphereMesh) && this.unlitMaterial && !isNull(this.unlitMaterial)) {
      const dot = obj(this.reticleContent, "ReticleDot", new vec3(0, 0, 0.25))
      dot.getTransform().setLocalScale(new vec3(1.1, 1.1, 0.25))
      const rmv = dot.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      rmv.mesh = this.sphereMesh
      const mat = this.unlitMaterial.clone()
      mat.mainPass.baseColor = new vec4(1.0, 1.0, 1.0, 1.0)
      mat.mainPass.depthTest = false
      mat.mainPass.depthWrite = false
      rmv.clearMaterials()
      rmv.addMaterial(mat)
      rmv.setRenderOrder(11)
    }
  }

  private buildHintTextVisual(): void {
    if (!this.hintTextHost || isNull(this.hintTextHost)) {
      this.hintTextHost = global.scene.createSceneObject("HintText")
    }
    this.hintContent = obj(this.hintTextHost, "HintTextContent")
    const txt = this.hintContent.createComponent("Component.Text") as Text
    txt.text = "Pinch to mark what you're looking at"
    txt.depthTest = false
    applyTextRole(txt, "Subheadline", 105)
    txt.textFill.color = new vec4(1.0, 1.0, 1.0, 0.95)
    txt.horizontalAlignment = HorizontalAlignment.Center
    txt.verticalAlignment = VerticalAlignment.Center
    txt.horizontalOverflow = HorizontalOverflow.Overflow
    txt.verticalOverflow = VerticalOverflow.Overflow
    txt.layoutRect = Rect.create(-28, 28, -3, 3)
    this.hintTextComp = txt
  }

  private bindInteractors(): void {
    const interactors = IK.InteractionManager.getInteractorsByType(InteractorInputType.All)
    for (let i = 0; i < interactors.length; i++) {
      const interactor = interactors[i]
      if (!interactor || this.boundInteractors.has(interactor)) continue
      this.boundInteractors.add(interactor)

      interactor.onTriggerStart.add((target: Interactable | null) => {
        const onUi = !isNull(target) && target !== null
        this.startedOnInteractableMap.set(interactor, onUi)
        this.triggerStartCamForwardMap.set(interactor, this.getGazeDirection())
      })

      interactor.onTriggerEnd.add((target: Interactable | null) => {
        const startedOnUi = this.startedOnInteractableMap.get(interactor) ?? false
        const startForward = this.triggerStartCamForwardMap.get(interactor)
        this.startedOnInteractableMap.set(interactor, false)

        const endedOnUi = !isNull(target) && target !== null
        if (startedOnUi || endedOnUi) return

        // Ignore mouse look-drags where the camera rotated during the click
        if (startForward) {
          const curForward = this.getGazeDirection()
          if (startForward.dot(curForward) < 1.0 - MAX_LOOK_DRAG_DOT_DROP) {
            return
          }
        }

        this.interactorHandledPinchTime = getTime()
        this.tryPlaceMarkerFromPinch()
      })
    }
  }

  private bindHandPinchFallback(): void {
    const hands = [IK.HandInputData.getHand("right"), IK.HandInputData.getHand("left")]
    for (let i = 0; i < hands.length; i++) {
      const hand = hands[i]
      if (!hand) continue
      hand.onPinchUp.add(() => {
        // Avoid double-firing if HandInteractor already processed this pinch
        if (getTime() - this.interactorHandledPinchTime < 0.08) return
        // Do not place if any interactor is currently targeting/hovering a UI or marker Interactable
        const all = IK.InteractionManager.getInteractorsByType(InteractorInputType.All)
        for (let k = 0; k < all.length; k++) {
          const it = all[k]
          if (it && it.currentInteractable && !isNull(it.currentInteractable)) {
            return
          }
        }
        this.tryPlaceMarkerFromPinch()
      })
    }
  }

  private tryPlaceMarkerFromPinch(): void {
    if (!this.markerManager || this.markerManager.isSummaryOpen()) return
    const now = getTime()
    if (now - this.lastPlacementTime < PLACE_DEBOUNCE_SECONDS) return
    this.lastPlacementTime = now
    this.placeMarkerAtCurrentGaze()
  }

  /**
   * Resolves the current gaze raycast (world mesh hit or 2.5m fallback) and places a marker.
   */
  public placeMarkerAtCurrentGaze(): MarkerRecord | null {
    if (!this.markerManager || this.markerManager.isSummaryOpen()) return null
    this.updateGazeTarget()
    return this.markerManager.placeMarker(
      new vec3(this.currentGazePos.x, this.currentGazePos.y, this.currentGazePos.z),
      new vec3(this.currentGazeNormal.x, this.currentGazeNormal.y, this.currentGazeNormal.z),
      this.currentGazeHitSurface
    )
  }

  public getCurrentGazeTarget(): {position: vec3; normal: vec3; didHitSurface: boolean} {
    return {
      position: new vec3(this.currentGazePos.x, this.currentGazePos.y, this.currentGazePos.z),
      normal: new vec3(this.currentGazeNormal.x, this.currentGazeNormal.y, this.currentGazeNormal.z),
      didHitSurface: this.currentGazeHitSurface
    }
  }

  private getCameraPosition(): vec3 {
    if (!this.cameraObject || isNull(this.cameraObject)) return new vec3(0, 0, 0)
    return this.cameraObject.getTransform().getWorldPosition()
  }

  private getGazeDirection(): vec3 {
    if (!this.cameraObject || isNull(this.cameraObject)) return new vec3(0, 0, -1)
    // Lens Studio perspective cameras look down local -Z (transform.back)
    return this.cameraObject.getTransform().back.normalize()
  }

  private onUpdate(): void {
    // Re-scan interactors cheaply in case a LEAF or runtime interactor registered after OnStart
    this.bindInteractors()
    this.pollHandPinchTransitions()

    this.updateGazeTarget()
    this.updateReticleTransform()
    this.updateHintFade()
  }

  private pollHandPinchTransitions(): void {
    const handTypes: Array<"right" | "left"> = ["right", "left"]
    for (let i = 0; i < handTypes.length; i++) {
      const side = handTypes[i]
      const hand = IK.HandInputData.getHand(side)
      if (!hand) continue

      const pinching = hand.isPinching()
      const wasPinching = this.prevHandPinching[side]
      this.prevHandPinching[side] = pinching

      if (!wasPinching && pinching) {
        this.handPinchStartedOnUi[side] = this.isAnyInteractorTargetingInteractable()
      } else if (wasPinching && !pinching) {
        const startedOnUi = this.handPinchStartedOnUi[side]
        this.handPinchStartedOnUi[side] = false
        if (startedOnUi) continue
        if (getTime() - this.interactorHandledPinchTime < 0.12) continue
        if (this.isAnyInteractorTargetingInteractable()) continue
        this.interactorHandledPinchTime = getTime()
        this.tryPlaceMarkerFromPinch()
      }
    }
  }

  private isAnyInteractorTargetingInteractable(): boolean {
    const all = IK.InteractionManager.getInteractorsByType(InteractorInputType.All)
    for (let k = 0; k < all.length; k++) {
      const it = all[k]
      if (it && it.currentInteractable && !isNull(it.currentInteractable)) {
        return true
      }
    }
    return false
  }

  private updateGazeTarget(): void {
    const camPos = this.getCameraPosition()
    const gazeDir = this.getGazeDirection()
    const now = getTime()

    // 1. Trigger periodic WorldQueryModule hitTest (~10Hz cap, module runs ~5Hz)
    if (this.worldQuerySession && now - this.lastWorldQueryCastTime >= 0.1) {
      this.lastWorldQueryCastTime = now
      const rayStart = camPos.add(gazeDir.uniformScale(MIN_HIT_DISTANCE_CM))
      const rayEnd = camPos.add(gazeDir.uniformScale(MAX_RAYCAST_DISTANCE_CM))
      try {
        this.worldQuerySession.hitTest(rayStart, rayEnd, (result: WorldQueryHitTestResult | null) => {
          if (result && result.position) {
            this.latestWorldQueryHit = {
              position: new vec3(result.position.x, result.position.y, result.position.z),
              normal: result.normal ? new vec3(result.normal.x, result.normal.y, result.normal.z) : vec3.up(),
              timestamp: getTime()
            }
          } else {
            this.latestWorldQueryHit = null
          }
        })
      } catch (_err) {
        // Ignore transient WorldQuery errors
      }
    }

    // 2. Use fresh WorldQueryModule hit if recent (< 0.4s old)
    if (this.latestWorldQueryHit && now - this.latestWorldQueryHit.timestamp < 0.4) {
      const dist = this.latestWorldQueryHit.position.distance(camPos)
      if (dist >= MIN_HIT_DISTANCE_CM && dist <= MAX_RAYCAST_DISTANCE_CM) {
        this.currentGazePos = this.latestWorldQueryHit.position
        this.currentGazeNormal =
          this.latestWorldQueryHit.normal.length > 0.01 ? this.latestWorldQueryHit.normal.normalize() : vec3.up()
        this.currentGazeHitSurface = true
        return
      }
    }

    // 3. B3 Fallback: camera position + gaze direction * 2.5 m (250 cm)
    this.currentGazePos = camPos.add(gazeDir.uniformScale(FALLBACK_DISTANCE_CM))
    this.currentGazeNormal = vec3.up()
    this.currentGazeHitSurface = false
  }

  private updateReticleTransform(): void {
    if (!this.gazeReticle || isNull(this.gazeReticle)) return
    const camPos = this.getCameraPosition()
    const tr = this.gazeReticle.getTransform()
    tr.setWorldPosition(this.currentGazePos)

    const toCam = camPos.sub(this.currentGazePos)
    const dist = Math.max(30.0, toCam.length)
    if (toCam.length > 0.01) {
      tr.setWorldRotation(quat.lookAt(toCam.normalize(), vec3.up()))
    }

    // Keep angular size consistent (~1.5 cm at 1 m)
    const scale = (dist / 100.0) * RETICLE_ANGULAR_DIAMETER_AT_1M_CM
    tr.setLocalScale(new vec3(scale, scale, scale))
  }

  private updateHintFade(): void {
    if (this.hintFinished || !this.hintTextHost || isNull(this.hintTextHost)) return

    // Position HintText gently above center view so it never blocks gaze reticle or bottom checklist bar
    if (this.cameraObject && !isNull(this.cameraObject)) {
      const camTr = this.cameraObject.getTransform()
      const camPos = camTr.getWorldPosition()
      const forward = camTr.back.normalize()
      const up = camTr.up.normalize()
      const hintPos = camPos.add(forward.uniformScale(105.0)).add(up.uniformScale(14.0))
      const tr = this.hintTextHost.getTransform()
      tr.setWorldPosition(hintPos)
      tr.setWorldRotation(quat.lookAt(forward.uniformScale(-1), up))
    }

    this.hintElapsed += getDeltaTime()
    if (this.hintElapsed >= HINT_HOLD_SECONDS + HINT_FADE_SECONDS) {
      this.hintFinished = true
      if (this.hintContent && !isNull(this.hintContent)) {
        this.hintContent.enabled = false
      }
      return
    }

    if (this.hintElapsed > HINT_HOLD_SECONDS && this.hintTextComp) {
      const t = (this.hintElapsed - HINT_HOLD_SECONDS) / HINT_FADE_SECONDS
      const alpha = Math.max(0, 1.0 - t)
      this.hintTextComp.textFill.color = new vec4(1.0, 1.0, 1.0, alpha * 0.95)
    }
  }
}
