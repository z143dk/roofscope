// ChecklistController.ts — Bottom-edge camera-follow HUD (B6):
// Plane checkboxes (F B L R), MarkerCounterText, CaptureCounterText, CaptureControl (0.6s long pinch + 150ms flash), FinishButton.

import {LongPressButton} from "UIKit.lspkg/Scripts/Components/Button/LongPressButton"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {MarkerManager} from "./MarkerManager"
import {
  findCameraObject,
  findSceneObjectInWorld,
  PLANE_DEFINITIONS,
  PlaneKey
} from "./RoofScopeTypes"
import {
  addButton,
  addButtonLabel,
  applyTextRole,
  Button,
  DYNAMIC_TEXT_Z_OFFSET,
  fitElementCollider,
  FlexAlign,
  FlexDirection,
  FlexItem,
  FlexJustify,
  FlexLayout,
  flexColumn,
  flexRow,
  makeFixedFrame,
  obj,
  PANEL_CONTENT_Z_LIFT,
  UI_THEME
} from "./UIKitHelpers"

const BAR_WIDTH = 52.0
const BAR_HEIGHT = 8.4
const BAR_DISTANCE_CM = 96.0
const BAR_VERTICAL_OFFSET_CM = -16.5
const BAR_TILT_DEG = -10.0 // slight ergonomic tilt at bottom edge (B6)
const FOLLOW_LERP_SPEED = 8.5

const CAPTURE_HOLD_SECONDS = 0.6 // B6: ~0.6s long pinch
const CAPTURE_FLASH_SECONDS = 0.15 // B6: ~150 ms brief full-frame outline flash

const WHITE_TEXT = new vec4(1.0, 1.0, 1.0, 1.0)
const CAPTION_TEXT = new vec4(0.76, 0.86, 0.96, 1.0)
const FLASH_COLOR = new vec4(0.95, 0.99, 1.0, 0.95)

@component
export class ChecklistController extends BaseScriptComponent {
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
  @hint("Scene-authored host for the full-frame CaptureFlash outline")
  captureFlashHost: SceneObject

  @input
  @allowUndefined
  @hint("Box primitive mesh for capture flash outline bars")
  boxMesh: RenderMesh

  @input
  @allowUndefined
  @hint("Base unlit material cloned for capture flash outline")
  unlitMaterial: Material

  private barContent: SceneObject | null = null
  private planeButtons: Map<PlaneKey, Button> = new Map()
  private markerCounterText: Text | null = null
  private captureCounterText: Text | null = null
  private captureButton: LongPressButton | null = null
  private finishButton: Button | null = null

  private flashContent: SceneObject | null = null
  private flashTimer: number = 0
  private flashActive: boolean = false
  private lastFlashCount: number = 0
  private hasSnappedInitialPose: boolean = false
  private syncingPlaneToggles: boolean = false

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
    if (!this.captureFlashHost || isNull(this.captureFlashHost)) {
      const found = findSceneObjectInWorld("CaptureFlash")
      if (found) this.captureFlashHost = found
    }

    this.buildChecklistBarUI()
    this.buildCaptureFlashVisual()

    if (this.markerManager) {
      this.markerManager.onStateChanged.add(() => this.refreshFromState())
      this.markerManager.onSummaryVisibilityChanged.add((open: boolean) => {
        if (this.barContent && !isNull(this.barContent)) {
          this.barContent.enabled = !open
        }
      })
      this.markerManager.onCaptureTriggered.add(() => this.triggerCaptureFlash())
      this.refreshFromState()
    }

    this.updateCameraFollow(true)
    console.log("[ChecklistController] Initialized bottom-edge HUD and CaptureFlash.")
  }

  public isFlashActive(): boolean {
    return this.flashActive
  }

  public getFlashCount(): number {
    return this.lastFlashCount
  }

  public getMarkerCounterDisplay(): string {
    return this.markerCounterText ? this.markerCounterText.text : ""
  }

  public getCaptureCounterDisplay(): string {
    return this.captureCounterText ? this.captureCounterText.text : ""
  }

  private buildChecklistBarUI(): void {
    this.barContent = obj(this.sceneObject, "ChecklistBarContent")
    new CanvasController(this.barContent).ensure(new vec2(BAR_WIDTH + 4, BAR_HEIGHT + 4))

    const frameHost = obj(this.barContent, "ChecklistFrameHost")
    const frame = makeFixedFrame(frameHost)
    frame.innerSize = new vec2(BAR_WIDTH, BAR_HEIGHT)
    frame.onInitialized.add(() => {
      frame.showCloseButton = false
      frame.innerSize = new vec2(BAR_WIDTH, BAR_HEIGHT)
    })

    const content = obj(this.barContent, "ChecklistLayoutRoot", new vec3(0, 0, PANEL_CONTENT_Z_LIFT))
    const mainRow = flexRow(content, BAR_WIDTH - 1.6, BAR_HEIGHT - 0.8, {
      gap: 1.2,
      padX: 0.6,
      padY: 0.2,
      justify: FlexJustify.SpaceBetween,
      align: FlexAlign.Center
    })

    // 1. Left: Planes group ("Planes" tiny caption + F B L R checkboxes)
    const planesGroup = flexColumn(mainRow, 17.8, 7.2, {
      gap: 0.35,
      justify: FlexJustify.Center,
      align: FlexAlign.Center
    })

    const captionObj = obj(planesGroup, "PlanesCaption", new vec3(0, 0, DYNAMIC_TEXT_Z_OFFSET))
    const captionText = captionObj.createComponent("Component.Text") as Text
    captionText.text = "Planes"
    captionText.depthTest = true
    applyTextRole(captionText, "Caption", 82)
    captionText.textFill.color = CAPTION_TEXT
    captionText.horizontalAlignment = HorizontalAlignment.Center
    captionText.verticalAlignment = VerticalAlignment.Center
    captionText.layoutRect = Rect.create(-8.5, 8.5, -0.9, 0.9)
    const captionItem = captionObj.createComponent(FlexItem.getTypeName()) as FlexItem
    captionItem.overrideWidth = 17.0
    captionItem.overrideHeight = 1.6
    const planesColFlex = planesGroup.getComponent(FlexLayout.getTypeName()) as FlexLayout
    planesColFlex.addItems([captionItem])

    const checksRow = flexRow(planesGroup, 17.6, 4.4, {
      gap: 0.6,
      justify: FlexJustify.Center,
      align: FlexAlign.Center
    })

    for (let i = 0; i < PLANE_DEFINITIONS.length; i++) {
      const def = PLANE_DEFINITIONS[i]
      const so = obj(checksRow, def.checkboxName)
      const btn = so.createComponent(Button.getTypeName()) as Button
      btn.setVariant({theme: UI_THEME, shape: "Rectangle", style: "Secondary"})
      btn.size = new vec3(3.8, 3.8, 1)
      fitElementCollider(btn, 3.8, 3.8)
      btn.initialize()
      btn.setIsToggleable(true)
      btn.size = new vec3(3.8, 3.8, 1)
      fitElementCollider(btn, 3.8, 3.8)

      addButtonLabel(so, def.shortLabel, "Button")

      const item = so.createComponent(FlexItem.getTypeName()) as FlexItem
      item.overrideWidth = 3.8
      item.overrideHeight = 3.8
      const checksRowFlex = checksRow.getComponent(FlexLayout.getTypeName()) as FlexLayout
      checksRowFlex.addItems([item])

      btn.onValueChange.add((val: number) => {
        if (this.syncingPlaneToggles || !this.markerManager) return
        const isChecked = val === 1
        this.markerManager.setPlaneChecked(def.key, isChecked)
      })

      this.planeButtons.set(def.key, btn)
    }

    // 2. Center: MarkerCounterText + CaptureCounterText (B6)
    const countersCol = flexColumn(mainRow, 11.4, 6.8, {
      gap: 0.5,
      justify: FlexJustify.Center,
      align: FlexAlign.Center
    })
    const countersFlex = countersCol.getComponent(FlexLayout.getTypeName()) as FlexLayout

    const markerCountObj = obj(countersCol, "MarkerCounterText", new vec3(0, 0, DYNAMIC_TEXT_Z_OFFSET))
    const markerCountTxt = markerCountObj.createComponent("Component.Text") as Text
    markerCountTxt.text = "Markers: 0"
    markerCountTxt.depthTest = true
    applyTextRole(markerCountTxt, "Callout", 92)
    markerCountTxt.textFill.color = WHITE_TEXT
    markerCountTxt.horizontalAlignment = HorizontalAlignment.Center
    markerCountTxt.verticalAlignment = VerticalAlignment.Center
    markerCountTxt.layoutRect = Rect.create(-5.5, 5.5, -1.4, 1.4)
    const mcItem = markerCountObj.createComponent(FlexItem.getTypeName()) as FlexItem
    mcItem.overrideWidth = 11.2
    mcItem.overrideHeight = 2.6
    countersFlex.addItems([mcItem])
    this.markerCounterText = markerCountTxt

    const captureCountObj = obj(countersCol, "CaptureCounterText", new vec3(0, 0, DYNAMIC_TEXT_Z_OFFSET))
    const captureCountTxt = captureCountObj.createComponent("Component.Text") as Text
    captureCountTxt.text = "Captures: 0"
    captureCountTxt.depthTest = true
    applyTextRole(captureCountTxt, "Callout", 92)
    captureCountTxt.textFill.color = CAPTION_TEXT
    captureCountTxt.horizontalAlignment = HorizontalAlignment.Center
    captureCountTxt.verticalAlignment = VerticalAlignment.Center
    captureCountTxt.layoutRect = Rect.create(-5.5, 5.5, -1.4, 1.4)
    const ccItem = captureCountObj.createComponent(FlexItem.getTypeName()) as FlexItem
    ccItem.overrideWidth = 11.2
    ccItem.overrideHeight = 2.6
    countersFlex.addItems([ccItem])
    this.captureCounterText = captureCountTxt

    // 3. CaptureControl — UIKit 4.0 LongPressButton (0.6s hold, repeatable; short pinch does nothing)
    const captureObj = obj(mainRow, "CaptureControl")
    const captureBtn = captureObj.createComponent(LongPressButton.getTypeName()) as LongPressButton
    captureBtn.setVariant({theme: UI_THEME, shape: "Rectangle", style: "Primary"})
    captureBtn.repeatable = true
    captureBtn.holdSeconds = CAPTURE_HOLD_SECONDS
    captureBtn.size = new vec3(9.4, 4.6, 1)
    fitElementCollider(captureBtn, 9.4, 4.6)
    captureBtn.initialize()
    captureBtn.size = new vec3(9.4, 4.6, 1)
    fitElementCollider(captureBtn, 9.4, 4.6)
    addButtonLabel(captureObj, "Capture", "Button")

    const capItem = captureObj.createComponent(FlexItem.getTypeName()) as FlexItem
    capItem.overrideWidth = 9.4
    capItem.overrideHeight = 4.6
    const mainRowFlex = mainRow.getComponent(FlexLayout.getTypeName()) as FlexLayout
    mainRowFlex.addItems([capItem])

    captureBtn.onHoldComplete.add(() => {
      if (this.markerManager) {
        this.markerManager.incrementCaptures()
      }
    })
    this.captureButton = captureBtn

    // 4. Right: FinishButton (B6)
    const finishBuilt = addButton(
      mainRow,
      "Finish",
      8.8,
      4.6,
      () => {
        if (this.markerManager) {
          this.markerManager.setSummaryOpen(true)
        }
      },
      {
        role: "Button",
        variant: {shape: "Capsule", style: "Primary"}
      }
    )
    finishBuilt.button.sceneObject.name = "FinishButton"
    this.finishButton = finishBuilt.button
  }

  private buildCaptureFlashVisual(): void {
    if (!this.captureFlashHost || isNull(this.captureFlashHost)) {
      this.captureFlashHost = global.scene.createSceneObject("CaptureFlash")
    }
    this.flashContent = obj(this.captureFlashHost, "CaptureFlashContent")

    // Four glowing border bars forming a full-frame outline (~150 ms flash on capture)
    const w = 44.0
    const h = 34.0
    const thickness = 0.7
    const depth = 0.2

    const bars: Array<{name: string; pos: vec3; scale: vec3}> = [
      {name: "FlashTop", pos: new vec3(0, h / 2, 0), scale: new vec3(w + thickness, thickness, depth)},
      {name: "FlashBottom", pos: new vec3(0, -h / 2, 0), scale: new vec3(w + thickness, thickness, depth)},
      {name: "FlashLeft", pos: new vec3(-w / 2, 0, 0), scale: new vec3(thickness, h, depth)},
      {name: "FlashRight", pos: new vec3(w / 2, 0, 0), scale: new vec3(thickness, h, depth)}
    ]

    for (let i = 0; i < bars.length; i++) {
      const b = bars[i]
      const barObj = obj(this.flashContent, b.name, b.pos)
      barObj.getTransform().setLocalScale(b.scale)
      if (this.boxMesh && !isNull(this.boxMesh) && this.unlitMaterial && !isNull(this.unlitMaterial)) {
        const rmv = barObj.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
        rmv.mesh = this.boxMesh
        const mat = this.unlitMaterial.clone()
        mat.mainPass.baseColor = FLASH_COLOR
        mat.mainPass.depthTest = false
        rmv.clearMaterials()
        rmv.addMaterial(mat)
      }
    }

    this.flashContent.enabled = false
  }

  private triggerCaptureFlash(): void {
    this.flashActive = true
    this.flashTimer = CAPTURE_FLASH_SECONDS
    this.lastFlashCount += 1
    if (this.flashContent && !isNull(this.flashContent)) {
      this.flashContent.enabled = true
    }
    this.updateCaptureFlashPose()
  }

  private refreshFromState(): void {
    if (!this.markerManager) return

    if (this.markerCounterText) {
      this.markerCounterText.text = `Markers: ${this.markerManager.getMarkerCount()}`
    }
    if (this.captureCounterText) {
      this.captureCounterText.text = `Captures: ${this.markerManager.getCaptureCount()}`
    }

    this.syncingPlaneToggles = true
    for (let i = 0; i < PLANE_DEFINITIONS.length; i++) {
      const def = PLANE_DEFINITIONS[i]
      const btn = this.planeButtons.get(def.key)
      if (btn) {
        const checked = this.markerManager.isPlaneChecked(def.key)
        if (btn.isOn !== checked) {
          btn.isOn = checked
        }
      }
    }
    this.syncingPlaneToggles = false
  }

  private onUpdate(): void {
    this.updateCameraFollow(!this.hasSnappedInitialPose)
    this.hasSnappedInitialPose = true

    if (this.flashActive) {
      this.updateCaptureFlashPose()
      this.flashTimer -= getDeltaTime()
      if (this.flashTimer <= 0) {
        this.flashActive = false
        if (this.flashContent && !isNull(this.flashContent)) {
          this.flashContent.enabled = false
        }
      }
    }
  }

  private updateCameraFollow(snap: boolean): void {
    if (!this.cameraObject || isNull(this.cameraObject)) return
    const camTr = this.cameraObject.getTransform()
    const camPos = camTr.getWorldPosition()
    const forward = camTr.back.normalize()
    const up = camTr.up.normalize()

    const targetPos = camPos
      .add(forward.uniformScale(BAR_DISTANCE_CM))
      .add(up.uniformScale(BAR_VERTICAL_OFFSET_CM))

    const baseRot = quat.lookAt(forward.uniformScale(-1), up)
    const tiltRad = (BAR_TILT_DEG * Math.PI) / 180
    const targetRot = baseRot.multiply(quat.fromEulerAngles(tiltRad, 0, 0))

    const tr = this.sceneObject.getTransform()
    if (snap) {
      tr.setWorldPosition(targetPos)
      tr.setWorldRotation(targetRot)
      return
    }

    const t = Math.min(1.0, getDeltaTime() * FOLLOW_LERP_SPEED)
    const curPos = tr.getWorldPosition()
    const curRot = tr.getWorldRotation()
    tr.setWorldPosition(vec3.lerp(curPos, targetPos, t))
    tr.setWorldRotation(quat.slerp(curRot, targetRot, t))
  }

  private updateCaptureFlashPose(): void {
    if (!this.captureFlashHost || isNull(this.captureFlashHost) || !this.cameraObject || isNull(this.cameraObject)) {
      return
    }
    const camTr = this.cameraObject.getTransform()
    const camPos = camTr.getWorldPosition()
    const forward = camTr.back.normalize()
    const up = camTr.up.normalize()

    const tr = this.captureFlashHost.getTransform()
    tr.setWorldPosition(camPos.add(forward.uniformScale(78.0)))
    tr.setWorldRotation(quat.lookAt(forward.uniformScale(-1), up))
  }
}
