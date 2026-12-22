/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Pitch catalog, material catalog, facet builder, and end-to-end roofing
 * takeoff & cost estimate calculator.
 */

import type {
  EstimateLineItem,
  Point3D,
  RoofEstimateSummary,
  RoofFacet,
  RoofMaterialId,
  RoofMaterialSpec,
  RoofPitchId,
  RoofPitchSpec,
  WasteFactorPercent,
} from "./RoofEstimateModels"
import {
  classifyPolygonEdges,
  computePlanAreaSqCm,
  computePlaneTiltDegrees,
  computePolygonAreaSqCm,
  computePolygonCentroid,
  computePolygonNormal,
  inferPitchFromTiltDegrees,
  sqCmToSqFeet,
} from "./RoofGeometryMath"

export const PITCH_ORDER: readonly RoofPitchId[] = [
  "4/12",
  "6/12",
  "8/12",
  "10/12",
  "12/12",
]

export const PITCH_CATALOG: Record<RoofPitchId, RoofPitchSpec> = {
  "4/12": {
    id: "4/12",
    risePerTwelve: 4,
    slopeMultiplier: Math.sqrt(1 + (4 / 12) * (4 / 12)),
    angleDegrees: (Math.atan(4 / 12) * 180) / Math.PI,
    label: "4/12 Low",
  },
  "6/12": {
    id: "6/12",
    risePerTwelve: 6,
    slopeMultiplier: Math.sqrt(1 + (6 / 12) * (6 / 12)),
    angleDegrees: (Math.atan(6 / 12) * 180) / Math.PI,
    label: "6/12 Standard",
  },
  "8/12": {
    id: "8/12",
    risePerTwelve: 8,
    slopeMultiplier: Math.sqrt(1 + (8 / 12) * (8 / 12)),
    angleDegrees: (Math.atan(8 / 12) * 180) / Math.PI,
    label: "8/12 Steep",
  },
  "10/12": {
    id: "10/12",
    risePerTwelve: 10,
    slopeMultiplier: Math.sqrt(1 + (10 / 12) * (10 / 12)),
    angleDegrees: (Math.atan(10 / 12) * 180) / Math.PI,
    label: "10/12 High",
  },
  "12/12": {
    id: "12/12",
    risePerTwelve: 12,
    slopeMultiplier: Math.sqrt(2),
    angleDegrees: 45.0,
    label: "12/12 Full",
  },
}

export const MATERIAL_ORDER: readonly RoofMaterialId[] = [
  "asphalt_arch",
  "asphalt_3tab",
  "standing_seam",
]

export const MATERIAL_CATALOG: Record<RoofMaterialId, RoofMaterialSpec> = {
  asphalt_3tab: {
    id: "asphalt_3tab",
    label: "3-Tab Asphalt Shingle",
    shortLabel: "3-Tab Asphalt",
    unitsPerSquare: 3,
    unitName: "bundles",
    materialCostPerSquareUsd: 115,
    laborCostPerSquareUsd: 210,
    isSamplePreviewPricing: true,
  },
  asphalt_arch: {
    id: "asphalt_arch",
    label: "Architectural Asphalt Shingle",
    shortLabel: "Arch. Shingle",
    unitsPerSquare: 3,
    unitName: "bundles",
    materialCostPerSquareUsd: 155,
    laborCostPerSquareUsd: 245,
    isSamplePreviewPricing: true,
  },
  standing_seam: {
    id: "standing_seam",
    label: "Standing Seam Metal",
    shortLabel: "Metal Seam",
    unitsPerSquare: 1,
    unitName: "panel squares",
    materialCostPerSquareUsd: 420,
    laborCostPerSquareUsd: 460,
    isSamplePreviewPricing: true,
  },
}

export const WASTE_ORDER: readonly WasteFactorPercent[] = [10, 15, 20]

// Sample accessory unit coverage and preview pricing constants.
const UNDERLAYMENT_SQ_FT_PER_ROLL = 400
const UNDERLAYMENT_COST_PER_ROLL_USD = 65
const DRIP_EDGE_FT_PER_STICK = 10
const DRIP_EDGE_COST_PER_STICK_USD = 14
const RIDGE_CAP_FT_PER_BUNDLE = 30
const RIDGE_CAP_COST_PER_BUNDLE_USD = 58

export const PREVIEW_PRICING_DISCLAIMER =
  "Sample U.S. residential reference rates for SPECS preview; verify local supplier & labor quotes."

export function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function roundCurrency(value: number): number {
  return Math.round(value)
}

/**
 * Builds a complete measured RoofFacet from 3+ 3D world points (in cm).
 *
 * Area rule:
 * - If traced directly on a sloped 3D roof plane (e.g., the preview stand-in
 *   roof deck tilted >= 10 deg), the true 3D polygon area ALREADY reflects the
 *   physical slope; changing pitch applies a relative pitch ratio compared to
 *   the inferred slope so estimators can test alternate pitches cleanly.
 * - If traced on a flat horizontal floor or vertical preview wall, the selected
 *   pitch multiplier scales the measured area cleanly so the user sees immediate
 *   pitch impact in any preview room.
 */
export function buildRoofFacet(
  id: number,
  verticesCm: readonly Point3D[],
  pitchOverride?: RoofPitchId
): RoofFacet {
  if (verticesCm.length < 3) {
    throw new Error("A roof facet requires at least 3 vertices.")
  }

  const normal = computePolygonNormal(verticesCm)
  const tiltDegrees = computePlaneTiltDegrees(normal)
  const { inferredPitch, measuredOnSlopedPlane } =
    inferPitchFromTiltDegrees(tiltDegrees)

  const selectedPitch: RoofPitchId = pitchOverride ?? inferredPitch
  const selectedSpec = PITCH_CATALOG[selectedPitch]
  const inferredSpec = PITCH_CATALOG[inferredPitch]

  const measuredAreaSqFt = sqCmToSqFeet(computePolygonAreaSqCm(verticesCm))
  const planAreaSqFt = sqCmToSqFeet(computePlanAreaSqCm(verticesCm))

  let slopedAreaSqFt: number
  if (measuredOnSlopedPlane) {
    // True 3D measured area is already on the inferred slope; adjust by ratio if user overrides pitch.
    const ratio = selectedSpec.slopeMultiplier / inferredSpec.slopeMultiplier
    slopedAreaSqFt = measuredAreaSqFt * ratio
  } else {
    // Traced on flat floor or vertical preview surface: apply pitch slope multiplier directly.
    slopedAreaSqFt = measuredAreaSqFt * selectedSpec.slopeMultiplier
  }

  const edges = classifyPolygonEdges(verticesCm, true)
  let perimeterFt = 0
  let eaveFt = 0
  let ridgeFt = 0
  for (let i = 0; i < edges.length; i++) {
    perimeterFt += edges[i].lengthFt
    if (edges[i].role === "eave") {
      eaveFt += edges[i].lengthFt
    } else if (edges[i].role === "ridge") {
      ridgeFt += edges[i].lengthFt
    }
  }

  // Fallback when traced on a completely flat plane where Y has no eave/ridge separation:
  // treat roughly one quarter of perimeter as eave and one quarter as ridge for takeoff preview.
  if (eaveFt === 0 && ridgeFt === 0 && perimeterFt > 0) {
    eaveFt = perimeterFt * 0.25
    ridgeFt = perimeterFt * 0.25
  }

  return {
    id,
    name: `Facet ${id}`,
    verticesCm: verticesCm.map((v) => ({ x: v.x, y: v.y, z: v.z })),
    edges,
    centroidCm: computePolygonCentroid(verticesCm),
    measuredAreaSqFt: round2(measuredAreaSqFt),
    planAreaSqFt: round2(planAreaSqFt),
    pitch: selectedPitch,
    pitchMultiplier: round2(selectedSpec.slopeMultiplier),
    inferredPitch,
    measuredOnSlopedPlane,
    slopedAreaSqFt: round2(slopedAreaSqFt),
    perimeterFt: round2(perimeterFt),
    eaveFt: round2(eaveFt),
    ridgeFt: round2(ridgeFt),
  }
}

export function calculateRoofEstimate(
  facets: readonly RoofFacet[],
  materialId: RoofMaterialId,
  wastePercent: WasteFactorPercent
): RoofEstimateSummary {
  const mat = MATERIAL_CATALOG[materialId]

  let totalMeasuredAreaSqFt = 0
  let totalSlopedAreaSqFt = 0
  let totalPerimeterFt = 0
  let totalEaveFt = 0
  let totalRidgeFt = 0

  for (let i = 0; i < facets.length; i++) {
    totalMeasuredAreaSqFt += facets[i].measuredAreaSqFt
    totalSlopedAreaSqFt += facets[i].slopedAreaSqFt
    totalPerimeterFt += facets[i].perimeterFt
    totalEaveFt += facets[i].eaveFt
    totalRidgeFt += facets[i].ridgeFt
  }

  const rawSquares = totalSlopedAreaSqFt / 100
  const wasteFactor = 1 + wastePercent / 100
  const orderAreaSqFt = totalSlopedAreaSqFt * wasteFactor
  const orderSquares = orderAreaSqFt / 100

  const primaryUnits =
    orderSquares > 0 ? Math.ceil(orderSquares * mat.unitsPerSquare) : 0
  const primaryUnitCost = round2(
    mat.materialCostPerSquareUsd / mat.unitsPerSquare
  )
  const primarySubtotal = roundCurrency(primaryUnits * primaryUnitCost)

  const underlaymentRolls =
    orderAreaSqFt > 0
      ? Math.ceil(orderAreaSqFt / UNDERLAYMENT_SQ_FT_PER_ROLL)
      : 0
  const underlaymentSubtotal = roundCurrency(
    underlaymentRolls * UNDERLAYMENT_COST_PER_ROLL_USD
  )

  const dripEdgeSticks =
    totalPerimeterFt > 0
      ? Math.ceil(totalPerimeterFt / DRIP_EDGE_FT_PER_STICK)
      : 0
  const dripEdgeSubtotal = roundCurrency(
    dripEdgeSticks * DRIP_EDGE_COST_PER_STICK_USD
  )

  const ridgeCapBundles =
    totalRidgeFt > 0 ? Math.ceil(totalRidgeFt / RIDGE_CAP_FT_PER_BUNDLE) : 0
  const ridgeCapSubtotal = roundCurrency(
    ridgeCapBundles * RIDGE_CAP_COST_PER_BUNDLE_USD
  )

  const lineItems: EstimateLineItem[] = [
    {
      id: "primary_roofing",
      label: mat.shortLabel,
      quantity: primaryUnits,
      unit: mat.unitName,
      unitCostUsd: primaryUnitCost,
      subtotalUsd: primarySubtotal,
    },
    {
      id: "underlayment",
      label: "Synthetic Underlayment",
      quantity: underlaymentRolls,
      unit: "rolls",
      unitCostUsd: UNDERLAYMENT_COST_PER_ROLL_USD,
      subtotalUsd: underlaymentSubtotal,
    },
    {
      id: "drip_edge",
      label: "Drip Edge & Starter",
      quantity: dripEdgeSticks,
      unit: "10ft sticks",
      unitCostUsd: DRIP_EDGE_COST_PER_STICK_USD,
      subtotalUsd: dripEdgeSubtotal,
    },
    {
      id: "ridge_cap",
      label: "Ridge Cap",
      quantity: ridgeCapBundles,
      unit: "bundles",
      unitCostUsd: RIDGE_CAP_COST_PER_BUNDLE_USD,
      subtotalUsd: ridgeCapSubtotal,
    },
  ]

  const materialsCostUsd =
    primarySubtotal + underlaymentSubtotal + dripEdgeSubtotal + ridgeCapSubtotal
  const laborCostUsd = roundCurrency(orderSquares * mat.laborCostPerSquareUsd)
  const subtotalUsd = materialsCostUsd + laborCostUsd
  const totalLowUsd = roundCurrency(subtotalUsd * 0.9)
  const totalHighUsd = roundCurrency(subtotalUsd * 1.1)

  return {
    facets,
    totalMeasuredAreaSqFt: round2(totalMeasuredAreaSqFt),
    totalSlopedAreaSqFt: round2(totalSlopedAreaSqFt),
    rawSquares: round2(rawSquares),
    wastePercent,
    orderSquares: round2(orderSquares),
    totalPerimeterFt: round2(totalPerimeterFt),
    totalEaveFt: round2(totalEaveFt),
    totalRidgeFt: round2(totalRidgeFt),
    materialId,
    materialLabel: mat.label,
    lineItems,
    materialsCostUsd,
    laborCostUsd,
    subtotalUsd,
    totalLowUsd,
    totalHighUsd,
    pricingDisclaimer: PREVIEW_PRICING_DISCLAIMER,
  }
}

/**
 * Formats a concise, high-contrast summary string suitable for SPECS 3D Text
 * components on an additive display.
 */
export function formatEstimateBreakdownText(
  summary: RoofEstimateSummary
): string {
  const lines: string[] = []
  lines.push(
    `ROOF ESTIMATE — ${summary.materialLabel} (+${summary.wastePercent}% waste)`
  )
  lines.push(
    `Area: ${summary.totalSlopedAreaSqFt.toFixed(1)} sq ft  |  Order: ${summary.orderSquares.toFixed(2)} squares`
  )
  lines.push(
    `Perimeter: ${summary.totalPerimeterFt.toFixed(1)} ft  |  Facets: ${summary.facets.length}`
  )
  lines.push("")

  for (let i = 0; i < summary.facets.length; i++) {
    const f = summary.facets[i]
    lines.push(
      `• ${f.name}: ${f.slopedAreaSqFt.toFixed(1)} sq ft (${f.pitch}, ${f.verticesCm.length} pts)`
    )
  }

  lines.push("")
  for (let i = 0; i < summary.lineItems.length; i++) {
    const item = summary.lineItems[i]
    lines.push(
      `• ${item.label}: ${item.quantity} ${item.unit} ($${item.subtotalUsd.toLocaleString("en-US")})`
    )
  }

  lines.push("")
  lines.push(
    `Materials: $${summary.materialsCostUsd.toLocaleString("en-US")}  |  Labor: $${summary.laborCostUsd.toLocaleString("en-US")}`
  )
  lines.push(
    `Estimated Range: $${summary.totalLowUsd.toLocaleString("en-US")} – $${summary.totalHighUsd.toLocaleString("en-US")}`
  )
  lines.push(`Note: ${summary.pricingDisclaimer}`)

  return lines.join("\n")
}
