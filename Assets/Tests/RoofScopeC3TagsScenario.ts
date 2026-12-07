// RoofScopeC3TagsScenario.ts — B9 Criterion 3:
// Pinching a tag chip sets one tag on the active marker, replaces on a second choice (never >1 tag),
// dismisses TagRow, and placing a new marker leaves the previous marker's tag and note intact.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getRoofScopeControllers, RoofScopeLeafInteractor} from "./RoofScopeLeafInteractor"

@component
export class RoofScopeC3TagsScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new RoofScopeLeafInteractor()
    await interactor.waitReady()

    const ctrls = getRoofScopeControllers()
    await interactor.ensureCleanState(ctrls)

    const tagRowContent = findSceneObjectByName("TagRowContent")
    expect(tagRowContent).not.toBeNull()

    // 1. Place Marker_1 -> TagRow appears, marker starts untagged
    await interactor.pinchOpenSpace()
    const m1 = ctrls.markerManager.getMarkerById(1)
    expect(m1).not.toBeNull()
    expect(m1!.tag).toBeNull()
    expect(ctrls.markerManager.isTagRowVisible()).toBe(true)
    expect(tagRowContent!.enabled).toBe(true)

    ctrls.voiceNoteController.receiveTranscript("Chimney flashing bent", true)
    await sleep(100)

    // 2. Pinch TagChip_Flashing -> sets tag = "Flashing" and dismisses TagRow
    await interactor.pinchInteractable("TagChip_Flashing")
    expect(m1!.tag).toBe("Flashing")
    expect(ctrls.markerManager.isTagRowVisible()).toBe(false)
    expect(tagRowContent!.enabled).toBe(false)

    // 3. Place Marker_2, then re-pinch Marker_1 to re-open TagRow and replace tag with "Damage"
    await interactor.pinchOpenSpace()
    expect(ctrls.markerManager.getActiveMarkerId()).toBe(2)

    await interactor.pinchInteractable("Marker_1")
    expect(ctrls.markerManager.getActiveMarkerId()).toBe(1)
    expect(tagRowContent!.enabled).toBe(true)

    await interactor.pinchInteractable("TagChip_Damage")
    expect(m1!.tag).toBe("Damage")
    expect(ctrls.markerManager.isTagRowVisible()).toBe(false)
    expect(tagRowContent!.enabled).toBe(false)

    // 4. Place Marker_3 -> Marker_1 retains its tag ("Damage") and note ("Chimney flashing bent")
    await interactor.pinchOpenSpace()
    const m3 = ctrls.markerManager.getMarkerById(3)
    expect(m3).not.toBeNull()
    expect(m3!.tag).toBeNull()
    expect(m1!.tag).toBe("Damage")
    expect(m1!.note).toBe("Chimney flashing bent")
    expect(tagRowContent!.enabled).toBe(true)
  }
}
