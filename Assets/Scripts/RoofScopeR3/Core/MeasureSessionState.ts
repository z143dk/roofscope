/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Pure reactive state machine for the end-to-end roof measure & estimate loop:
 *   Drop Corners -> Undo / Cancel -> Close Plane -> Adjust Pitch / Material / Waste
 *   -> Add Facet or Open Estimate Summary -> Resume or Two-Pinch Reset.
 */

import type {
  MeasurePhase,
  MeasureSessionSnapshot,
  Point3D,
  RoofFacet,
  RoofMaterialId,
  RoofPitchId,
  WasteFactorPercent,
} from "./RoofEstimateModels"
import {
  buildRoofFacet,
  calculateRoofEstimate,
  MATERIAL_CATALOG,
  MATERIAL_ORDER,
  PITCH_ORDER,
  round2,
  WASTE_ORDER,
} from "./RoofEstimateCalculator"
import {
  classifyPolygonEdges,
  validateCandidateVertex,
} from "./RoofGeometryMath"

export type SessionListener = (snapshot: MeasureSessionSnapshot) => void

export class MeasureSessionState {
  private phase: MeasurePhase = "measuring"
  private draftVerticesCm: Point3D[] = []
  private facets: RoofFacet[] = []
  private activePitch: RoofPitchId = "6/12"
  private materialId: RoofMaterialId = "asphalt_arch"
  private wastePercent: WasteFactorPercent = 10
  private resetArmed: boolean = false
  private statusMessage: string = "Aim at a roof corner and pinch Drop Point."
  private listeners: SessionListener[] = []

  public subscribe(listener: SessionListener): () => void {
    this.listeners.push(listener)
    listener(this.getSnapshot())
    return () => {
      const idx = this.listeners.indexOf(listener)
      if (idx >= 0) {
        this.listeners.splice(idx, 1)
      }
    }
  }

  public getSnapshot(): MeasureSessionSnapshot {
    const draftEdges = classifyPolygonEdges(this.draftVerticesCm, false)
    let draftPerimeterFt = 0
    for (let i = 0; i < draftEdges.length; i++) {
      draftPerimeterFt += draftEdges[i].lengthFt
    }

    const estimate =
      this.facets.length > 0
        ? calculateRoofEstimate(this.facets, this.materialId, this.wastePercent)
        : null

    return {
      phase: this.phase,
      draftVerticesCm: this.draftVerticesCm.map((p) => ({
        x: p.x,
        y: p.y,
        z: p.z,
      })),
      draftPerimeterFt: round2(draftPerimeterFt),
      facets: this.facets,
      activePitch: this.activePitch,
      materialId: this.materialId,
      wastePercent: this.wastePercent,
      resetArmed: this.resetArmed,
      statusMessage: this.statusMessage,
      estimate,
    }
  }

  public addVertex(pointCm: Point3D): boolean {
    this.resetArmed = false
    if (this.phase === "estimate_summary") {
      this.statusMessage = "Resume measuring before adding roof corners."
      this.notify()
      return false
    }
    if (this.phase === "facet_review") {
      this.phase = "measuring"
    }

    const check = validateCandidateVertex(this.draftVerticesCm, pointCm)
    if (!check.valid) {
      this.statusMessage = check.reason ?? "Corner point too close."
      this.notify()
      return false
    }

    this.draftVerticesCm.push({ x: pointCm.x, y: pointCm.y, z: pointCm.z })
    const count = this.draftVerticesCm.length
    if (count < 3) {
      this.statusMessage = `Corner ${count} placed. Place at least ${3 - count} more to close plane.`
    } else {
      this.statusMessage = `Corner ${count} placed. Add another corner or pinch Close Plane.`
    }
    this.notify()
    return true
  }

  public undoLastVertex(): boolean {
    this.resetArmed = false
    if (this.draftVerticesCm.length === 0) {
      this.statusMessage = "No draft corner to undo."
      this.notify()
      return false
    }
    this.draftVerticesCm.pop()
    this.statusMessage =
      this.draftVerticesCm.length === 0
        ? "Draft cleared. Aim at a roof corner and pinch Drop Point."
        : `Undid last corner (${this.draftVerticesCm.length} remaining).`
    this.notify()
    return true
  }

  public cancelCurrentFacet(): void {
    this.resetArmed = false
    this.draftVerticesCm = []
    this.phase = "measuring"
    this.statusMessage = "Draft plane canceled. Start placing new corners."
    this.notify()
  }

  public closeCurrentFacet(useInferredPitch: boolean = true): RoofFacet | null {
    this.resetArmed = false
    if (this.draftVerticesCm.length < 3) {
      this.statusMessage = "Place at least 3 corners before closing a roof plane."
      this.notify()
      return null
    }

    const nextId = this.facets.length + 1
    const facet = buildRoofFacet(
      nextId,
      this.draftVerticesCm,
      useInferredPitch ? undefined : this.activePitch
    )
    this.activePitch = facet.pitch
    this.facets = [...this.facets, facet]
    this.draftVerticesCm = []
    this.phase = "facet_review"
    this.statusMessage = `${facet.name} closed: ${facet.slopedAreaSqFt.toFixed(1)} sq ft (${facet.pitch}). Add another facet or open Estimate.`
    this.notify()
    return facet
  }

  public setPitch(pitch: RoofPitchId): void {
    this.resetArmed = false
    this.activePitch = pitch
    if (this.facets.length > 0) {
      const lastIndex = this.facets.length - 1
      const target = this.facets[lastIndex]
      const rebuilt = buildRoofFacet(target.id, target.verticesCm, pitch)
      const nextFacets = [...this.facets]
      nextFacets[lastIndex] = rebuilt
      this.facets = nextFacets
      this.statusMessage = `${rebuilt.name} pitch set to ${pitch} (${rebuilt.slopedAreaSqFt.toFixed(1)} sq ft).`
    } else {
      this.statusMessage = `Default pitch set to ${pitch}.`
    }
    this.notify()
  }

  public cyclePitch(): RoofPitchId {
    const idx = PITCH_ORDER.indexOf(this.activePitch)
    const next = PITCH_ORDER[(idx + 1) % PITCH_ORDER.length]
    this.setPitch(next)
    return next
  }

  public setMaterial(materialId: RoofMaterialId): void {
    this.resetArmed = false
    this.materialId = materialId
    this.statusMessage = `Material set to ${MATERIAL_CATALOG[materialId].shortLabel}.`
    this.notify()
  }

  public cycleMaterial(): RoofMaterialId {
    const idx = MATERIAL_ORDER.indexOf(this.materialId)
    const next = MATERIAL_ORDER[(idx + 1) % MATERIAL_ORDER.length]
    this.setMaterial(next)
    return next
  }

  public setWastePercent(waste: WasteFactorPercent): void {
    this.resetArmed = false
    this.wastePercent = waste
    this.statusMessage = `Waste allowance set to ${waste}%.`
    this.notify()
  }

  public cycleWastePercent(): WasteFactorPercent {
    const idx = WASTE_ORDER.indexOf(this.wastePercent)
    const next = WASTE_ORDER[(idx + 1) % WASTE_ORDER.length]
    this.setWastePercent(next)
    return next
  }

  public startNextFacet(): void {
    this.resetArmed = false
    this.draftVerticesCm = []
    this.phase = "measuring"
    this.statusMessage = `Measuring Facet ${this.facets.length + 1}. Drop corners on the next roof plane.`
    this.notify()
  }

  public openEstimateSummary(): boolean {
    this.resetArmed = false
    if (this.facets.length === 0) {
      this.statusMessage = "Close at least one roof plane before opening the estimate."
      this.notify()
      return false
    }
    this.phase = "estimate_summary"
    this.statusMessage = "Reviewing complete roof estimate."
    this.notify()
    return true
  }

  public resumeMeasuring(): void {
    this.resetArmed = false
    this.phase = "measuring"
    this.statusMessage = `Resumed measuring (${this.facets.length} facet${this.facets.length === 1 ? "" : "s"} saved).`
    this.notify()
  }

  /**
   * Two-pinch safe reset: first call arms reset ("Sure?"), second call clears all state.
   */
  public triggerResetStep(): { cleared: boolean; armed: boolean } {
    if (!this.resetArmed) {
      this.resetArmed = true
      this.statusMessage = "Pinch Reset again to confirm clearing all measurements."
      this.notify()
      return { cleared: false, armed: true }
    }
    this.resetAll()
    return { cleared: true, armed: false }
  }

  public resetAll(): void {
    this.phase = "measuring"
    this.draftVerticesCm = []
    this.facets = []
    this.activePitch = "6/12"
    this.materialId = "asphalt_arch"
    this.wastePercent = 10
    this.resetArmed = false
    this.statusMessage = "Estimate cleared. Aim at a roof corner and pinch Drop Point."
    this.notify()
  }

  private notify(): void {
    const snap = this.getSnapshot()
    for (let i = 0; i < this.listeners.length; i++) {
      this.listeners[i](snap)
    }
  }
}
