// RoofScopeC4PlanesCountersScenario.ts — B9 Criterion 4:
// Plane checkboxes (F, B, L, R) toggle independently; MarkerCounterText and CaptureCounterText
// equal the true counts at all times.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {getRoofScopeControllers, getTextByName, RoofScopeLeafInteractor} from "./RoofScopeLeafInteractor"

@component
export class RoofScopeC4PlanesCountersScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new RoofScopeLeafInteractor()
    await interactor.waitReady()

    const ctrls = getRoofScopeControllers()
    await interactor.ensureCleanState(ctrls)

    // Initial state: all planes unchecked, counters at 0
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Back")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Left")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Right")).toBe(false)
    expect(getTextByName("MarkerCounterText")).toBe("Markers: 0")
    expect(getTextByName("CaptureCounterText")).toBe("Captures: 0")

    // Toggle Front ON -> only Front is true
    await interactor.pinchInteractable("PlaneCheckbox_F")
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(true)
    expect(ctrls.markerManager.isPlaneChecked("Back")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Left")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Right")).toBe(false)

    // Toggle Left ON -> Front & Left true
    await interactor.pinchInteractable("PlaneCheckbox_L")
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(true)
    expect(ctrls.markerManager.isPlaneChecked("Back")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Left")).toBe(true)
    expect(ctrls.markerManager.isPlaneChecked("Right")).toBe(false)

    // Toggle Front OFF -> only Left true
    await interactor.pinchInteractable("PlaneCheckbox_F")
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Back")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Left")).toBe(true)
    expect(ctrls.markerManager.isPlaneChecked("Right")).toBe(false)

    // Toggle Back & Right ON -> Back, Left, Right true; Front false
    await interactor.pinchInteractable("PlaneCheckbox_B")
    await interactor.pinchInteractable("PlaneCheckbox_R")
    expect(ctrls.markerManager.isPlaneChecked("Front")).toBe(false)
    expect(ctrls.markerManager.isPlaneChecked("Back")).toBe(true)
    expect(ctrls.markerManager.isPlaneChecked("Left")).toBe(true)
    expect(ctrls.markerManager.isPlaneChecked("Right")).toBe(true)

    // Place 2 markers -> MarkerCounterText equals true count (2)
    await interactor.pinchOpenSpace()
    expect(ctrls.markerManager.getMarkerCount()).toBe(1)
    expect(getTextByName("MarkerCounterText")).toBe("Markers: 1")

    await interactor.pinchOpenSpace()
    expect(ctrls.markerManager.getMarkerCount()).toBe(2)
    expect(getTextByName("MarkerCounterText")).toBe("Markers: 2")

    // Long pinch CaptureControl -> CaptureCounterText equals true count (1)
    await interactor.holdPinchInteractable("CaptureControl", 1500)
    expect(ctrls.markerManager.getCaptureCount()).toBe(1)
    expect(getTextByName("CaptureCounterText")).toBe("Captures: 1")
  }
}
