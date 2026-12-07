// RoofScopeLeafInteractor.ts — Shared LEAF interactor and scene lookup helpers for RoofScope B9 scenarios.

import {InteractorTriggerType} from "InteractionKit.lspkg/Core/Interactor/Interactor"
import {DefaultLeafInteractor} from "Leaf.lspkg/Interactors/interactor/DefaultLeafInteractor"
import {LeafHandInteractor} from "Leaf.lspkg/Interactors/interactor/LeafTwoHandInteractor"
import {findInteractablesByName} from "Leaf.lspkg/Interactors/InteractableUtils"
import {awaitEventOnce, findSceneObjectByName, nextFrame, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {ChecklistController} from "../Scripts/ChecklistController"
import {MarkerManager} from "../Scripts/MarkerManager"
import {MarkerPlacer} from "../Scripts/MarkerPlacer"
import {SummaryController} from "../Scripts/SummaryController"
import {VoiceNoteController} from "../Scripts/VoiceNoteController"

export interface RoofScopeControllers {
  markerManager: MarkerManager
  markerPlacer: MarkerPlacer
  voiceNoteController: VoiceNoteController
  checklistController: ChecklistController
  summaryController: SummaryController
  cameraObject: SceneObject
}

export function getRoofScopeControllers(): RoofScopeControllers {
  const markerRoot = findSceneObjectByName("MarkerRoot")
  if (!markerRoot) throw new Error("MarkerRoot SceneObject not found")

  const markerManager = markerRoot.getComponent(MarkerManager.getTypeName()) as MarkerManager | null
  if (!markerManager) throw new Error("MarkerManager component not found on MarkerRoot")

  const markerPlacer = markerRoot.getComponent(MarkerPlacer.getTypeName()) as MarkerPlacer | null
  if (!markerPlacer) throw new Error("MarkerPlacer component not found on MarkerRoot")

  const voiceNoteController = markerRoot.getComponent(
    VoiceNoteController.getTypeName()
  ) as VoiceNoteController | null
  if (!voiceNoteController) throw new Error("VoiceNoteController component not found on MarkerRoot")

  const checklistBar = findSceneObjectByName("ChecklistBar")
  if (!checklistBar) throw new Error("ChecklistBar SceneObject not found")
  const checklistController = checklistBar.getComponent(
    ChecklistController.getTypeName()
  ) as ChecklistController | null
  if (!checklistController) throw new Error("ChecklistController component not found on ChecklistBar")

  const summaryPanel = findSceneObjectByName("SummaryPanel")
  if (!summaryPanel) throw new Error("SummaryPanel SceneObject not found")
  const summaryController = summaryPanel.getComponent(
    SummaryController.getTypeName()
  ) as SummaryController | null
  if (!summaryController) throw new Error("SummaryController component not found on SummaryPanel")

  const cameraObject = findSceneObjectByName("Camera Object")
  if (!cameraObject) throw new Error("Camera Object SceneObject not found")

  return {
    markerManager,
    markerPlacer,
    voiceNoteController,
    checklistController,
    summaryController,
    cameraObject
  }
}

export function getTextByName(objectName: string): string {
  const obj = findSceneObjectByName(objectName)
  if (!obj) throw new Error(`SceneObject "${objectName}" not found`)
  const txt = obj.getComponent("Component.Text") as Text | null
  if (!txt) throw new Error(`Component.Text not found on "${objectName}"`)
  return txt.text
}

export class RoofScopeLeafInteractor extends DefaultLeafInteractor {
  /**
   * Wait until MarkerPlacer.onUpdate() has discovered and bound this LEAF interactor.
   */
  async waitReady(): Promise<void> {
    await sleep(1500)
    await nextFrame()
    await nextFrame()
  }

  /**
   * Reset all RoofScope state before starting assertions so each scenario is deterministic.
   */
  async ensureCleanState(controllers: RoofScopeControllers): Promise<void> {
    controllers.markerManager.resetAll()
    await sleep(250)
    await nextFrame()
  }

  /**
   * Simulates a real open-space right-hand pinch (away from bottom HUD and UI interactables),
   * flowing through IK HandInputData / HandInteractor -> MarkerPlacer.
   */
  async pinchOpenSpace(): Promise<void> {
    await this.exitHover()
    this.overrideInteractable = undefined
    const rightHand = LeafHandInteractor.get("right")
    await rightHand.hand.setScreenPosition(new vec2(0.75, 0.3), 55)
    await rightHand.hand.makeGesture("neutral")
    await sleep(120)
    await rightHand.hand.makeGesture("pinch")
    await sleep(150)
    await rightHand.hand.makeGesture("neutral")
    await sleep(300)
    await rightHand.hand.hide()
    await nextFrame()
  }

  /**
   * Pinches an enabled Interactable by exact SceneObject name.
   */
  async pinchInteractable(name: string): Promise<void> {
    const matches = findInteractablesByName(name, undefined, true)
    const target = matches[0]
    if (!target) {
      throw new Error(`Interactable "${name}" not found or not enabled`)
    }
    await this.trigger(target)
    await sleep(250)
  }

  /**
   * Holds a pinch on an enabled Interactable for `holdMs` milliseconds (measured on Lens engine clock
   * after onTriggerStart fires), then releases.
   * Used to test short vs long pinch on LongPressButton (CaptureControl).
   */
  async holdPinchInteractable(name: string, holdMs: number): Promise<void> {
    const matches = findInteractablesByName(name, undefined, true)
    const target = matches[0]
    if (!target) {
      throw new Error(`Interactable "${name}" not found or not enabled`)
    }
    await this.enterHover(target)
    await nextFrame()
    const triggerStarted = awaitEventOnce(target.onTriggerStart, {
      timeoutMs: 3000,
      description: `onTriggerStart on "${name}"`
    })
    this.setTriggerType(InteractorTriggerType.Select)
    await triggerStarted

    const startSec = getTime()
    const holdSec = holdMs / 1000.0
    while (getTime() - startSec < holdSec) {
      await nextFrame()
    }

    const triggerEnded = awaitEventOnce(target.onTriggerEnd, {
      timeoutMs: 3000,
      description: `onTriggerEnd on "${name}"`
    })
    this.setTriggerType(InteractorTriggerType.None)
    await triggerEnded
    await nextFrame()
    await this.exitHover()
    await sleep(250)
  }
}
