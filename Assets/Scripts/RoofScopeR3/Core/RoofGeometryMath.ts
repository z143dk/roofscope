/**
 * RoofScope (Learn AR with SPECS — Round 3 Fresh Rebuild)
 * Pure 3D roof geometry helpers operating in Lens Studio centimeters (cm).
 * Uses Newell's plane normal + orthonormal 2D projection + Shoelace area so
 * arbitrarily oriented 3D roof slopes compute accurate real-world areas.
 */

import type {
  EdgeRole,
  MeasuredEdge,
  Point3D,
  RoofPitchId,
} from "./RoofEstimateModels"

export const CM_PER_FOOT = 30.48
export const SQ_CM_PER_SQ_FOOT = CM_PER_FOOT * CM_PER_FOOT
export const MIN_VERTEX_SPACING_CM = 15.0

export function addPoints(a: Point3D, b: Point3D): Point3D {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

export function subtractPoints(a: Point3D, b: Point3D): Point3D {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }
}

export function scalePoint(p: Point3D, s: number): Point3D {
  return { x: p.x * s, y: p.y * s, z: p.z * s }
}

export function dotProduct(a: Point3D, b: Point3D): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

export function crossProduct(a: Point3D, b: Point3D): Point3D {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  }
}

export function vectorLength(v: Point3D): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z)
}

export function normalizeVector(v: Point3D): Point3D {
  const len = vectorLength(v)
  if (len < 1e-6) {
    return { x: 0, y: 1, z: 0 }
  }
  return { x: v.x / len, y: v.y / len, z: v.z / len }
}

export function distanceCm(a: Point3D, b: Point3D): number {
  return vectorLength(subtractPoints(a, b))
}

export function cmToFeet(cm: number): number {
  return cm / CM_PER_FOOT
}

export function sqCmToSqFeet(sqCm: number): number {
  return sqCm / SQ_CM_PER_SQ_FOOT
}

export function formatFeetInches(feet: number): string {
  const safeFeet = Math.max(0, feet)
  const totalInches = Math.round(safeFeet * 12)
  const wholeFeet = Math.floor(totalInches / 12)
  const remInches = totalInches % 12
  return `${wholeFeet}' ${remInches}"`
}

export function computePolygonCentroid(vertices: readonly Point3D[]): Point3D {
  if (vertices.length === 0) {
    return { x: 0, y: 0, z: 0 }
  }
  let sx = 0
  let sy = 0
  let sz = 0
  for (let i = 0; i < vertices.length; i++) {
    sx += vertices[i].x
    sy += vertices[i].y
    sz += vertices[i].z
  }
  return {
    x: sx / vertices.length,
    y: sy / vertices.length,
    z: sz / vertices.length,
  }
}

/**
 * Newell's method computes a robust best-fit normal for 3D polygons even when
 * AR raycast corner points have slight measurement jitter.
 */
export function computePolygonNormal(vertices: readonly Point3D[]): Point3D {
  if (vertices.length < 3) {
    return { x: 0, y: 1, z: 0 }
  }
  let nx = 0
  let ny = 0
  let nz = 0
  for (let i = 0; i < vertices.length; i++) {
    const curr = vertices[i]
    const next = vertices[(i + 1) % vertices.length]
    nx += (curr.y - next.y) * (curr.z + next.z)
    ny += (curr.z - next.z) * (curr.x + next.x)
    nz += (curr.x - next.x) * (curr.y + next.y)
  }
  const n = normalizeVector({ x: nx, y: ny, z: nz })
  // Keep roof normals pointing upward (+Y hemisphere) when possible.
  return n.y < 0 ? { x: -n.x, y: -n.y, z: -n.z } : n
}

/**
 * Projects 3D vertices onto the polygon's best-fit plane and applies the
 * Shoelace formula to return true 3D surface area in square centimeters.
 */
export function computePolygonAreaSqCm(vertices: readonly Point3D[]): number {
  if (vertices.length < 3) {
    return 0
  }
  const origin = computePolygonCentroid(vertices)
  const normal = computePolygonNormal(vertices)

  // Pick a non-collinear reference axis to form an orthonormal basis (u, v).
  const ref: Point3D =
    Math.abs(normal.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }
  const u = normalizeVector(crossProduct(ref, normal))
  const v = normalizeVector(crossProduct(normal, u))

  let twiceArea = 0
  for (let i = 0; i < vertices.length; i++) {
    const p1 = subtractPoints(vertices[i], origin)
    const p2 = subtractPoints(vertices[(i + 1) % vertices.length], origin)
    const x1 = dotProduct(p1, u)
    const y1 = dotProduct(p1, v)
    const x2 = dotProduct(p2, u)
    const y2 = dotProduct(p2, v)
    twiceArea += x1 * y2 - x2 * y1
  }
  return Math.abs(twiceArea) * 0.5
}

/**
 * Computes the horizontal XZ plan-view footprint area in sq cm.
 */
export function computePlanAreaSqCm(vertices: readonly Point3D[]): number {
  if (vertices.length < 3) {
    return 0
  }
  let twiceArea = 0
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i]
    const b = vertices[(i + 1) % vertices.length]
    twiceArea += a.x * b.z - b.x * a.z
  }
  return Math.abs(twiceArea) * 0.5
}

/**
 * Returns the tilt angle (in degrees, 0..90) between the polygon normal and
 * world up (+Y). 0 deg = flat floor, 90 deg = vertical wall.
 */
export function computePlaneTiltDegrees(normal: Point3D): number {
  const n = normalizeVector(normal)
  const cosTheta = Math.min(1, Math.max(0, Math.abs(n.y)))
  return (Math.acos(cosTheta) * 180) / Math.PI
}

/**
 * Infers the closest standard residential roof pitch from the 3D surface tilt.
 * When measuring on a completely flat floor (< 10 deg) or vertical preview wall
 * (> 60 deg), falls back to the standard residential 6/12 pitch.
 */
export function inferPitchFromTiltDegrees(tiltDegrees: number): {
  inferredPitch: RoofPitchId
  measuredOnSlopedPlane: boolean
} {
  if (tiltDegrees < 10 || tiltDegrees > 60) {
    return { inferredPitch: "6/12", measuredOnSlopedPlane: false }
  }
  const risePerTwelve = Math.tan((tiltDegrees * Math.PI) / 180) * 12
  const candidates: readonly { id: RoofPitchId; rise: number }[] = [
    { id: "4/12", rise: 4 },
    { id: "6/12", rise: 6 },
    { id: "8/12", rise: 8 },
    { id: "10/12", rise: 10 },
    { id: "12/12", rise: 12 },
  ]
  let best = candidates[0]
  let bestDiff = Math.abs(risePerTwelve - best.rise)
  for (let i = 1; i < candidates.length; i++) {
    const diff = Math.abs(risePerTwelve - candidates[i].rise)
    if (diff < bestDiff) {
      best = candidates[i]
      bestDiff = diff
    }
  }
  return { inferredPitch: best.id, measuredOnSlopedPlane: true }
}

/**
 * Computes edge lengths and classifies horizontal lower edges as eaves,
 * horizontal upper edges as ridges, and sloped side edges as rakes.
 */
export function classifyPolygonEdges(
  vertices: readonly Point3D[],
  closed: boolean
): MeasuredEdge[] {
  if (vertices.length < 2) {
    return []
  }
  const centroid = computePolygonCentroid(vertices)
  let minY = vertices[0].y
  let maxY = vertices[0].y
  for (let i = 1; i < vertices.length; i++) {
    if (vertices[i].y < minY) minY = vertices[i].y
    if (vertices[i].y > maxY) maxY = vertices[i].y
  }
  const ySpan = maxY - minY
  const edgeCount = closed ? vertices.length : vertices.length - 1
  const edges: MeasuredEdge[] = []

  for (let i = 0; i < edgeCount; i++) {
    const nextIdx = (i + 1) % vertices.length
    const a = vertices[i]
    const b = vertices[nextIdx]
    const lengthCm = distanceCm(a, b)
    const lengthFt = cmToFeet(lengthCm)
    const dy = Math.abs(b.y - a.y)
    const midY = (a.y + b.y) * 0.5

    let role: EdgeRole = "edge"
    if (ySpan >= 10 && lengthCm > 1e-3) {
      const verticalRatio = dy / lengthCm
      if (verticalRatio <= 0.25) {
        role = midY >= centroid.y ? "ridge" : "eave"
      } else {
        role = "rake"
      }
    }
    edges.push({
      fromIndex: i,
      toIndex: nextIdx,
      lengthCm,
      lengthFt,
      role,
    })
  }
  return edges
}

/**
 * Guards against noisy double-pinch vertices placed too close to existing corners.
 */
export function validateCandidateVertex(
  existing: readonly Point3D[],
  candidate: Point3D,
  minSpacingCm: number = MIN_VERTEX_SPACING_CM
): { valid: boolean; reason?: string } {
  for (let i = 0; i < existing.length; i++) {
    const d = distanceCm(existing[i], candidate)
    if (d < minSpacingCm) {
      return {
        valid: false,
        reason: `Point too close to corner ${i + 1} (${Math.round(d)} cm < ${minSpacingCm} cm).`,
      }
    }
  }
  return { valid: true }
}
