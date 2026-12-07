// RoofScopeC5CaptureLongPinchScenario.ts — B9 Criterion 5:
// Short pinch on CaptureControl does NOT increment capture count;
// long pinch (~0.6s hold) increments captures by exactly 1 with CaptureFlash feedback.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getRoofScopeControllers, getTextByName, RoofScopeLeafInteractor} from "./RoofScopeLeafInteractor"

@component
export class RoofScopeC5CaptureLongPinchScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new RoofScopeLeafInteractor()
    await interactor.waitReady()

    const ctrls = getRoofScopeControllers()
    await interactor.ensureCleanState(ctrls)

    const beforeCaptures = ctrls.markerManager.getCaptureCount()
    const beforeFlashes = ctrls.checklistController.getFlashCount()

    // 1. Short pinch (~120 ms < 600 ms) -> must NOT increment capture count or flash
    await interactor.holdPinchInteractable("CaptureControl", 120)
    await sleep(300)

    expect(ctrls.markerManager.getCaptureCount()).toBe(beforeCaptures)
    expect(ctrls.checklistController.getFlashCount()).toBe(beforeFlashes)
    expect(getTextByName("CaptureCounterText")).toBe(`Captures: ${beforeCaptures}`)

    // 2. Long pinch (> 600 ms hold) -> increments capture count by exactly 1 & triggers CaptureFlash
    await interactor.holdPinchInteractable("CaptureControl", 1500)

    expect(ctrls.markerManager.getCaptureCount()).toBe(beforeCaptures + 1)
    expect(ctrls.checklistController.getFlashCount()).toBe(beforeFlashes + 1)
    expect(getTextByName("CaptureCounterText")).toBe(`Captures: ${beforeCaptures + 1}`)

    // 3. Flash auto-dismisses after ~150 ms
    await sleep(300)
    expect(ctrls.checklistController.isFlashActive()).toBe(false)
  }
}
