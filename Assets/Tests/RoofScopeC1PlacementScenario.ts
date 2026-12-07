// RoofScopeC1PlacementScenario.ts — B9 Criterion 1:
// Pinch places a marker; numbering increments (1, 2, ...); marker position is world-anchored
// (moving the camera does not move the marker); 2.5 m fallback when no surface is hit.

import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {expect} from "Leaf.lspkg/Utils/common/Expect"
import {findSceneObjectByName, sleep} from "Leaf.lspkg/Utils/common/Utils"
import {getRoofScopeControllers, RoofScopeLeafInteractor} from "./RoofScopeLeafInteractor"

@component
export class RoofScopeC1PlacementScenario extends Scenario {
  async run(): Promise<void> {
    const interactor = new RoofScopeLeafInteractor()
    await interactor.waitReady()

    const ctrls = getRoofScopeControllers()
    await interactor.ensureCleanState(ctrls)

    const camTr = ctrls.cameraObject.getTransform()
    const origCamPos = camTr.getWorldPosition()
    const origCamRot = camTr.getWorldRotation()

    try {
      // 1. Pinch in open space -> places Marker_1
      await interactor.pinchOpenSpace()

      expect(ctrls.markerManager.getMarkerCount()).toBe(1)
      expect(ctrls.markerManager.getActiveMarkerId()).toBe(1)

      const m1 = ctrls.markerManager.getMarkerById(1)
      expect(m1).not.toBeNull()
      if (!m1) throw new Error("Marker 1 record missing")

      const m1Obj = findSceneObjectByName("Marker_1")
      expect(m1Obj).not.toBeNull()
      expect(m1.ringHighlight.enabled).toBe(true)

      const m1PosBeforeMove = m1.sceneObject.getTransform().getWorldPosition()

      // Verify 2.5 m (250 cm) fallback when no world surface is hit
      if (!m1.didHitSurface) {
        const distCm = m1PosBeforeMove.distance(origCamPos)
        expect(Math.abs(distCm - 250.0) < 15.0).toBe(true)
      }

      // 2. Move camera significantly -> verify Marker_1 stays world-anchored
      camTr.setWorldPosition(origCamPos.add(new vec3(80, 15, 40)))
      camTr.setWorldRotation(origCamRot.multiply(quat.fromEulerAngles(0, 0.25, 0)))
      await sleep(300)

      const m1PosAfterMove = m1.sceneObject.getTransform().getWorldPosition()
      expect(m1PosAfterMove.distance(m1PosBeforeMove) < 0.5).toBe(true)

      // 3. Pinch again from new camera pose -> places Marker_2, numbering increments
      await interactor.pinchOpenSpace()

      expect(ctrls.markerManager.getMarkerCount()).toBe(2)
      expect(ctrls.markerManager.getActiveMarkerId()).toBe(2)

      const m2 = ctrls.markerManager.getMarkerById(2)
      expect(m2).not.toBeNull()
      if (!m2) throw new Error("Marker 2 record missing")

      const m2Obj = findSceneObjectByName("Marker_2")
      expect(m2Obj).not.toBeNull()

      // Active ring moved from Marker_1 to Marker_2
      expect(m1.ringHighlight.enabled).toBe(false)
      expect(m2.ringHighlight.enabled).toBe(true)
    } finally {
      camTr.setWorldPosition(origCamPos)
      camTr.setWorldRotation(origCamRot)
    }
  }
}
