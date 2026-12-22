/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Top-level Lens Studio runtime coordinator that owns the reactive
 * MeasureSessionState and orchestrates the reticle, 3D tape visualizer,
 * control dock, estimate summary panel, and preview stand-in roof plane.
 */

import { MeasureSessionState } from "../Core/MeasureSessionState"
import type {
  MeasureSessionSnapshot,
  Point3D,
  RoofMaterialId,
  RoofPitchId,
  WasteFactorPercent,
} from "../Core/RoofEstimateModels"

export interface RoofScopeReticleBridge {
  getAimPointCm(): Point3D
  setMeasuringVisible(visible: boolean): void
}

export interface RoofScopeVisualizerBridge {
  syncFromSnapshot(snapshot: MeasureSessionSnapshot, liveAimPointCm: Point3D | null): void
}

export interface RoofScopeDockBridge {
  syncFromSnapshot(snapshot: MeasureSessionSnapshot): void
}

export interface RoofScopeSummaryBridge {
  syncFromSnapshot(snapshot: MeasureSessionSnapshot): void
}

@component
export class RoofScopeAppController extends BaseScriptComponent {
  private static activeInstance: RoofScopeAppController | null = null

  public static getInstance(): RoofScopeAppController | null {
    return RoofScopeAppController.activeInstance
  }

  private readonly session: MeasureSessionState = new MeasureSessionState()
  private reticleBridge: RoofScopeReticleBridge | null = null
  private visualizerBridge: RoofScopeVisualizerBridge | null = null
  private dockBridge: RoofScopeDockBridge | null = null
  private summaryBridge: RoofScopeSummaryBridge | null = null

  onAwake(): void {
    RoofScopeAppController.activeInstance = this

    this.session.subscribe((snapshot) => {
      this.pushSnapshotToViews(snapshot)
    })

    this.createEvent("UpdateEvent").bind(() => {
      const snap = this.session.getSnapshot()
      if (snap.phase !== "estimate_summary" && this.visualizerBridge && this.reticleBridge) {
        const aim = this.reticleBridge.getAimPointCm()
        this.visualizerBridge.syncFromSnapshot(snap, aim)
      }
    })

    this.createEvent("OnDestroyEvent").bind(() => {
      if (RoofScopeAppController.activeInstance === this) {
        RoofScopeAppController.activeInstance = null
      }
    })
  }

  public registerReticle(bridge: RoofScopeReticleBridge): void {
    this.reticleBridge = bridge
    this.pushSnapshotToViews(this.session.getSnapshot())
  }

  public registerVisualizer(bridge: RoofScopeVisualizerBridge): void {
    this.visualizerBridge = bridge
    this.pushSnapshotToViews(this.session.getSnapshot())
  }

  public registerDock(bridge: RoofScopeDockBridge): void {
    this.dockBridge = bridge
    this.pushSnapshotToViews(this.session.getSnapshot())
  }

  public registerSummary(bridge: RoofScopeSummaryBridge): void {
    this.summaryBridge = bridge
    this.pushSnapshotToViews(this.session.getSnapshot())
  }

  public getSnapshot(): MeasureSessionSnapshot {
    return this.session.getSnapshot()
  }

  /** Drops a roof corner at the current reticle aim point (or an explicit 3D cm point). */
  public dropCornerAtAim(explicitPointCm?: Point3D): boolean {
    const point =
      explicitPointCm ??
      (this.reticleBridge
        ? this.reticleBridge.getAimPointCm()
        : { x: 0, y: 120, z: -200 })
    return this.session.addVertex(point)
  }

  public undoCorner(): boolean {
    return this.session.undoLastVertex()
  }

  public cancelDraftFacet(): void {
    this.session.cancelCurrentFacet()
  }

  public closeCurrentFacet(useInferredPitch: boolean = true): boolean {
    return this.session.closeCurrentFacet(useInferredPitch) !== null
  }

  public cyclePitch(): RoofPitchId {
    return this.session.cyclePitch()
  }

  public setPitch(pitch: RoofPitchId): void {
    this.session.setPitch(pitch)
  }

  public cycleMaterial(): RoofMaterialId {
    return this.session.cycleMaterial()
  }

  public setMaterial(materialId: RoofMaterialId): void {
    this.session.setMaterial(materialId)
  }

  public cycleWastePercent(): WasteFactorPercent {
    return this.session.cycleWastePercent()
  }

  public setWastePercent(waste: WasteFactorPercent): void {
    this.session.setWastePercent(waste)
  }

  public startNextFacet(): void {
    this.session.startNextFacet()
  }

  public openEstimateSummary(): boolean {
    return this.session.openEstimateSummary()
  }

  public resumeMeasuring(): void {
    this.session.resumeMeasuring()
  }

  public triggerResetStep(): { cleared: boolean; armed: boolean } {
    return this.session.triggerResetStep()
  }

  public resetAll(): void {
    this.session.resetAll()
  }

  private pushSnapshotToViews(snapshot: MeasureSessionSnapshot): void {
    const measuringActive = snapshot.phase !== "estimate_summary"
    if (this.reticleBridge) {
      this.reticleBridge.setMeasuringVisible(measuringActive)
    }
    if (this.visualizerBridge) {
      const aim =
        measuringActive && this.reticleBridge
          ? this.reticleBridge.getAimPointCm()
          : null
      this.visualizerBridge.syncFromSnapshot(snapshot, aim)
    }
    if (this.dockBridge) {
      this.dockBridge.syncFromSnapshot(snapshot)
    }
    if (this.summaryBridge) {
      this.summaryBridge.syncFromSnapshot(snapshot)
    }
  }
}
