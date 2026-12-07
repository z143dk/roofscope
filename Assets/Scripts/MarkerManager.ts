// MarkerManager.ts — Single source of truth for markers, active state, tags, notes, planes, and captures.
// Also manages world-anchored marker visuals, the active TagRow (UIKit 4.0), and the ActiveNoteWindow.

import {Interactable} from "InteractionKit.lspkg/Components/Interaction/Interactable/Interactable"
import Event, {PublicApi} from "InteractionKit.lspkg/Utils/Event"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {
  addButton,
  applyTextRole,
  Button,
  DYNAMIC_TEXT_Z_OFFSET,
  FlexAlign,
  FlexDirection,
  FlexJustify,
  flexRow,
  makeCardRect,
  obj,
  PANEL_CONTENT_Z_LIFT,
  RoundedRectangle,
  tintRoundedRect
} from "./UIKitHelpers"
import {
  DEFAULT_NOTE_TEXT,
  findCameraObject,
  findSceneObjectInWorld,
  formatMarkerLabel,
  getTagAccentColor,
  MarkerActivatedEvent,
  MarkerRecord,
  MarkerTag,
  PLANE_DEFINITIONS,
  PlaneKey,
  TAG_CHIP_NAMES,
  TAG_OPTIONS
} from "./RoofScopeTypes"

// Constant high-contrast pin colors (B3 & B5: pin color stays constant across tags;
// bright saturated amber-orange with a dark collar/outline for legibility against bright sky & dark roof).
const PIN_HEAD_COLOR = new vec4(1.0, 0.36, 0.08, 1.0)
const PIN_CONE_COLOR = new vec4(0.96, 0.68, 0.10, 1.0)
const PIN_OUTLINE_COLOR = new vec4(0.06, 0.07, 0.09, 1.0)
const RING_HIGHLIGHT_COLOR = new vec4(0.18, 0.92, 1.0, 1.0)
const LABEL_BACKING_COLOR = new vec4(0.06, 0.07, 0.10, 0.90)
const NOTE_WINDOW_BG = new vec4(0.05, 0.07, 0.11, 0.92)
const WHITE_TEXT = new vec4(1.0, 1.0, 1.0, 1.0)
const SUBTLE_TEXT = new vec4(0.76, 0.85, 0.95, 1.0)

@component
export class MarkerManager extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("World-tracked parent for spawned markers (defaults to this SceneObject)")
  markerRoot: SceneObject

  @input
  @allowUndefined
  @hint("Scene-authored host for the active marker TagRow")
  tagRowHost: SceneObject

  @input
  @allowUndefined
  @hint("Scene-authored host for the active marker NoteWindow")
  activeNoteWindowHost: SceneObject

  @input
  @allowUndefined
  @hint("Main perspective Camera SceneObject")
  cameraObject: SceneObject

  @input
  @allowUndefined
  @hint("Primitive sphere mesh for pin head and ring")
  sphereMesh: RenderMesh

  @input
  @allowUndefined
  @hint("Primitive cone mesh for pin tip")
  coneMesh: RenderMesh

  @input
  @allowUndefined
  @hint("Primitive cylinder mesh for collar and active ring")
  cylinderMesh: RenderMesh

  @input
  @allowUndefined
  @hint("Base unlit material cloned per marker part")
  unlitMaterial: Material

  // --- Single source of truth state ---
  private markers: MarkerRecord[] = []
  private nextMarkerNumber: number = 1
  private activeMarkerId: number | null = null
  private captureCount: number = 0
  private summaryOpen: boolean = false
  private tagRowVisible: boolean = false
  private noteStatusText: string = ""
  private liveTranscriptText: string = ""

  private planes: Record<PlaneKey, boolean> = {
    Front: false,
    Back: false,
    Left: false,
    Right: false
  }

  // --- Runtime UI handles ---
  private tagRowContent: SceneObject | null = null
  private tagButtons: Map<Exclude<MarkerTag, null>, Button> = new Map()
  private noteWindowContent: SceneObject | null = null
  private noteWindowHeaderText: Text | null = null
  private noteWindowBodyText: Text | null = null
  private noteWindowStatusText: Text | null = null
  private noteWindowAccentRect: RoundedRectangle | null = null

  // --- Events ---
  private stateChangedEvent = new Event<void>()
  public readonly onStateChanged: PublicApi<void> = this.stateChangedEvent.publicApi()

  private markerActivatedEvent = new Event<MarkerActivatedEvent>()
  public readonly onMarkerActivated: PublicApi<MarkerActivatedEvent> = this.markerActivatedEvent.publicApi()

  private summaryVisibilityEvent = new Event<boolean>()
  public readonly onSummaryVisibilityChanged: PublicApi<boolean> = this.summaryVisibilityEvent.publicApi()

  private captureTriggeredEvent = new Event<number>()
  public readonly onCaptureTriggered: PublicApi<number> = this.captureTriggeredEvent.publicApi()

  private resetCompletedEvent = new Event<void>()
  public readonly onResetCompleted: PublicApi<void> = this.resetCompletedEvent.publicApi()

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
  }

  private onStart(): void {
    if (!this.markerRoot || isNull(this.markerRoot)) {
      this.markerRoot = this.sceneObject
    }
    if (!this.cameraObject || isNull(this.cameraObject)) {
      const cam = findCameraObject()
      if (cam) this.cameraObject = cam
    }
    if (!this.tagRowHost || isNull(this.tagRowHost)) {
      const found = findSceneObjectInWorld("TagRow")
      if (found) this.tagRowHost = found
    }
    if (!this.activeNoteWindowHost || isNull(this.activeNoteWindowHost)) {
      const found = findSceneObjectInWorld("ActiveNoteWindow")
      if (found) this.activeNoteWindowHost = found
    }

    this.buildTagRowUI()
    this.buildActiveNoteWindowUI()
    this.refreshFloatingOverlaysVisibility()

    console.log("[MarkerManager] Initialized cleanly. Markers: 0, Captures: 0")
    this.stateChangedEvent.invoke()
  }

  private onUpdate(): void {
    if (!this.cameraObject || isNull(this.cameraObject)) return
    const camPos = this.cameraObject.getTransform().getWorldPosition()

    // Billboard every marker's label toward the camera
    for (let i = 0; i < this.markers.length; i++) {
      const rec = this.markers[i]
      if (!rec.sceneObject || isNull(rec.sceneObject)) continue
      const labelObj = rec.labelBacking.getParent()
      if (labelObj && !isNull(labelObj)) {
        this.billboardToward(labelObj, camPos)
      }
    }

    // Billboard TagRow and ActiveNoteWindow toward camera when visible
    const active = this.getActiveMarker()
    if (active && !this.summaryOpen) {
      if (this.tagRowVisible && this.tagRowHost && !isNull(this.tagRowHost)) {
        this.positionFloatingOverlay(this.tagRowHost, active.worldPosition, camPos, -14.0, 6.0)
        this.billboardToward(this.tagRowHost, camPos)
      }
      if (this.noteWindowContent && this.noteWindowContent.enabled && this.activeNoteWindowHost && !isNull(this.activeNoteWindowHost)) {
        this.positionFloatingOverlay(this.activeNoteWindowHost, active.worldPosition, camPos, 20.5, 4.0)
        this.billboardToward(this.activeNoteWindowHost, camPos)
      }
    }
  }

  private positionFloatingOverlay(
    overlayHost: SceneObject,
    markerWorldPos: vec3,
    camPos: vec3,
    verticalOffsetCm: number,
    pullTowardCamCm: number
  ): void {
    const toCam = camPos.sub(markerWorldPos)
    const dist = toCam.length
    const towardCamDir = dist > 0.01 ? toCam.normalize() : new vec3(0, 0, 1)
    const pull = Math.min(pullTowardCamCm, Math.max(0, dist - 45.0))
    const pos = markerWorldPos
      .add(new vec3(0, verticalOffsetCm, 0))
      .add(towardCamDir.uniformScale(pull))
    overlayHost.getTransform().setWorldPosition(pos)
  }

  private billboardToward(target: SceneObject, camPos: vec3): void {
    const tr = target.getTransform()
    const pos = tr.getWorldPosition()
    const toCam = camPos.sub(pos)
    if (toCam.length < 0.001) return
    const dir = toCam.normalize()
    tr.setWorldRotation(quat.lookAt(dir, vec3.up()))
  }

  // --- Public Read API (single source of truth) ---

  public getMarkers(): ReadonlyArray<MarkerRecord> {
    return this.markers
  }

  public getMarkerCount(): number {
    return this.markers.length
  }

  public getActiveMarkerId(): number | null {
    return this.activeMarkerId
  }

  public getActiveMarker(): MarkerRecord | null {
    if (this.activeMarkerId === null) return null
    return this.getMarkerById(this.activeMarkerId)
  }

  public getMarkerById(id: number): MarkerRecord | null {
    for (let i = 0; i < this.markers.length; i++) {
      if (this.markers[i].id === id) return this.markers[i]
    }
    return null
  }

  public getCaptureCount(): number {
    return this.captureCount
  }

  public isPlaneChecked(plane: PlaneKey): boolean {
    return this.planes[plane]
  }

  public getPlanesState(): Record<PlaneKey, boolean> {
    return {
      Front: this.planes.Front,
      Back: this.planes.Back,
      Left: this.planes.Left,
      Right: this.planes.Right
    }
  }

  public isSummaryOpen(): boolean {
    return this.summaryOpen
  }

  public isTagRowVisible(): boolean {
    return this.tagRowVisible
  }

  // --- Public Mutation API ---

  /**
   * B3: Places a new world-anchored marker, increments numbering, activates it,
   * deactivates the previous marker, and opens the tag row and note window.
   */
  public placeMarker(worldPosition: vec3, worldNormal: vec3, didHitSurface: boolean): MarkerRecord {
    const id = this.nextMarkerNumber
    this.nextMarkerNumber += 1

    const record = this.spawnMarkerVisual(id, worldPosition, worldNormal, didHitSurface)
    this.markers.push(record)

    // Deactivate previous active marker and activate the new one
    this.activeMarkerId = id
    this.liveTranscriptText = ""
    this.tagRowVisible = true
    this.refreshAllMarkerVisuals()
    this.refreshFloatingOverlaysVisibility()
    this.updateActiveNoteWindowContent()

    console.log(
      `[MarkerManager] Placed Marker_${id} at (${worldPosition.x.toFixed(1)}, ${worldPosition.y.toFixed(1)}, ${worldPosition.z.toFixed(1)}) hit=${didHitSurface}`
    )

    this.markerActivatedEvent.invoke({
      markerId: id,
      isNew: true,
      isReclickActive: false
    })
    this.stateChangedEvent.invoke()
    return record
  }

  /**
   * B3/B4/B5: Handles pinching an existing marker.
   * - If inactive: activates it, shows its ring, opens note window & tag row.
   * - If already active: dismisses open tag row (B5) and signals VoiceNoteController
   *   so fallback mode cycles its note or live ASR re-opens listening (B3/B4).
   */
  public handleMarkerPinched(markerId: number): void {
    if (this.summaryOpen) return
    const target = this.getMarkerById(markerId)
    if (!target) return

    const wasAlreadyActive = this.activeMarkerId === markerId
    this.activeMarkerId = markerId
    this.liveTranscriptText = ""

    if (wasAlreadyActive) {
      // B5: Pinching active marker again dismisses open tag row
      this.tagRowVisible = false
    } else {
      // B3: Re-selecting an earlier marker makes it active again & shows its controls
      this.tagRowVisible = true
    }

    this.refreshAllMarkerVisuals()
    this.refreshFloatingOverlaysVisibility()
    this.updateActiveNoteWindowContent()

    console.log(
      `[MarkerManager] Marker_${markerId} pinched (wasAlreadyActive=${wasAlreadyActive}, tagRowVisible=${this.tagRowVisible})`
    )

    this.markerActivatedEvent.invoke({
      markerId: markerId,
      isNew: false,
      isReclickActive: wasAlreadyActive
    })
    this.stateChangedEvent.invoke()
  }

  /**
   * B4: Store full note text on a marker and update its label preview and active note window.
   */
  public setMarkerNote(markerId: number, noteText: string, cannedIndex?: number): void {
    const rec = this.getMarkerById(markerId)
    if (!rec) return

    const cleaned = (noteText ?? "").trim()
    rec.note = cleaned.length > 0 ? cleaned : DEFAULT_NOTE_TEXT
    if (cannedIndex !== undefined) {
      rec.cannedIndex = cannedIndex
    }
    this.liveTranscriptText = ""

    this.refreshAllMarkerVisuals()
    if (this.activeMarkerId === markerId) {
      this.updateActiveNoteWindowContent()
    }

    console.log(`[MarkerManager] Marker_${markerId} note -> "${rec.note}"`)
    this.stateChangedEvent.invoke()
  }

  /**
   * Live status / partial transcript display for the ActiveNoteWindow.
   */
  public setActiveNoteStatus(statusText: string, partialTranscript?: string): void {
    this.noteStatusText = statusText
    if (partialTranscript !== undefined) {
      this.liveTranscriptText = partialTranscript
    }
    this.updateActiveNoteWindowContent()
  }

  /**
   * B5: Set single category tag on the active marker (replaces previous),
   * tint its label accent, and dismiss the tag row.
   */
  public setActiveMarkerTag(tag: Exclude<MarkerTag, null>): void {
    const active = this.getActiveMarker()
    if (!active) return

    active.tag = tag
    this.tagRowVisible = false
    this.refreshAllMarkerVisuals()
    this.refreshFloatingOverlaysVisibility()
    this.updateActiveNoteWindowContent()

    console.log(`[MarkerManager] Marker_${active.id} tag -> "${tag}" (TagRow dismissed)`)
    this.stateChangedEvent.invoke()
  }

  public dismissTagRow(): void {
    if (!this.tagRowVisible) return
    this.tagRowVisible = false
    this.refreshFloatingOverlaysVisibility()
    this.stateChangedEvent.invoke()
  }

  /**
   * B6: Toggle a roof plane checkbox independently.
   */
  public togglePlane(plane: PlaneKey): boolean {
    this.planes[plane] = !this.planes[plane]
    console.log(`[MarkerManager] Plane ${plane} -> ${this.planes[plane]}`)
    this.stateChangedEvent.invoke()
    return this.planes[plane]
  }

  public setPlaneChecked(plane: PlaneKey, checked: boolean): void {
    if (this.planes[plane] === checked) return
    this.planes[plane] = checked
    this.stateChangedEvent.invoke()
  }

  /**
   * B6: Increment capture counter by exactly 1 and emit flash event.
   */
  public incrementCaptures(): number {
    this.captureCount += 1
    console.log(`[MarkerManager] Capture count -> ${this.captureCount}`)
    this.captureTriggeredEvent.invoke(this.captureCount)
    this.stateChangedEvent.invoke()
    return this.captureCount
  }

  /**
   * B7: Open or close SummaryPanel (hides ChecklistBar, GazeReticle, TagRow, ActiveNoteWindow while open).
   */
  public setSummaryOpen(open: boolean): void {
    if (this.summaryOpen === open) return
    this.summaryOpen = open
    this.refreshFloatingOverlaysVisibility()
    console.log(`[MarkerManager] SummaryPanel open -> ${open}`)
    this.summaryVisibilityEvent.invoke(open)
    this.stateChangedEvent.invoke()
  }

  /**
   * B7: Reset clears all markers, numbering, active marker, notes, tags, planes, captures, and closes SummaryPanel.
   */
  public resetAll(): void {
    for (let i = 0; i < this.markers.length; i++) {
      const rec = this.markers[i]
      if (rec.sceneObject && !isNull(rec.sceneObject)) {
        rec.sceneObject.destroy()
      }
    }
    this.markers = []
    this.nextMarkerNumber = 1
    this.activeMarkerId = null
    this.captureCount = 0
    this.tagRowVisible = false
    this.liveTranscriptText = ""
    this.noteStatusText = ""

    for (let i = 0; i < PLANE_DEFINITIONS.length; i++) {
      this.planes[PLANE_DEFINITIONS[i].key] = false
    }

    const wasSummaryOpen = this.summaryOpen
    this.summaryOpen = false
    this.refreshFloatingOverlaysVisibility()

    console.log("[MarkerManager] Reset completed — all state restored to initial values.")
    if (wasSummaryOpen) {
      this.summaryVisibilityEvent.invoke(false)
    }
    this.resetCompletedEvent.invoke()
    this.stateChangedEvent.invoke()
  }

  // --- Marker Visual Construction (Primitives + Simple Cloned Materials) ---

  private cloneColoredMaterial(color: vec4): Material | null {
    if (!this.unlitMaterial || isNull(this.unlitMaterial)) return null
    const mat = this.unlitMaterial.clone()
    mat.mainPass.baseColor = color
    mat.mainPass.depthTest = true
    return mat
  }

  private addPrimitiveVisual(
    parent: SceneObject,
    name: string,
    mesh: RenderMesh | null,
    color: vec4,
    localPos: vec3,
    localScale: vec3,
    localRotEulerDeg?: vec3
  ): SceneObject {
    const part = obj(parent, name, localPos)
    part.getTransform().setLocalScale(localScale)
    if (localRotEulerDeg) {
      part.getTransform().setLocalRotation(
        quat.fromEulerAngles(
          (localRotEulerDeg.x * Math.PI) / 180,
          (localRotEulerDeg.y * Math.PI) / 180,
          (localRotEulerDeg.z * Math.PI) / 180
        )
      )
    }
    if (mesh && !isNull(mesh)) {
      const rmv = part.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      rmv.mesh = mesh
      const mat = this.cloneColoredMaterial(color)
      if (mat) {
        rmv.clearMaterials()
        rmv.addMaterial(mat)
      }
    }
    return part
  }

  private computeSurfaceOrientation(normal: vec3, didHitSurface: boolean): quat {
    if (!didHitSurface || normal.length < 0.01) {
      return quat.quatIdentity()
    }
    const n = normal.normalize()
    // Orient pin +Y axis along the surface normal so the cone tip sits on the surface
    const upDot = n.dot(vec3.up())
    if (upDot > 0.999) return quat.quatIdentity()
    if (upDot < -0.999) return quat.fromEulerAngles(Math.PI, 0, 0)
    const axis = vec3.up().cross(n).normalize()
    const angle = Math.acos(Math.max(-1, Math.min(1, upDot)))
    return quat.angleAxis(angle, axis)
  }

  private spawnMarkerVisual(
    id: number,
    worldPosition: vec3,
    worldNormal: vec3,
    didHitSurface: boolean
  ): MarkerRecord {
    const markerObj = global.scene.createSceneObject(`Marker_${id}`)
    markerObj.setParent(this.markerRoot)
    const tr = markerObj.getTransform()
    tr.setWorldPosition(worldPosition)
    tr.setWorldRotation(this.computeSurfaceOrientation(worldNormal, didHitSurface))

    // PinVisual (~7 cm tall along local +Y): cone tip touches hit point, sphere head sits on top, dark collar outlines it
    const pinVisual = obj(markerObj, "PinVisual")
    // Downward cone pointing at (0,0,0), center at y=2.0, rotated 180 deg around X so tip is at y=0
    this.addPrimitiveVisual(
      pinVisual,
      "PinCone",
      this.coneMesh,
      PIN_CONE_COLOR,
      new vec3(0, 2.0, 0),
      new vec3(2.2, 4.0, 2.2),
      new vec3(180, 0, 0)
    )
    // Dark outline collar for contrast on bright sky
    this.addPrimitiveVisual(
      pinVisual,
      "PinOutlineCollar",
      this.cylinderMesh,
      PIN_OUTLINE_COLOR,
      new vec3(0, 4.4, 0),
      new vec3(3.7, 0.7, 3.7)
    )
    // Bright saturated pin head (constant color regardless of tag per B5)
    this.addPrimitiveVisual(
      pinVisual,
      "PinHead",
      this.sphereMesh,
      PIN_HEAD_COLOR,
      new vec3(0, 5.4, 0),
      new vec3(3.4, 3.4, 3.4)
    )

    // RingHighlight — visible only on active marker (B2 & B3)
    const ringHighlight = obj(markerObj, "RingHighlight")
    this.addPrimitiveVisual(
      ringHighlight,
      "RingOuter",
      this.cylinderMesh,
      RING_HIGHLIGHT_COLOR,
      new vec3(0, 5.4, 0),
      new vec3(6.8, 0.55, 6.8)
    )
    this.addPrimitiveVisual(
      ringHighlight,
      "RingInnerContrast",
      this.cylinderMesh,
      PIN_OUTLINE_COLOR,
      new vec3(0, 5.4, 0),
      new vec3(5.4, 0.62, 5.4)
    )

    // Label — billboarded to camera, positioned above pin (white text on dark backing + colored tag accent bar)
    const labelRoot = obj(markerObj, "Label", new vec3(0, 10.5, 0))
    new CanvasController(labelRoot).ensure(new vec2(26, 5.5))

    const labelBacking = obj(labelRoot, "LabelBacking")
    const backRect = makeCardRect(labelBacking, 24.0, 4.8, {
      cornerRadius: 1.0,
      color: LABEL_BACKING_COLOR
    })
    backRect.border = true
    backRect.borderSize = 0.14
    backRect.borderColor = new vec4(0.85, 0.90, 0.96, 0.55)

    // Left accent pill tinted by tag color (B5)
    const labelAccent = obj(labelRoot, "LabelAccent", new vec3(-10.8, 0, 0.25))
    makeCardRect(labelAccent, 1.4, 3.8, {
      cornerRadius: 0.4,
      color: getTagAccentColor(null)
    })

    // White high-contrast label text
    const labelTextObj = obj(labelRoot, "LabelText", new vec3(0.8, 0, 0.45))
    const labelText = labelTextObj.createComponent("Component.Text") as Text
    labelText.text = `${id}`
    labelText.depthTest = true
    applyTextRole(labelText, "Headline2", 140)
    labelText.textFill.color = WHITE_TEXT
    labelText.horizontalAlignment = HorizontalAlignment.Center
    labelText.verticalAlignment = VerticalAlignment.Center
    labelText.horizontalOverflow = HorizontalOverflow.Overflow
    labelText.verticalOverflow = VerticalOverflow.Overflow
    labelText.layoutRect = Rect.create(-10.5, 10.5, -2.0, 2.0)

    // Marker Interactable on Marker_N itself so pinching any marker re-selects / cycles its note!
    const collider = markerObj.createComponent("Physics.ColliderComponent") as ColliderComponent
    const sphereShape = Shape.createSphereShape()
    sphereShape.radius = 6.5
    collider.shape = sphereShape
    collider.fitVisual = false

    const interactable = markerObj.createComponent(Interactable.getTypeName()) as Interactable
    interactable.onTriggerEnd.add(() => {
      this.handleMarkerPinched(id)
    })

    return {
      id: id,
      worldPosition: worldPosition,
      worldNormal: worldNormal,
      didHitSurface: didHitSurface,
      tag: null,
      note: DEFAULT_NOTE_TEXT,
      cannedIndex: -1,
      sceneObject: markerObj,
      ringHighlight: ringHighlight,
      labelText: labelText,
      labelAccent: labelAccent,
      labelBacking: labelBacking
    }
  }

  private refreshAllMarkerVisuals(): void {
    const total = this.markers.length
    for (let i = 0; i < total; i++) {
      const rec = this.markers[i]
      if (!rec.sceneObject || isNull(rec.sceneObject)) continue

      const isActive = rec.id === this.activeMarkerId
      rec.ringHighlight.enabled = isActive
      rec.labelText.text = formatMarkerLabel(rec.id, rec.note, total)

      const accentColor = getTagAccentColor(rec.tag)
      const accentRR = rec.labelAccent.getComponent(RoundedRectangle.getTypeName()) as RoundedRectangle | null
      tintRoundedRect(accentRR, accentColor)

      const backingRR = rec.labelBacking.getComponent(RoundedRectangle.getTypeName()) as RoundedRectangle | null
      if (backingRR && !isNull(backingRR)) {
        backingRR.borderColor = isActive ? RING_HIGHLIGHT_COLOR : accentColor
      }
    }
  }

  // --- TagRow UI (UIKit 4.0) ---

  private buildTagRowUI(): void {
    if (!this.tagRowHost || isNull(this.tagRowHost)) {
      console.warn("[MarkerManager] TagRow host not found in scene; creating fallback host.")
      this.tagRowHost = global.scene.createSceneObject("TagRow")
    }

    // Never disable TagRow host itself if scripts attach to it; toggle TagRowContent child.
    this.tagRowContent = obj(this.tagRowHost, "TagRowContent")
    const rowWidth = 42.0
    const rowHeight = 6.2
    new CanvasController(this.tagRowContent).ensure(new vec2(rowWidth, rowHeight))

    const backingObj = obj(this.tagRowContent, "TagRowBacking")
    const backing = makeCardRect(backingObj, rowWidth, rowHeight, {
      cornerRadius: 1.4,
      color: new vec4(0.06, 0.08, 0.12, 0.88)
    })
    backing.border = true
    backing.borderSize = 0.12
    backing.borderColor = new vec4(0.55, 0.72, 0.90, 0.5)

    const contentHost = obj(this.tagRowContent, "TagRowItems", new vec3(0, 0, PANEL_CONTENT_Z_LIFT))
    const row = flexRow(contentHost, rowWidth - 1.6, rowHeight - 1.0, {
      gap: 1.1,
      padX: 0.6,
      padY: 0.4,
      justify: FlexJustify.Center,
      align: FlexAlign.Center
    })

    for (let i = 0; i < TAG_OPTIONS.length; i++) {
      const tag = TAG_OPTIONS[i]
      const chipName = TAG_CHIP_NAMES[tag]
      const {button} = addButton(
        row,
        tag,
        9.0,
        4.2,
        () => {
          this.setActiveMarkerTag(tag)
        },
        {
          role: "Button",
          variant: {shape: "Capsule", style: "Secondary"}
        }
      )
      button.sceneObject.name = chipName
      this.tagButtons.set(tag, button)
    }

    this.tagRowContent.enabled = false
  }

  // --- ActiveNoteWindow UI (UIKit RoundedRectangle + Text) ---

  private buildActiveNoteWindowUI(): void {
    if (!this.activeNoteWindowHost || isNull(this.activeNoteWindowHost)) {
      this.activeNoteWindowHost = global.scene.createSceneObject("ActiveNoteWindow")
    }

    this.noteWindowContent = obj(this.activeNoteWindowHost, "ActiveNoteWindowContent")
    const w = 34.0
    const h = 9.2
    new CanvasController(this.noteWindowContent).ensure(new vec2(w, h))

    const cardObj = obj(this.noteWindowContent, "NoteWindowCard")
    const card = makeCardRect(cardObj, w, h, {
      cornerRadius: 1.2,
      color: NOTE_WINDOW_BG
    })
    card.border = true
    card.borderSize = 0.14
    card.borderColor = RING_HIGHLIGHT_COLOR

    // Colored tag accent strip on left edge
    const accentObj = obj(this.noteWindowContent, "NoteWindowAccent", new vec3(-w / 2 + 1.1, 0, 0.25))
    this.noteWindowAccentRect = makeCardRect(accentObj, 0.9, h - 1.6, {
      cornerRadius: 0.35,
      color: getTagAccentColor(null)
    })

    // Header text: "Marker #1 · Note"
    const headerObj = obj(this.noteWindowContent, "NoteWindowHeader", new vec3(0.6, 2.6, PANEL_CONTENT_Z_LIFT + DYNAMIC_TEXT_Z_OFFSET))
    const headerText = headerObj.createComponent("Component.Text") as Text
    headerText.text = "Marker #1"
    headerText.depthTest = true
    applyTextRole(headerText, "Caption", 125)
    headerText.textFill.color = SUBTLE_TEXT
    headerText.horizontalAlignment = HorizontalAlignment.Left
    headerText.verticalAlignment = VerticalAlignment.Center
    headerText.layoutRect = Rect.create(-14.5, 14.5, -1.2, 1.2)
    this.noteWindowHeaderText = headerText

    // Body text: full note or live transcript
    const bodyObj = obj(this.noteWindowContent, "NoteWindowBody", new vec3(0.6, 0.0, PANEL_CONTENT_Z_LIFT + DYNAMIC_TEXT_Z_OFFSET))
    const bodyText = bodyObj.createComponent("Component.Text") as Text
    bodyText.text = DEFAULT_NOTE_TEXT
    bodyText.depthTest = true
    applyTextRole(bodyText, "Body", 125)
    bodyText.textFill.color = WHITE_TEXT
    bodyText.horizontalAlignment = HorizontalAlignment.Left
    bodyText.verticalAlignment = VerticalAlignment.Center
    bodyText.horizontalOverflow = HorizontalOverflow.Wrap
    bodyText.verticalOverflow = VerticalOverflow.Overflow
    bodyText.layoutRect = Rect.create(-14.5, 14.5, -2.0, 2.0)
    this.noteWindowBodyText = bodyText

    // Status line: Listening / Fallback hint
    const statusObj = obj(this.noteWindowContent, "NoteWindowStatus", new vec3(0.6, -2.9, PANEL_CONTENT_Z_LIFT + DYNAMIC_TEXT_Z_OFFSET))
    const statusText = statusObj.createComponent("Component.Text") as Text
    statusText.text = ""
    statusText.depthTest = true
    applyTextRole(statusText, "Caption", 105)
    statusText.textFill.color = RING_HIGHLIGHT_COLOR
    statusText.horizontalAlignment = HorizontalAlignment.Left
    statusText.verticalAlignment = VerticalAlignment.Center
    statusText.layoutRect = Rect.create(-14.5, 14.5, -1.1, 1.1)
    this.noteWindowStatusText = statusText

    this.noteWindowContent.enabled = false
  }

  private updateActiveNoteWindowContent(): void {
    const active = this.getActiveMarker()
    if (!active) return

    if (this.noteWindowHeaderText) {
      const tagDisplay = active.tag ?? "Untagged"
      this.noteWindowHeaderText.text = `Marker #${active.id} · ${tagDisplay}`
    }
    if (this.noteWindowBodyText) {
      const displayBody =
        this.liveTranscriptText.trim().length > 0 ? `"${this.liveTranscriptText.trim()}"` : active.note
      this.noteWindowBodyText.text = displayBody
    }
    if (this.noteWindowStatusText) {
      this.noteWindowStatusText.text = this.noteStatusText
    }
    if (this.noteWindowAccentRect) {
      tintRoundedRect(this.noteWindowAccentRect, getTagAccentColor(active.tag))
    }
  }

  private refreshFloatingOverlaysVisibility(): void {
    const hasActive = this.activeMarkerId !== null
    if (this.tagRowContent && !isNull(this.tagRowContent)) {
      this.tagRowContent.enabled = hasActive && this.tagRowVisible && !this.summaryOpen
    }
    if (this.noteWindowContent && !isNull(this.noteWindowContent)) {
      this.noteWindowContent.enabled = hasActive && !this.summaryOpen
    }
  }
}
