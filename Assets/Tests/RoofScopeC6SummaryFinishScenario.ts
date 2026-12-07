// RoofScopeC6SummaryFinishScenario.ts — B9 Criterion 6:
// Pinching FinishButton opens SummaryPanel (hiding ChecklistBar), with one summary line per marker
// in placement order ("N · Tag — full note", defaulting untagged to "Note"), plus accurate footer.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getRoofScopeControllers, getTextByName, RoofScopeLeafInteractor} from "./RoofScopeLeafInteractor"

@component
export class RoofScopeC6SummaryFinishScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new RoofScopeLeafInteractor()
    await interactor.waitReady()

    const ctrls = getRoofScopeControllers()
    await interactor.ensureCleanState(ctrls)

    const summaryContent = findSceneObjectByName("SummaryPanelContent")
    const checklistContent = findSceneObjectByName("ChecklistBarContent")
    expect(summaryContent).not.toBeNull()
    expect(checklistContent).not.toBeNull()

    // Setup: Front + Back planes checked
    await interactor.pinchInteractable("PlaneCheckbox_F")
    await interactor.pinchInteractable("PlaneCheckbox_B")

    // Marker 1: tagged Flashing with full multi-word note
    await interactor.pinchOpenSpace()
    const note1 = "Flashing lifted at the chimney base, about two feet."
    ctrls.voiceNoteController.receiveTranscript(note1, true)
    await interactor.pinchInteractable("TagChip_Flashing")

    // Marker 2: untagged (should format as "Note") with note
    await interactor.pinchOpenSpace()
    const note2 = "Ridge shingles curled near peak"
    ctrls.voiceNoteController.receiveTranscript(note2, true)

    // 1 capture via long pinch
    await interactor.holdPinchInteractable("CaptureControl", 1500)

    expect(summaryContent!.enabled).toBe(false)
    expect(checklistContent!.enabled).toBe(true)

    // Pinch FinishButton
    await interactor.pinchInteractable("FinishButton")
    await sleep(200)

    expect(ctrls.markerManager.isSummaryOpen()).toBe(true)
    expect(summaryContent!.enabled).toBe(true)
    expect(checklistContent!.enabled).toBe(false)

    // Verify summary list lines in placement order
    const listText = getTextByName("SummaryListText")
    const lines = listText.split("\n")
    expect(lines.length).toBe(2)
    expect(lines[0]).toBe(`1 · Flashing — ${note1}`)
    expect(lines[1]).toBe(`2 · Note — ${note2}`)

    // Verify exact footer
    const footerText = getTextByName("SummaryFooterText")
    expect(footerText).toBe("Planes done: Front, Back · Markers: 2 · Captures: 1")
  }
}
