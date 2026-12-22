/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Automated Node.js unit test suite for the pure TypeScript Core engine
 * under Assets/Scripts/RoofScopeR3/Core/.
 *
 * Run with: node --test tests/roofscope-r3.test.mjs
 */

import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { registerHooks } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

// Resolve Lens Studio extensionless relative TypeScript imports (e.g. "./RoofEstimateModels")
// so Node 22's built-in TS type stripping can import the Lens Studio modules directly.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL))
      const candidateTs = path.resolve(parentDir, `${specifier}.ts`)
      if (fs.existsSync(candidateTs)) {
        return {
          url: pathToFileURL(candidateTs).href,
          shortCircuit: true,
        }
      }
    }
    return nextResolve(specifier, context)
  },
})

const {
  CM_PER_FOOT,
  cmToFeet,
  sqCmToSqFeet,
  formatFeetInches,
  computePolygonNormal,
  computePolygonAreaSqCm,
  computePlaneTiltDegrees,
  inferPitchFromTiltDegrees,
  classifyPolygonEdges,
  validateCandidateVertex,
} = await import("../Assets/Scripts/RoofScopeR3/Core/RoofGeometryMath.ts")

const {
  PITCH_CATALOG,
  MATERIAL_CATALOG,
  buildRoofFacet,
  calculateRoofEstimate,
  formatEstimateBreakdownText,
} = await import("../Assets/Scripts/RoofScopeR3/Core/RoofEstimateCalculator.ts")

const { MeasureSessionState } = await import(
  "../Assets/Scripts/RoofScopeR3/Core/MeasureSessionState.ts"
)

test("unit conversions and feet-inches formatting", () => {
  assert.equal(cmToFeet(CM_PER_FOOT * 10), 10)
  assert.ok(Math.abs(sqCmToSqFeet(304.8 * 304.8) - 100) < 1e-6)
  assert.equal(formatFeetInches(12.5), `12' 6"`)
  assert.equal(formatFeetInches(7.874), `7' 10"`)
  assert.equal(formatFeetInches(0), `0' 0"`)
})

test("3D sloped 6/12 roof plane area, normal tilt, and pitch inference", () => {
  // 10 ft wide (304.8 cm) along X; horizontal run 8 ft (243.84 cm) along -Z;
  // rise for 6/12 pitch over 8 ft run = 4 ft (121.92 cm) along +Y.
  // True sloped rake length = sqrt(8^2 + 4^2) = 8.94427 ft => true sloped area = 89.4427 sq ft.
  const verts = [
    { x: -152.4, y: 100.0, z: -220.0 },
    { x: 152.4, y: 100.0, z: -220.0 },
    { x: 152.4, y: 221.92, z: -463.84 },
    { x: -152.4, y: 221.92, z: -463.84 },
  ]

  const normal = computePolygonNormal(verts)
  const tilt = computePlaneTiltDegrees(normal)
  const expectedTilt = (Math.atan(6 / 12) * 180) / Math.PI
  assert.ok(
    Math.abs(tilt - expectedTilt) < 0.05,
    `Expected tilt ~${expectedTilt.toFixed(2)} deg, got ${tilt.toFixed(2)}`
  )

  const inferred = inferPitchFromTiltDegrees(tilt)
  assert.equal(inferred.measuredOnSlopedPlane, true)
  assert.equal(inferred.inferredPitch, "6/12")

  const areaSqFt = sqCmToSqFeet(computePolygonAreaSqCm(verts))
  assert.ok(
    Math.abs(areaSqFt - 89.4427) < 0.05,
    `Expected ~89.44 sq ft, got ${areaSqFt}`
  )

  // Verify buildRoofFacet does NOT double-multiply pitch on a sloped 3D plane.
  const facet = buildRoofFacet(1, verts)
  assert.equal(facet.pitch, "6/12")
  assert.equal(facet.measuredOnSlopedPlane, true)
  assert.ok(Math.abs(facet.slopedAreaSqFt - 89.44) < 0.05)

  // Verify edge classification identifies eave (bottom), ridge (top), and rakes (sides).
  const edges = classifyPolygonEdges(verts, true)
  const roles = edges.map((e) => e.role)
  assert.deepEqual(roles, ["eave", "rake", "ridge", "rake"])
  assert.ok(Math.abs(facet.eaveFt - 10) < 0.05)
  assert.ok(Math.abs(facet.ridgeFt - 10) < 0.05)
})

test("flat surface tracing applies pitch multiplier cleanly and overrides recalculate", () => {
  // 10 ft x 10 ft flat horizontal square = 100 sq ft plan area.
  const flatVerts = [
    { x: 0, y: 100, z: -200 },
    { x: 304.8, y: 100, z: -200 },
    { x: 304.8, y: 100, z: -504.8 },
    { x: 0, y: 100, z: -504.8 },
  ]

  const facet6 = buildRoofFacet(1, flatVerts, "6/12")
  assert.equal(facet6.measuredOnSlopedPlane, false)
  assert.equal(facet6.measuredAreaSqFt, 100)
  const expected6 = Math.round(100 * PITCH_CATALOG["6/12"].slopeMultiplier * 100) / 100
  assert.equal(facet6.slopedAreaSqFt, expected6)

  const facet12 = buildRoofFacet(1, flatVerts, "12/12")
  const expected12 = Math.round(100 * Math.SQRT2 * 100) / 100
  assert.equal(facet12.slopedAreaSqFt, expected12)
})

test("duplicate vertex spacing guard rejects noisy double-pinches", () => {
  const existing = [{ x: 0, y: 100, z: -200 }]
  const tooClose = validateCandidateVertex(existing, { x: 5, y: 102, z: -200 })
  assert.equal(tooClose.valid, false)

  const farEnough = validateCandidateVertex(existing, { x: 40, y: 100, z: -200 })
  assert.equal(farEnough.valid, true)
})

test("roof takeoff calculator computes squares, bundles, rolls, linear trim, and cost range", () => {
  // 20 ft x 15 ft flat plan = 300 sq ft at 8/12 pitch => ~360.56 sq ft (~3.61 raw squares).
  const verts = [
    { x: 0, y: 100, z: -200 },
    { x: 609.6, y: 100, z: -200 },
    { x: 609.6, y: 100, z: -657.2 },
    { x: 0, y: 100, z: -657.2 },
  ]
  const facet = buildRoofFacet(1, verts, "8/12")
  const estimate = calculateRoofEstimate([facet], "asphalt_arch", 10)

  assert.equal(estimate.materialId, "asphalt_arch")
  assert.equal(estimate.wastePercent, 10)
  assert.ok(estimate.orderSquares > estimate.rawSquares)

  const primary = estimate.lineItems.find((i) => i.id === "primary_roofing")
  const underlay = estimate.lineItems.find((i) => i.id === "underlayment")
  const drip = estimate.lineItems.find((i) => i.id === "drip_edge")
  const ridge = estimate.lineItems.find((i) => i.id === "ridge_cap")

  assert.ok(primary && primary.quantity === Math.ceil(estimate.orderSquares * 3))
  assert.ok(underlay && underlay.quantity >= 1)
  assert.ok(drip && drip.quantity === Math.ceil(estimate.totalPerimeterFt / 10))
  assert.ok(ridge && ridge.quantity >= 1)

  assert.equal(estimate.subtotalUsd, estimate.materialsCostUsd + estimate.laborCostUsd)
  assert.ok(estimate.totalLowUsd < estimate.subtotalUsd)
  assert.ok(estimate.totalHighUsd > estimate.subtotalUsd)
  assert.match(estimate.pricingDisclaimer, /Sample U\.S\. residential/i)

  // Standing seam metal should be significantly higher cost than 3-tab asphalt.
  const metalEstimate = calculateRoofEstimate([facet], "standing_seam", 10)
  const threeTabEstimate = calculateRoofEstimate([facet], "asphalt_3tab", 10)
  assert.ok(metalEstimate.subtotalUsd > estimate.subtotalUsd)
  assert.ok(estimate.subtotalUsd > threeTabEstimate.subtotalUsd)
  assert.equal(MATERIAL_CATALOG.standing_seam.isSamplePreviewPricing, true)

  const formatted = formatEstimateBreakdownText(estimate)
  assert.match(formatted, /ROOF ESTIMATE/)
  assert.match(formatted, /Facet 1/)
  assert.match(formatted, /Estimated Range: \$/)
})

test("MeasureSessionState executes complete end-to-end loop, multi-facet resume, and two-pinch reset", () => {
  const session = new MeasureSessionState()

  // Cannot open estimate or close plane before 3 vertices.
  assert.equal(session.openEstimateSummary(), false)
  assert.equal(session.closeCurrentFacet(), null)

  // Drop 3 corners, test duplicate rejection, test undo, finish 4-corner 6/12 sloped deck.
  assert.equal(session.addVertex({ x: -120, y: 100, z: -180 }), true)
  assert.equal(session.addVertex({ x: -118, y: 100, z: -180 }), false) // < 15 cm rejected
  assert.equal(session.addVertex({ x: 120, y: 100, z: -180 }), true)
  assert.equal(session.addVertex({ x: 120, y: 140, z: -260 }), true) // mistake point
  assert.equal(session.undoLastVertex(), true)
  assert.equal(session.getSnapshot().draftVerticesCm.length, 2)

  assert.equal(session.addVertex({ x: 120, y: 180.5, z: -341.0 }), true)
  assert.equal(session.addVertex({ x: -120, y: 180.5, z: -341.0 }), true)

  const facet1 = session.closeCurrentFacet(true)
  assert.ok(facet1)
  assert.equal(facet1.id, 1)
  assert.equal(facet1.inferredPitch, "6/12")
  assert.equal(session.getSnapshot().phase, "facet_review")

  // Cycle pitch from 6/12 -> 8/12 and confirm area updates.
  const areaAt6 = session.getSnapshot().facets[0].slopedAreaSqFt
  assert.equal(session.cyclePitch(), "8/12")
  const areaAt8 = session.getSnapshot().facets[0].slopedAreaSqFt
  assert.ok(areaAt8 > areaAt6)

  // Open estimate summary and cycle material + waste live.
  assert.equal(session.openEstimateSummary(), true)
  assert.equal(session.getSnapshot().phase, "estimate_summary")
  const baseSubtotal = session.getSnapshot().estimate.subtotalUsd
  const baseOrderSquares = session.getSnapshot().estimate.orderSquares

  session.setMaterial("standing_seam")
  session.cycleWastePercent() // 10 -> 15
  assert.equal(session.getSnapshot().wastePercent, 15)
  assert.ok(session.getSnapshot().estimate.orderSquares > baseOrderSquares)
  assert.ok(session.getSnapshot().estimate.subtotalUsd > baseSubtotal)

  // Resume preserves Facet 1 and allows adding Facet 2.
  session.resumeMeasuring()
  assert.equal(session.getSnapshot().phase, "measuring")
  assert.equal(session.getSnapshot().facets.length, 1)

  session.addVertex({ x: 200, y: 100, z: -180 })
  session.addVertex({ x: 440, y: 100, z: -180 })
  session.addVertex({ x: 440, y: 180.5, z: -341.0 })
  session.addVertex({ x: 200, y: 180.5, z: -341.0 })
  assert.ok(session.closeCurrentFacet(true))
  assert.equal(session.getSnapshot().facets.length, 2)

  assert.equal(session.openEstimateSummary(), true)
  assert.equal(session.getSnapshot().estimate.facets.length, 2)

  // Two-pinch Reset: first arms ("Sure?"), second clears everything.
  const firstStep = session.triggerResetStep()
  assert.deepEqual(firstStep, { cleared: false, armed: true })
  assert.equal(session.getSnapshot().resetArmed, true)
  assert.equal(session.getSnapshot().facets.length, 2)

  const secondStep = session.triggerResetStep()
  assert.deepEqual(secondStep, { cleared: true, armed: false })
  assert.equal(session.getSnapshot().resetArmed, false)
  assert.equal(session.getSnapshot().facets.length, 0)
  assert.equal(session.getSnapshot().estimate, null)
  assert.equal(session.getSnapshot().phase, "measuring")
})
