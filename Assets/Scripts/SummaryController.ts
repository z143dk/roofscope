// SummaryController.ts — Centered on-demand Inspection Summary panel (B7) using UIKit 4.0 Frame + ScrollWindow.

import {ScrollWindow} from "UIKit.lspkg/Scripts/Components/ScrollWindow/ScrollWindow"
import {CanvasController} from "UIKit.lspkg/Scripts/Utility/CanvasController"
import {MarkerManager} from "./MarkerManager"
import {
  findCameraObject,
  findSceneObjectInWorld,
  formatSummaryFooter,
  formatSummaryLine
} from "./RoofScopeTypes"
import {
  addButton,
  applyTextRole,
  Button,
  DYNAMIC_TEXT_Z_OFFSET,
  ElementContent,
  FlexAlign,
  FlexDirection,
  FlexJustify,
  flexRow,
  makeCardRect,
  makeFixedFrame,
  obj,
  PANEL_CONTENT_Z_LIFT
} from "./UIKitHelpers"

const PANEL_WIDTH = 56.0
const PANEL_HEIGHT = 38.0
const SCROLL_WIDTH = 50.0
const SCROLL_HEIGHT = 21.5
const LINE_HEIGHT_CM = 3.2
const PANEL_DISTANCE_CM = 108.0

const WHITE_TEXT = new vec4(1.0, 1.0, 1.0, 1.0)
const SUBTITLE_COLOR = new vec4(0.75, 0.88, 1.0, 1.0)
const LIST_BG_COLOR = new vec4(0.05, 0.06, 0.09, 0.82)

@component
export class SummaryController extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Reference to MarkerManager component")
  markerManager: MarkerManager

  @input
  @allowUndefined
  @hint("Main perspective Camera SceneObject")
  cameraObject: SceneObject

  private panelContent: SceneObject | null = null
  private summaryListText: Text | null = null
  private summaryListContentObj: SceneObject | null = null
  private scrollWindow: ScrollWindow | null = null
  private footerText: Text | null = null
  private resetButton: Button | null = null
  private resetButtonContent: ElementContent | null = null
  private resumeButton: Button | null = null
  private resetArmed: boolean = false

  onAwake(): void {
    this.createEvent("OnStartEvent").bind(() => this.onStart())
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

    this.buildSummaryPanelUI()

    if (this.markerManager) {
      this.markerManager.onSummaryVisibilityChanged.add((open: boolean) => this.onSummaryVisibilityChanged(open))
      this.markerManager.onStateChanged.add(() => {
        if (this.markerManager && this.markerManager.isSummaryOpen()) {
          this.refreshSummaryContent()
        }
      })
      this.markerManager.onResetCompleted.add(() => {
        this.disarmReset()
        this.refreshSummaryContent()
      })
    }

    console.log("[SummaryController] Initialized (hidden until Finish).")
  }

  public isResetArmed(): boolean {
    return this.resetArmed
  }

  public getSummaryListText(): string {
    return this.summaryListText ? this.summaryListText.text : ""
  }

  public getFooterText(): string {
    return this.footerText ? this.footerText.text : ""
  }

  private buildSummaryPanelUI(): void {
    // Toggle panelContent child rather than disabling this.sceneObject (keeps lifecycle active)
    this.panelContent = obj(this.sceneObject, "SummaryPanelContent")
    new CanvasController(this.panelContent).ensure(new vec2(PANEL_WIDTH + 6, PANEL_HEIGHT + 6))

    const frameHost = obj(this.panelContent, "SummaryFrameHost")
    const frame = makeFixedFrame(frameHost)
    frame.innerSize = new vec2(PANEL_WIDTH, PANEL_HEIGHT)
    frame.onInitialized.add(() => {
      frame.showCloseButton = false
      frame.innerSize = new vec2(PANEL_WIDTH, PANEL_HEIGHT)
    })

    const content = obj(this.panelContent, "SummaryLayoutRoot", new vec3(0, 0, PANEL_CONTENT_Z_LIFT))

    // Title: "Inspection summary" (B7)
    const titleObj = obj(content, "SummaryTitleText", new vec3(0, 15.6, DYNAMIC_TEXT_Z_OFFSET))
    const titleText = titleObj.createComponent("Component.Text") as Text
    titleText.text = "Inspection summary"
    titleText.depthTest = true
    applyTextRole(titleText, "Headline1", PANEL_DISTANCE_CM)
    titleText.textFill.color = WHITE_TEXT
    titleText.horizontalAlignment = HorizontalAlignment.Center
    titleText.verticalAlignment = VerticalAlignment.Center
    titleText.layoutRect = Rect.create(-PANEL_WIDTH / 2 + 2, PANEL_WIDTH / 2 - 2, -2.5, 2.5)

    // Scrollable SummaryList region (B7)
    const listArea = obj(content, "SummaryListArea", new vec3(0, 2.2, 0.1))
    const listCard = makeCardRect(listArea, SCROLL_WIDTH + 1.6, SCROLL_HEIGHT + 1.2, {
      cornerRadius: 1.0,
      color: LIST_BG_COLOR
    })
    listCard.border = true
    listCard.borderSize = 0.1
    listCard.borderColor = new vec4(0.5, 0.65, 0.85, 0.35)

    const scrollObj = obj(listArea, "SummaryList", new vec3(0, 0, 0.25))
    const scroll = scrollObj.createComponent(ScrollWindow.getTypeName()) as ScrollWindow
    scroll.contentOrigin = "TopLeft"
    scroll.windowSize = new vec2(SCROLL_WIDTH, SCROLL_HEIGHT)
    scroll.vertical = true
    scroll.horizontal = false
    scroll.initialize()
    this.scrollWindow = scroll

    const listTextHost = obj(scrollObj, "SummaryListText", new vec3(1.2, -1.0, 0.15))
    const listText = listTextHost.createComponent("Component.Text") as Text
    listText.text = "No markers placed yet."
    listText.depthTest = true
    applyTextRole(listText, "Body", PANEL_DISTANCE_CM)
    listText.textFill.color = WHITE_TEXT
    listText.horizontalAlignment = HorizontalAlignment.Left
    listText.verticalAlignment = VerticalAlignment.Top
    listText.horizontalOverflow = HorizontalOverflow.Wrap
    listText.verticalOverflow = VerticalOverflow.Overflow
    listText.layoutRect = Rect.create(0, SCROLL_WIDTH - 2.4, -SCROLL_HEIGHT, 0)
    this.summaryListText = listText
    this.summaryListContentObj = listTextHost

    scroll.addObject(listTextHost)
    scroll.scrollDimensions = new vec2(SCROLL_WIDTH, SCROLL_HEIGHT)

    // Footer line (B7): "Planes done: Front, Back · Markers: 6 · Captures: 2"
    const footerObj = obj(content, "SummaryFooterText", new vec3(0, -10.8, DYNAMIC_TEXT_Z_OFFSET))
    const footer = footerObj.createComponent("Component.Text") as Text
    footer.text = "Planes done: None · Markers: 0 · Captures: 0"
    footer.depthTest = true
    applyTextRole(footer, "Subheadline", PANEL_DISTANCE_CM)
    footer.textFill.color = SUBTITLE_COLOR
    footer.horizontalAlignment = HorizontalAlignment.Center
    footer.verticalAlignment = VerticalAlignment.Center
    footer.horizontalOverflow = HorizontalOverflow.Wrap
    footer.verticalOverflow = VerticalOverflow.Overflow
    footer.layoutRect = Rect.create(-PANEL_WIDTH / 2 + 2, PANEL_WIDTH / 2 - 2, -2.0, 2.0)
    this.footerText = footer

    // Action buttons row: ResumeButton + ResetButton (B7)
    const btnRowHost = obj(content, "SummaryButtonsHost", new vec3(0, -15.6, 0.15))
    const btnRow = flexRow(btnRowHost, 34.0, 5.4, {
      gap: 4.0,
      justify: FlexJustify.Center,
      align: FlexAlign.Center
    })

    const resumeBuilt = addButton(
      btnRow,
      "Resume",
      14.0,
      4.8,
      () => this.onResumeClicked(),
      {
        role: "Button",
        variant: {shape: "Capsule", style: "Primary"}
      }
    )
    resumeBuilt.button.sceneObject.name = "ResumeButton"
    this.resumeButton = resumeBuilt.button

    const resetBuilt = addButton(
      btnRow,
      "Reset",
      14.0,
      4.8,
      () => this.onResetClicked(),
      {
        role: "Button",
        variant: {shape: "Capsule", style: "Secondary"}
      }
    )
    resetBuilt.button.sceneObject.name = "ResetButton"
    this.resetButton = resetBuilt.button
    this.resetButtonContent = resetBuilt.content

    // Hidden on launch (B7 & B8)
    this.panelContent.enabled = false
  }

  private onSummaryVisibilityChanged(open: boolean): void {
    if (!this.panelContent || isNull(this.panelContent)) return

    if (open) {
      this.disarmReset()
      this.refreshSummaryContent()
      this.positionCenteredInFrontOfCamera()
      this.panelContent.enabled = true
    } else {
      this.disarmReset()
      this.panelContent.enabled = false
    }
  }

  private positionCenteredInFrontOfCamera(): void {
    if (!this.cameraObject || isNull(this.cameraObject)) return
    const camTr = this.cameraObject.getTransform()
    const camPos = camTr.getWorldPosition()
    const lookDir = camTr.back

    // Keep panel upright (yaw-only toward camera) and slightly below eye level
    let flatForward = new vec3(lookDir.x, 0, lookDir.z)
    if (flatForward.length < 0.01) {
      flatForward = new vec3(0, 0, -1)
    } else {
      flatForward = flatForward.normalize()
    }

    const lookNorm = lookDir.length > 0.01 ? lookDir.normalize() : flatForward
    const panelPos = camPos.add(lookNorm.uniformScale(PANEL_DISTANCE_CM))
    const tr = this.sceneObject.getTransform()
    tr.setWorldPosition(panelPos)
    tr.setWorldRotation(quat.lookAt(flatForward.uniformScale(-1), vec3.up()))
  }

  private refreshSummaryContent(): void {
    if (!this.markerManager) return

    const markers = this.markerManager.getMarkers()
    const lines: string[] = []
    let estimatedRows = 0

    for (let i = 0; i < markers.length; i++) {
      const m = markers[i]
      const line = formatSummaryLine(m.id, m.tag, m.note)
      lines.push(line)
      estimatedRows += Math.max(1, Math.ceil(line.length / 44))
    }

    const bodyStr = lines.length > 0 ? lines.join("\n") : "No markers placed yet."
    if (this.summaryListText) {
      const contentHeight = Math.max(SCROLL_HEIGHT, estimatedRows * LINE_HEIGHT_CM + 3.0)
      this.summaryListText.text = bodyStr
      this.summaryListText.layoutRect = Rect.create(0, SCROLL_WIDTH - 2.4, -contentHeight, 0)
      if (this.scrollWindow) {
        this.scrollWindow.scrollDimensions = new vec2(SCROLL_WIDTH, contentHeight)
      }
    }

    if (this.footerText) {
      this.footerText.text = formatSummaryFooter(
        this.markerManager.getPlanesState(),
        this.markerManager.getMarkerCount(),
        this.markerManager.getCaptureCount()
      )
    }
  }

  private onResumeClicked(): void {
    this.disarmReset()
    if (this.markerManager) {
      this.markerManager.setSummaryOpen(false)
    }
  }

  private onResetClicked(): void {
    if (!this.resetArmed) {
      // First pinch arms Reset -> label changes to "Sure?" (B7)
      this.resetArmed = true
      if (this.resetButtonContent) {
        this.resetButtonContent.text = "Sure?"
      }
      console.log("[SummaryController] Reset armed — pinch again ('Sure?') to confirm.")
      return
    }

    // Second pinch confirms Reset -> clears all state and closes panel (B7)
    this.disarmReset()
    if (this.markerManager) {
      this.markerManager.resetAll()
    }
  }

  private disarmReset(): void {
    this.resetArmed = false
    if (this.resetButtonContent) {
      this.resetButtonContent.text = "Reset"
    }
  }
}
