// VoiceNoteController.ts — ASR listening window (~8s) per active marker with single-flag canned fallback (B4).

import {MarkerManager} from "./MarkerManager"
import {
  CANNED_FALLBACK_NOTES,
  DEFAULT_NOTE_TEXT,
  findSceneObjectInWorld,
  MarkerActivatedEvent
} from "./RoofScopeTypes"

const ASR_WINDOW_SECONDS = 8.0
const ASR_SILENCE_TERMINATION_MS = 1400

@component
export class VoiceNoteController extends BaseScriptComponent {
  @input
  @allowUndefined
  @hint("Reference to MarkerManager component")
  markerManager: MarkerManager

  @input
  @label("Use Canned Note Fallback")
  @hint("Single mode flag (B4): true cycles 5 canned phrases on active marker pinch; false opens live AsrModule 8s listening window")
  useCannedNoteFallback: boolean = true

  private asrModule: AsrModule | null = null
  private listeningMarkerId: number | null = null
  private isListening: boolean = false
  private timeoutEvent: DelayedCallbackEvent | null = null

  onAwake(): void {
    this.timeoutEvent = this.createEvent("DelayedCallbackEvent")
    this.timeoutEvent.bind(() => this.onAsrWindowTimeout())
    this.timeoutEvent.enabled = false

    this.createEvent("OnStartEvent").bind(() => this.onStart())
    this.createEvent("OnDestroyEvent").bind(() => this.stopListeningSilent())
  }

  private onStart(): void {
    if (!this.markerManager || isNull(this.markerManager)) {
      const root = findSceneObjectInWorld("MarkerRoot")
      if (root) {
        const comp = root.getComponent(MarkerManager.getTypeName()) as MarkerManager | null
        if (comp) this.markerManager = comp
      }
    }

    if (!this.markerManager || isNull(this.markerManager)) {
      console.error("[VoiceNoteController] MarkerManager not found. Voice notes disabled.")
      return
    }

    // Try loading LensStudio:AsrModule only when live ASR mode is requested
    if (!this.useCannedNoteFallback) {
      try {
        this.asrModule = require("LensStudio:AsrModule") as AsrModule
        console.log("[VoiceNoteController] Mode: LIVE ASR (8s listening window per active marker)")
      } catch (err) {
        console.warn(`[VoiceNoteController] AsrModule unavailable (${err}); falling back to canned notes.`)
        this.useCannedNoteFallback = true
      }
    } else {
      console.log(
        "[VoiceNoteController] Mode: CANNED FALLBACK (pinch active marker to cycle 5 phrases; ASR disabled by flag)"
      )
    }

    this.markerManager.onMarkerActivated.add((ev: MarkerActivatedEvent) => this.handleMarkerActivated(ev))
    this.markerManager.onSummaryVisibilityChanged.add((open: boolean) => {
      if (open) this.stopListeningSilent()
    })
    this.markerManager.onResetCompleted.add(() => this.stopListeningSilent())
  }

  public isUsingFallbackMode(): boolean {
    return this.useCannedNoteFallback
  }

  public isCurrentlyListening(): boolean {
    return this.isListening
  }

  private handleMarkerActivated(ev: MarkerActivatedEvent): void {
    if (!this.markerManager) return

    if (this.useCannedNoteFallback) {
      // B4: In fallback mode, pinching the already-active marker cycles through the 5 canned phrases.
      if (ev.isReclickActive) {
        this.cycleCannedNote(ev.markerId)
      }
      this.markerManager.setActiveNoteStatus("Fallback mode · Pinch marker to cycle note")
      return
    }

    // Live ASR mode: open fresh ~8s listening window for the activated marker
    this.startAsrWindow(ev.markerId)
  }

  /**
   * B4: Cycle active marker's note through the 5 canned phrases:
   * "Damage noted", "Flashing lifted", "Vent — check seal", "Siding section marked", "No note"
   */
  public cycleCannedNote(markerId: number): string {
    if (!this.markerManager) return DEFAULT_NOTE_TEXT
    const rec = this.markerManager.getMarkerById(markerId)
    if (!rec) return DEFAULT_NOTE_TEXT

    const nextIdx = (rec.cannedIndex + 1) % CANNED_FALLBACK_NOTES.length
    const phrase = CANNED_FALLBACK_NOTES[nextIdx]
    this.markerManager.setMarkerNote(markerId, phrase, nextIdx)
    this.markerManager.setActiveNoteStatus("Fallback mode · Pinch marker to cycle note")
    return phrase
  }

  /**
   * Public transcript entry point (used by live AsrModule callback and verifiable in LEAF tests).
   * B4: On final transcript, stores full text as the marker's note, updates label preview, and closes window.
   */
  public receiveTranscript(text: string, isFinal: boolean, targetMarkerId?: number): void {
    if (!this.markerManager) return
    const markerId = targetMarkerId !== undefined ? targetMarkerId : (this.listeningMarkerId ?? this.markerManager.getActiveMarkerId())
    if (markerId === null) return

    const trimmed = (text ?? "").trim()
    if (!isFinal) {
      if (trimmed.length > 0) {
        this.markerManager.setActiveNoteStatus("Listening…", trimmed)
      }
      return
    }

    // Final transcript received: store note and close ASR listening window early (B4)
    if (trimmed.length > 0) {
      this.markerManager.setMarkerNote(markerId, trimmed)
      this.markerManager.setActiveNoteStatus("Note saved")
    } else {
      const rec = this.markerManager.getMarkerById(markerId)
      if (rec && (!rec.note || rec.note.trim().length === 0)) {
        this.markerManager.setMarkerNote(markerId, DEFAULT_NOTE_TEXT)
      }
      this.markerManager.setActiveNoteStatus("No speech detected")
    }

    this.stopListeningSilent()
  }

  private startAsrWindow(markerId: number): void {
    this.stopListeningSilent()

    if (!this.asrModule) {
      this.markerManager.setActiveNoteStatus("ASR unavailable · Pinch marker to cycle note")
      return
    }

    this.listeningMarkerId = markerId
    this.isListening = true
    this.markerManager.setActiveNoteStatus("Listening (up to 8s)…", "")

    try {
      const options = AsrModule.AsrTranscriptionOptions.create()
      options.silenceUntilTerminationMs = ASR_SILENCE_TERMINATION_MS
      options.mode = AsrModule.AsrMode.HighAccuracy

      options.onTranscriptionUpdateEvent.add((update: AsrModule.TranscriptionUpdateEvent) => {
        if (!this.isListening || this.listeningMarkerId !== markerId) return
        this.receiveTranscript(update.text, update.isFinal, markerId)
      })

      options.onTranscriptionErrorEvent.add((code: AsrModule.AsrStatusCode) => {
        if (!this.isListening || this.listeningMarkerId !== markerId) return
        console.warn(`[VoiceNoteController] ASR error code=${code} on Marker_${markerId}`)
        const rec = this.markerManager.getMarkerById(markerId)
        if (rec && (!rec.note || rec.note.trim().length === 0)) {
          this.markerManager.setMarkerNote(markerId, DEFAULT_NOTE_TEXT)
        }
        this.markerManager.setActiveNoteStatus("ASR unavailable · Ready to mark")
        this.stopListeningSilent()
      })

      this.asrModule.startTranscribing(options)

      if (this.timeoutEvent) {
        this.timeoutEvent.enabled = true
        this.timeoutEvent.reset(ASR_WINDOW_SECONDS)
      }
      console.log(`[VoiceNoteController] Opened ${ASR_WINDOW_SECONDS}s ASR window for Marker_${markerId}`)
    } catch (err) {
      console.warn(`[VoiceNoteController] Failed to start ASR: ${err}`)
      this.markerManager.setActiveNoteStatus("ASR error · Ready to mark")
      this.stopListeningSilent()
    }
  }

  private onAsrWindowTimeout(): void {
    if (!this.isListening) return
    const markerId = this.listeningMarkerId
    console.log(`[VoiceNoteController] ASR 8s timeout for Marker_${markerId}`)
    if (markerId !== null && this.markerManager) {
      const rec = this.markerManager.getMarkerById(markerId)
      if (rec && (!rec.note || rec.note.trim().length === 0)) {
        this.markerManager.setMarkerNote(markerId, DEFAULT_NOTE_TEXT)
      }
      this.markerManager.setActiveNoteStatus("Listening timed out")
    }
    this.stopListeningSilent()
  }

  private stopListeningSilent(): void {
    this.isListening = false
    this.listeningMarkerId = null
    if (this.timeoutEvent) {
      this.timeoutEvent.enabled = false
    }
    if (this.asrModule) {
      try {
        this.asrModule.stopTranscribing()
      } catch (_err) {
        // Ignore stop errors if session was not active
      }
    }
  }
}
