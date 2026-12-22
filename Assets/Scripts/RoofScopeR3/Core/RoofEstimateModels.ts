/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Domain models for 3D roof plane measurement, pitch scaling, material takeoffs,
 * and cost estimation. All world coordinates use Lens Studio centimeters (cm).
 */

export interface Point3D {
  readonly x: number
  readonly y: number
  readonly z: number
}

export type RoofPitchId = "4/12" | "6/12" | "8/12" | "10/12" | "12/12"

export interface RoofPitchSpec {
  readonly id: RoofPitchId
  readonly risePerTwelve: number
  readonly slopeMultiplier: number
  readonly angleDegrees: number
  readonly label: string
}

export type RoofMaterialId =
  | "asphalt_3tab"
  | "asphalt_arch"
  | "standing_seam"

export interface RoofMaterialSpec {
  readonly id: RoofMaterialId
  readonly label: string
  readonly shortLabel: string
  /** Number of retail bundles or panel packs per roofing square (100 sq ft). */
  readonly unitsPerSquare: number
  readonly unitName: string
  /** Sample U.S. residential material cost per roofing square (USD) for preview. */
  readonly materialCostPerSquareUsd: number
  /** Sample U.S. residential installation labor cost per roofing square (USD) for preview. */
  readonly laborCostPerSquareUsd: number
  /** True for preview/demo estimates using static reference rates. */
  readonly isSamplePreviewPricing: boolean
}

export type WasteFactorPercent = 10 | 15 | 20

export type EdgeRole = "eave" | "ridge" | "rake" | "edge"

export interface MeasuredEdge {
  readonly fromIndex: number
  readonly toIndex: number
  readonly lengthCm: number
  readonly lengthFt: number
  readonly role: EdgeRole
}

export interface RoofFacet {
  readonly id: number
  readonly name: string
  readonly verticesCm: readonly Point3D[]
  readonly edges: readonly MeasuredEdge[]
  readonly centroidCm: Point3D
  /** True 3D surface area directly from placed 3D polygon vertices (sq ft). */
  readonly measuredAreaSqFt: number
  /** Horizontal footprint projection area (sq ft), useful when tracing plan view. */
  readonly planAreaSqFt: number
  /** Selected pitch applied to plan area when planar stand-in is flat, or reference pitch. */
  readonly pitch: RoofPitchId
  readonly pitchMultiplier: number
  /** Pitch inferred from the 3D polygon normal tilt in world space. */
  readonly inferredPitch: RoofPitchId
  /** True if the polygon vertices were traced on a sloped 3D plane (tilt >= 10 deg). */
  readonly measuredOnSlopedPlane: boolean
  /** Final sloped surface area used for takeoff calculations (sq ft). */
  readonly slopedAreaSqFt: number
  readonly perimeterFt: number
  readonly eaveFt: number
  readonly ridgeFt: number
}

export interface EstimateLineItem {
  readonly id: string
  readonly label: string
  readonly quantity: number
  readonly unit: string
  readonly unitCostUsd: number
  readonly subtotalUsd: number
}

export interface RoofEstimateSummary {
  readonly facets: readonly RoofFacet[]
  readonly totalMeasuredAreaSqFt: number
  readonly totalSlopedAreaSqFt: number
  /** Roofing squares before waste (1 square = 100 sq ft). */
  readonly rawSquares: number
  readonly wastePercent: WasteFactorPercent
  /** Roofing squares including waste allowance. */
  readonly orderSquares: number
  readonly totalPerimeterFt: number
  readonly totalEaveFt: number
  readonly totalRidgeFt: number
  readonly materialId: RoofMaterialId
  readonly materialLabel: string
  readonly lineItems: readonly EstimateLineItem[]
  readonly materialsCostUsd: number
  readonly laborCostUsd: number
  readonly subtotalUsd: number
  readonly totalLowUsd: number
  readonly totalHighUsd: number
  readonly pricingDisclaimer: string
}

export type MeasurePhase = "measuring" | "facet_review" | "estimate_summary"

export interface MeasureSessionSnapshot {
  readonly phase: MeasurePhase
  readonly draftVerticesCm: readonly Point3D[]
  readonly draftPerimeterFt: number
  readonly facets: readonly RoofFacet[]
  readonly activePitch: RoofPitchId
  readonly materialId: RoofMaterialId
  readonly wastePercent: WasteFactorPercent
  readonly resetArmed: boolean
  readonly statusMessage: string
  readonly estimate: RoofEstimateSummary | null
}
