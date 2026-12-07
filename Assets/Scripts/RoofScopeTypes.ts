// RoofScopeTypes.ts — Shared domain types, palettes, and pure formatting helpers (v1).

export type MarkerTag = "Damage" | "Vent" | "Flashing" | "Siding" | null

export type PlaneKey = "Front" | "Back" | "Left" | "Right"

export interface PlaneDefinition {
  key: PlaneKey
  shortLabel: string
  checkboxName: string
}

export const PLANE_DEFINITIONS: ReadonlyArray<PlaneDefinition> = [
  {key: "Front", shortLabel: "F", checkboxName: "PlaneCheckbox_F"},
  {key: "Back", shortLabel: "B", checkboxName: "PlaneCheckbox_B"},
  {key: "Left", shortLabel: "L", checkboxName: "PlaneCheckbox_L"},
  {key: "Right", shortLabel: "R", checkboxName: "PlaneCheckbox_R"}
]

export const TAG_OPTIONS: ReadonlyArray<Exclude<MarkerTag, null>> = ["Damage", "Vent", "Flashing", "Siding"]

export const TAG_CHIP_NAMES: Record<Exclude<MarkerTag, null>, string> = {
  Damage: "TagChip_Damage",
  Vent: "TagChip_Vent",
  Flashing: "TagChip_Flashing",
  Siding: "TagChip_Siding"
}

// B5: Label accent tint by tag (pin color remains constant).
export const TAG_ACCENT_COLORS: Record<string, vec4> = {
  Damage: new vec4(0.95, 0.22, 0.22, 1.0),
  Vent: new vec4(0.20, 0.58, 0.98, 1.0),
  Flashing: new vec4(0.98, 0.58, 0.12, 1.0),
  Siding: new vec4(0.22, 0.80, 0.42, 1.0),
  Untagged: new vec4(0.58, 0.64, 0.72, 1.0)
}

export function getTagAccentColor(tag: MarkerTag): vec4 {
  if (tag && TAG_ACCENT_COLORS[tag]) {
    return TAG_ACCENT_COLORS[tag]
  }
  return TAG_ACCENT_COLORS.Untagged
}

// B4: Exact canned fallback phrases when ASR is unavailable in preview.
export const CANNED_FALLBACK_NOTES: ReadonlyArray<string> = [
  "Damage noted",
  "Flashing lifted",
  "Vent — check seal",
  "Siding section marked",
  "No note"
]

export const DEFAULT_NOTE_TEXT = "No note"

export interface MarkerRecord {
  id: number
  worldPosition: vec3
  worldNormal: vec3
  didHitSurface: boolean
  tag: MarkerTag
  note: string
  cannedIndex: number
  sceneObject: SceneObject
  ringHighlight: SceneObject
  labelText: Text
  labelAccent: SceneObject
  labelBacking: SceneObject
}

export interface MarkerActivatedEvent {
  markerId: number
  isNew: boolean
  isReclickActive: boolean
}

/**
 * B3: Labels show "N — first ~4 words of note…"; if more than 8 markers exist,
 * labels show the number only. Fresh / "No note" markers show just the number.
 */
export function formatMarkerLabel(id: number, note: string, totalMarkers: number): string {
  if (totalMarkers > 8) {
    return `${id}`
  }
  const trimmed = (note ?? "").trim()
  if (trimmed.length === 0 || trimmed === DEFAULT_NOTE_TEXT) {
    return `${id}`
  }
  const words = trimmed.split(/\s+/)
  if (words.length <= 4) {
    return `${id} — ${trimmed}`
  }
  return `${id} — ${words.slice(0, 4).join(" ")}…`
}

/**
 * B7: One line per marker in placement order:
 * 3 · Flashing — Flashing lifted at the chimney base, about two feet.
 */
export function formatSummaryLine(id: number, tag: MarkerTag, note: string): string {
  const tagText = tag ?? "Note"
  const noteText = (note ?? "").trim().length > 0 ? note.trim() : DEFAULT_NOTE_TEXT
  return `${id} · ${tagText} — ${noteText}`
}

/**
 * B7: Footer line:
 * Planes done: Front, Back · Markers: 6 · Captures: 2
 */
export function formatSummaryFooter(
  planes: Record<PlaneKey, boolean>,
  markerCount: number,
  captureCount: number
): string {
  const donePlanes: string[] = []
  for (let i = 0; i < PLANE_DEFINITIONS.length; i++) {
    const def = PLANE_DEFINITIONS[i]
    if (planes[def.key]) {
      donePlanes.push(def.key)
    }
  }
  const planesStr = donePlanes.length > 0 ? donePlanes.join(", ") : "None"
  return `Planes done: ${planesStr} · Markers: ${markerCount} · Captures: ${captureCount}`
}

export function findSceneObjectRecursive(parent: SceneObject, targetName: string): SceneObject | null {
  if (isNull(parent)) return null
  if (parent.name === targetName) return parent
  const count = parent.getChildrenCount()
  for (let i = 0; i < count; i++) {
    const found = findSceneObjectRecursive(parent.getChild(i), targetName)
    if (found) return found
  }
  return null
}

export function findSceneObjectInWorld(targetName: string): SceneObject | null {
  const roots = global.scene.getRootObjectsCount()
  for (let i = 0; i < roots; i++) {
    const found = findSceneObjectRecursive(global.scene.getRootObject(i), targetName)
    if (found) return found
  }
  return null
}

export function findCameraObject(): SceneObject | null {
  const roots = global.scene.getRootObjectsCount()
  for (let i = 0; i < roots; i++) {
    const root = global.scene.getRootObject(i)
    const cam = findCameraRecursive(root)
    if (cam) return cam
  }
  return null
}

function findCameraRecursive(obj: SceneObject): SceneObject | null {
  if (isNull(obj)) return null
  const cam = obj.getComponent("Component.Camera") as Camera | null
  if (cam && !isNull(cam) && cam.type === Camera.Type.Perspective) {
    return obj
  }
  const count = obj.getChildrenCount()
  for (let i = 0; i < count; i++) {
    const found = findCameraRecursive(obj.getChild(i))
    if (found) return found
  }
  return null
}
