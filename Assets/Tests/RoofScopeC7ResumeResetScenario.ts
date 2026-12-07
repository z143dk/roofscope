// RoofScopeC7ResumeResetScenario.ts — B9 Criterion 7:
// ResumeButton closes SummaryPanel preserving all state; reopening Finish and pinching ResetButton
// once arms it ("Sure?" — state intact), and a second pinch clears every piece of state and restarts numbering at 1.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getRoofScopeControllers, getTextByName, RoofScopeLeafInteractor} from "./RoofScopeLeafInteractor"

@component
export class RoofScopeC7ResumeResetScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new RoofScopeLeafInteractor()
    await interactor.waitReady()

    const ctrls = getRoofScopeControllers()
    await interactor.ensureCleanState(ctrls)

    const summaryContent = findSceneObjectByName("SummaryPanelContent")
    const checklistContent = findSceneObjectByName("ChecklistBarContent")
    expect(summaryContent).not.toBeNull()
    expect(checklistContent).not.toBeNull()

    // Populate state: plane Front, 2 markers (Marker 1 tagged Damage + note), 1 capture
    await interactor.pinchInteractable("PlaneCheckbox_F")

    await interactor.pinchOpenSpace()
    ctrls.voiceNoteController.receiveTranscript("Hail dent on ridge", true)
    await interactor.pinchInteractable("TagChip_Damage")

    await interactor.pinchOpenSpace()
    await interactor.holdPinchInteractable("CaptureControl", 1500)

    // 1. Open Finish -> Resume -> verify SummaryPanel closes & ALL state preserved
    await interactor.pinchInteractable("FinishButton")
    expect(summaryContent!.enabled).toBe(true)

    await interactor.pinchInteractable("ResumeButton")
    await sleep(200)

    expect(ctrls.markerManager.isSummaryOpen()).toBe(false)
    expect(summaryContent!.enabled).toBe(false)
    expect(checklistContent!.enabled).toBe(true)
    expect(ctrls.markerManager.getMarkerCount()).toBe(2)
    expect(ctrls.markerManager.getMarkerById(1)!.tag).toBe("Damage")
    expect(ctrls.markerManager.getMarkerById(1)!.note).toBe("Hail dent on ridge")
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(true)
    expect(ctrls.markerManager.getCaptureCount()).toBe(1)

    // 2. Reopen Finish -> Pinch ResetButton ONCE -> armed ("Sure?"), state STILL intact
    await interactor.pinchInteractable("FinishButton")
    expect(summaryContent!.enabled).toBe(true)
    expect(ctrls.summaryController.isResetArmed()).toBe(false)

    await interactor.pinchInteractable("ResetButton")
    await sleep(150)

    expect(ctrls.summaryController.isResetArmed()).toBe(true)
    expect(ctrls.markerManager.getMarkerCount()).toBe(2)
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(true)
    expect(ctrls.markerManager.getCaptureCount()).toBe(1)
    expect(summaryContent!.enabled).toBe(true)

    // 3. Pinch ResetButton a SECOND time -> clears EVERY piece of state & closes SummaryPanel
    await interactor.pinchInteractable("ResetButton")
    await sleep(250)

    expect(ctrls.summaryController.isResetArmed()).toBe(false)
    expect(ctrls.markerManager.isSummaryOpen()).toBe(false)
    expect(summaryContent!.enabled).toBe(false)
    expect(checklistContent!.enabled).toBe(true)
    expect(ctrls.markerManager.getMarkerCount()).toBe(0)
    expect(ctrls.markerManager.getActiveMarkerId()).toBeNull()
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Back")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Left")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Right")).toBe(false)
    expect(ctrls.markerManager.getCaptureCount()).toBe(0)
    expect(getTextByName("MarkerCounterText")).toBe("Markers: 0")
    expect(getTextByName("CaptureCounterText")).toBe("Captures: 0")

    // 4. Verify numbering restarts cleanly at 1
    await interactor.pinchOpenSpace()
    expect(ctrls.markerManager.getMarkerCount()).toBe(1)
    expect(ctrls.markerManager.getActiveMarkerId()).toBe(1)
    expect(findSceneObjectByName("Marker_1")).not.toBeNull()
  }
}
