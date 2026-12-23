/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Renders world-anchored 3D roof corner pins, additive-bright tape lines
 * between corners (plus a live preview segment to the gaze reticle), edge
 * dimension labels, and world-anchored facet summary badges.
 */

import WorldCameraFinderProvider from "InteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import type {
  MeasureSessionSnapshot,
  Point3D,
  RoofFacet,
} from "../Core/RoofEstimateModels"
import {
  cmToFeet,
  distanceCm,
  formatFeetInches,
} from "../Core/RoofGeometryMath"
import {
  RoofScopeAppController,
  type RoofScopeVisualizerBridge,
} from "./RoofScopeAppController"

@component
export class RoofPolygonVisualizer
  extends BaseScriptComponent
  implements RoofScopeVisualizerBridge
{
  @input
  @allowUndefined
  @hint("Parent SceneObject that holds generated 3D corner pins, tape segments, and facet badges.")
  public visualRoot!: SceneObject

  @input
  @allowUndefined
  @hint("Optional primitive sphere/pin prefab or mesh used for corner markers (~3.5 cm diameter).")
  public cornerPinMesh!: RenderMesh

  @input
  @allowUndefined
  @hint("Optional primitive cylinder/box mesh scaled along segments for 3D tape lines.")
  public tapeSegmentMesh!: RenderMesh

  @input
  @allowUndefined
  @hint("Bright unlit material for active draft tape lines (additive-safe cyan/white).")
  public draftTapeMaterial!: Material

  @input
  @allowUndefined
  @hint("Bright unlit material for closed facet outlines (additive-safe emerald/lime).")
  public closedFacetMaterial!: Material

  @input
  @hint("Visual thickness of 3D tape lines in centimeters.")
  public tapeThicknessCm: number = 1.2

  @input
  @hint("Visual diameter of corner pin markers in centimeters.")
  public cornerPinSizeCm: number = 3.6

  private worldCamera!: WorldCameraFinderProvider
  private spawnedObjects: SceneObject[] = []
  private liveLineObject: SceneObject | null = null
  private lastTopologyKey: string = ""

  onAwake(): void {
    this.worldCamera = WorldCameraFinderProvider.getInstance()

    this.createEvent("OnStartEvent").bind(() => {
      const app = RoofScopeAppController.getInstance()
      if (app) {
        app.registerVisualizer(this)
      }
    })
  }

  public syncFromSnapshot(
    snapshot: MeasureSessionSnapshot,
    liveAimPointCm: Point3D | null
  ): void {
    const key = this.computeTopologyKey(snapshot)
    if (key !== this.lastTopologyKey) {
      this.rebuildStaticGeometry(snapshot)
      this.lastTopologyKey = key
    }
    this.updateLivePreviewSegment(snapshot, liveAimPointCm)
  }

  private computeTopologyKey(snapshot: MeasureSessionSnapshot): string {
    const draftKey = snapshot.draftVerticesCm
      .map((p) => `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`)
      .join(";")
    const facetKey = snapshot.facets
      .map((f) => `${f.id}:${f.pitch}:${f.slopedAreaSqFt}:${f.verticesCm.length}`)
      .join("|")
    return `${snapshot.phase}|${draftKey}|${facetKey}`
  }

  private clearSpawned(): void {
    for (let i = 0; i < this.spawnedObjects.length; i++) {
      if (!isNull(this.spawnedObjects[i])) {
        this.spawnedObjects[i].destroy()
      }
    }
    this.spawnedObjects = []
    this.liveLineObject = null
  }

  private getRootParent(): SceneObject {
    return isNull(this.visualRoot) ? this.getSceneObject() : this.visualRoot
  }

  private rebuildStaticGeometry(snapshot: MeasureSessionSnapshot): void {
    this.clearSpawned()
    const parent = this.getRootParent()

    // 1. Render all closed roof facets and their world-anchored badges.
    for (let fIdx = 0; fIdx < snapshot.facets.length; fIdx++) {
      const facet = snapshot.facets[fIdx]
      this.renderFacet(parent, facet)
    }

    // 2. Render active draft vertices and placed tape segments.
    const draft = snapshot.draftVerticesCm
    for (let i = 0; i < draft.length; i++) {
      this.spawnCornerPin(parent, draft[i], `DraftPin_${i + 1}`, false)
      if (i > 0) {
        this.spawnTapeSegment(
          parent,
          draft[i - 1],
          draft[i],
          `DraftTape_${i}`,
          false
        )
        const lenFt = cmToFeet(distanceCm(draft[i - 1], draft[i]))
        this.spawnMidpointLabel(
          parent,
          draft[i - 1],
          draft[i],
          formatFeetInches(lenFt),
          `DraftLen_${i}`
        )
      }
    }

    // 3. Create reusable live rubber-band segment if currently placing corners.
    if (draft.length > 0 && snapshot.phase !== "estimate_summary") {
      this.liveLineObject = this.createTapeObject(parent, "LivePreviewTape", false)
      this.spawnedObjects.push(this.liveLineObject)
    }
  }

  private renderFacet(parent: SceneObject, facet: RoofFacet): void {
    const verts = facet.verticesCm
    for (let i = 0; i < verts.length; i++) {
      this.spawnCornerPin(parent, verts[i], `Facet${facet.id}_Pin_${i + 1}`, true)
      const next = verts[(i + 1) % verts.length]
      this.spawnTapeSegment(
        parent,
        verts[i],
        next,
        `Facet${facet.id}_Edge_${i + 1}`,
        true
      )
      const edge = facet.edges[i]
      if (edge) {
        this.spawnMidpointLabel(
          parent,
          verts[i],
          next,
          formatFeetInches(edge.lengthFt),
          `Facet${facet.id}_EdgeLabel_${i + 1}`
        )
      }
    }

    // World-anchored facet badge floating slightly above centroid.
    const badgeObj = global.scene.createSceneObject(`Facet${facet.id}_Badge`)
    badgeObj.setParent(parent)
    const tf = badgeObj.getTransform()
    const pos = new vec3(
      facet.centroidCm.x,
      facet.centroidCm.y + 12.0,
      facet.centroidCm.z
    )
    tf.setWorldPosition(pos)
    this.orientTowardCamera(tf, pos)

    const txt = badgeObj.createComponent("Component.Text")
    txt.text = `${facet.name}\n${facet.slopedAreaSqFt.toFixed(1)} sq ft (${(facet.slopedAreaSqFt / 100).toFixed(2)} sq)\nPitch ${facet.pitch}`
    txt.size = 96
    txt.horizontalAlignment = HorizontalAlignment.Center
    txt.verticalAlignment = VerticalAlignment.Center
    txt.textFill.color = new vec4(0.65, 1.0, 0.85, 1.0)
    this.spawnedObjects.push(badgeObj)
  }

  private spawnCornerPin(
    parent: SceneObject,
    point: Point3D,
    name: string,
    isClosed: boolean
  ): void {
    const obj = global.scene.createSceneObject(name)
    obj.setParent(parent)
    const tf = obj.getTransform()
    tf.setWorldPosition(new vec3(point.x, point.y, point.z))
    tf.setLocalScale(
      new vec3(this.cornerPinSizeCm, this.cornerPinSizeCm, this.cornerPinSizeCm)
    )

    if (!isNull(this.cornerPinMesh)) {
      const rmv = obj.createComponent("Component.RenderMeshVisual")
      rmv.mesh = this.cornerPinMesh
      const mat = isClosed ? this.closedFacetMaterial : this.draftTapeMaterial
      if (!isNull(mat)) {
        rmv.mainMaterial = mat
      }
    }
    this.spawnedObjects.push(obj)
  }

  private spawnTapeSegment(
    parent: SceneObject,
    a: Point3D,
    b: Point3D,
    name: string,
    isClosed: boolean
  ): void {
    const obj = this.createTapeObject(parent, name, isClosed)
    this.positionSegmentBetween(obj, a, b)
    this.spawnedObjects.push(obj)
  }

  private createTapeObject(
    parent: SceneObject,
    name: string,
    isClosed: boolean
  ): SceneObject {
    const obj = global.scene.createSceneObject(name)
    obj.setParent(parent)
    if (!isNull(this.tapeSegmentMesh)) {
      const rmv = obj.createComponent("Component.RenderMeshVisual")
      rmv.mesh = this.tapeSegmentMesh
      const mat = isClosed ? this.closedFacetMaterial : this.draftTapeMaterial
      if (!isNull(mat)) {
        rmv.mainMaterial = mat
      }
    }
    return obj
  }

  private positionSegmentBetween(obj: SceneObject, a: Point3D, b: Point3D): void {
    const start = new vec3(a.x, a.y, a.z)
    const end = new vec3(b.x, b.y, b.z)
    const delta = end.sub(start)
    const length = delta.length
    if (length < 0.01) {
      obj.enabled = false
      return
    }
    obj.enabled = true
    const midpoint = start.add(delta.uniformScale(0.5))
    const tf = obj.getTransform()
    tf.setWorldPosition(midpoint)
    tf.setWorldRotation(quat.lookAt(delta.normalize(), vec3.up()))
    // Assumes tapeSegmentMesh is unit-length along +Z (or standard box scaled along Z).
    tf.setLocalScale(new vec3(this.tapeThicknessCm, this.tapeThicknessCm, length))
  }

  private spawnMidpointLabel(
    parent: SceneObject,
    a: Point3D,
    b: Point3D,
    label: string,
    name: string
  ): void {
    const obj = global.scene.createSceneObject(name)
    obj.setParent(parent)
    const pos = new vec3(
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5 + 6.5,
      (a.z + b.z) * 0.5
    )
    const tf = obj.getTransform()
    tf.setWorldPosition(pos)
    this.orientTowardCamera(tf, pos)

    const txt = obj.createComponent("Component.Text")
    txt.text = label
    txt.size = 68
    txt.horizontalAlignment = HorizontalAlignment.Center
    txt.verticalAlignment = VerticalAlignment.Center
    txt.textFill.color = new vec4(0.92, 0.98, 1.0, 1.0)
    this.spawnedObjects.push(obj)
  }

  private updateLivePreviewSegment(
    snapshot: MeasureSessionSnapshot,
    liveAimPointCm: Point3D | null
  ): void {
    if (isNull(this.liveLineObject) || !liveAimPointCm) {
      return
    }
    const draft = snapshot.draftVerticesCm
    if (draft.length === 0 || snapshot.phase === "estimate_summary") {
      this.liveLineObject.enabled = false
      return
    }
    this.positionSegmentBetween(
      this.liveLineObject,
      draft[draft.length - 1],
      liveAimPointCm
    )
  }

  private orientTowardCamera(tf: Transform, worldPos: vec3): void {
    const camPos = this.worldCamera.getWorldPosition()
    const toCam = camPos.sub(worldPos)
    if (toCam.length > 0.01) {
      tf.setWorldRotation(quat.lookAt(toCam.normalize(), vec3.up()))
    }
  }
}
