// RoofScopeC2VoiceNoteScenario.ts — B9 Criterion 2:
// Spoken note (receiveTranscript + canned fallback pinch-cycling) stored on active marker,
// label updates to "N — first ~4 words…", and re-pinching an earlier marker reactivates it
// and re-opens its note window.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getRoofScopeControllers, getTextByName, RoofScopeLeafInteractor} from "./RoofScopeLeafInteractor"

@component
export class RoofScopeC2VoiceNoteScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new RoofScopeLeafInteractor()
    await interactor.waitReady()

    const ctrls = getRoofScopeControllers()
    await interactor.ensureCleanState(ctrls)

    // 1. Place Marker_1
    await interactor.pinchOpenSpace()
    expect(ctrls.markerManager.getActiveMarkerId()).toBe(1)

    const noteWindowContent = findSceneObjectByName("ActiveNoteWindowContent")
    expect(noteWindowContent).not.toBeNull()
    expect(noteWindowContent!.enabled).toBe(true)

    // 2. Deliver final transcript via VoiceNoteController.receiveTranscript
    const spokenNote = "Flashing lifted at the chimney base about two feet"
    ctrls.voiceNoteController.receiveTranscript(spokenNote, true)
    await sleep(150)

    const m1 = ctrls.markerManager.getMarkerById(1)
    expect(m1).not.toBeNull()
    expect(m1!.note).toBe(spokenNote)
    expect(m1!.labelText.text).toBe("1 — Flashing lifted at the…")
    expect(getTextByName("NoteWindowBody")).toBe(spokenNote)

    // 3. Place Marker_2 and verify canned fallback cycling on re-pinching active Marker_2
    await interactor.pinchOpenSpace()
    expect(ctrls.markerManager.getActiveMarkerId()).toBe(2)

    const m2 = ctrls.markerManager.getMarkerById(2)
    expect(m2).not.toBeNull()

    if (ctrls.voiceNoteController.isUsingFallbackMode()) {
      await interactor.pinchInteractable("Marker_2")
      expect(m2!.note).toBe("Damage noted")
      expect(m2!.labelText.text).toBe("2 — Damage noted")
      expect(getTextByName("NoteWindowBody")).toBe("Damage noted")
    }

    // 4. Re-pinch earlier Marker_1 -> reactivates it and re-opens its note window with Marker 1's note
    await interactor.pinchInteractable("Marker_1")
    expect(ctrls.markerManager.getActiveMarkerId()).toBe(1)
    expect(m1!.ringHighlight.enabled).toBe(true)
    expect(m2!.ringHighlight.enabled).toBe(false)
    expect(noteWindowContent!.enabled).toBe(true)
    expect(getTextByName("NoteWindowBody")).toBe(spokenNote)
  }
}
