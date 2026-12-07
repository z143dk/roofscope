---
status: approved
---

# Design brief: RoofScope

<!-- Filled in by plan-lens from the learner's interview. Use the learner's words. Mark any value they didn't choose as (default). -->

## The one spatial moment
A roofing or siding inspector wearing SPECS looks at a roof or gable feature in place, pinches to drop a numbered marker right on that spot, attaches a spoken note and optional category tag without putting down tools, tracks progress on a small bottom-edge checklist, and pinches **Finish** to review a complete ordered summary of every finding.

*(Modeled on the marked photo packages sent to roofing crews after site visits — red boxes, numbered callouts, and a written scope list — done in AR, in place.)*

## Why it belongs on glasses
- Uses: **shares your view**, **draws in the world**, and **leaves your body free**.
- Why it's better than the phone or laptop version: Inspection findings normally get captured on the roof and written up later at a desk from photos, so details get lost or mislabeled in between. On a roof or exterior site, the inspector's hands are busy and eyes must stay on the work; a phone forces stopping, aiming a camera, and typing, while glasses let them mark by looking and pinching and note by speaking in the order they find things.

## Product or overlay
- Type: **overlay** — responds to real roof planes and gable surfaces in place (for roofing/siding inspectors and project coordinators; secondarily home inspectors, insurance adjusters, and solar surveyors).
- What the real version would sense: Real exterior roof planes and gable surfaces via world-mesh ray hits, plus spoken inspection notes via speech-to-text (ASR).
- Stand-in for the preview:
  - **Surfaces:** The simulated preview room's walls and floor stand in for roof planes and gable surfaces. Gaze-ray hits place markers directly on those surfaces; if the gaze ray misses everything, place the marker at a fixed **2.5 m** distance along the gaze ray.
  - **Speech-to-text (ASR):** Markers never block on speech. Because ASR may not work in the preview environment, clicking/pinching the active marker cycles its note through five canned phrases (`"Damage noted"`, `"Flashing lifted"`, `"Vent — check seal"`, `"Siding section marked"`, `"No note"`). If the fallback is used during the demo, state that plainly.
  - **Capture:** Increments a capture counter with a brief reference-frame flash (no photo library or image storage).

## Where things live
- Where the user is looking during the main task: Out at roof and gable features (walls and floor in the simulated preview room), with the center of view kept clear of large UI.
- **Gaze dot:** Small light-colored reticle along the center gaze ray on the hit surface (or at 2.5 m on a miss), ~1.5 cm visual diameter at 1 m `(default)`.
- **Numbered markers (pins):** World-anchored on the surface where the gaze ray hits (or 2.5 m along the gaze ray on a miss), ~6–8 cm tall `(default)` with a bright high-contrast number badge and the first few words of the note once attached.
- **Active marker tag row:** Anchored right next to the active marker (~12 cm beside/below the pin `(default)`), displaying four big pinch targets: **Damage**, **Vent**, **Flashing**, **Siding** (one tag max per marker; untagged is valid).
- **Active marker note window:** Anchored beside the active marker (~12 cm above/beside the pin `(default)`), showing the live spoken or cycled note text.
- **Bottom-edge checklist bar:** Camera-follow (view-locked) at the bottom edge of the view with a low vertical offset and slight downward tilt (~85–100 cm away, ~38 × 9 cm `(default)`), kept small so it never covers the center of view and the inspector never has to look around for it. Contains a small **"Planes"** caption with four checkboxes (**F**, **B**, **L**, **R**), **marker count**, **capture count**, **Capture** control, and **Finish** button.
- **Summary panel:** Appears centered in front of the user when requested (~110 cm away, slightly below eye level, ~65 × 45 cm `(default)`), listing all markers in numerical order with their tag (if any) and note, a footer spelling out the checked roof planes in full (**Front**, **Back**, **Left**, **Right**), and **Resume** and **Reset** buttons.

## Hands and input
- **Place marker:** Pinch (mouse click in preview) at the gaze point to drop the next numbered marker.
- **Attach / cycle note:** Speak the note via speech-to-text while a marker is active; click/pinch the active marker to cycle through the canned fallback notes (`"Damage noted"`, `"Flashing lifted"`, `"Vent — check seal"`, `"Siding section marked"`, `"No note"`).
- **Re-select marker:** Click/pinch any existing marker to make it active again and re-open its note.
- **Tag marker:** Pinch one of the four category tags (**Damage**, **Vent**, **Flashing**, **Siding**) in the active marker's tag row (max one tag per marker; untagged is valid).
- **Check roof planes:** Pinch **F**, **B**, **L**, or **R** on the bottom-edge checklist bar.
- **Capture reference frame:** Long pinch (hold **~0.6 s**) on the **Capture** control; a short click does nothing. Flashes a reference frame and increments the capture count.
- **Finish inspection:** Pinch **Finish** on the bottom-edge checklist bar to open the summary panel.
- **Resume inspection:** Pinch **Resume** in the summary panel to return to inspection with all state intact.
- **Reset inspection:** Two-pinch **Reset** in the summary panel — first pinch arms it (**"Sure?"**), second pinch clears all markers, notes, tags, plane checks, and counts.
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: Speech-to-text attaches a spoken note to the active marker; clicking/pinching the active marker cycles through the five canned fallback phrases so the flow works identically without live ASR.

## When things show
- **Gaze dot:** Shows during active inspection; hides while the summary panel is open `(default)`.
- **Numbered markers:** Appear when dropped and remain anchored in the world showing their number (plus the first few words of their note once attached); cleared only on a confirmed two-pinch **Reset**.
- **Active marker tag row:** Appears next to a marker the moment it is placed; hides when a tag is picked, when a new marker is placed, or when the active marker is clicked again.
- **Active marker note window:** Opens when a marker is placed or when an existing marker is re-clicked; hides when another marker becomes active or when **Finish** opens the summary panel `(default)`.
- **Bottom-edge checklist bar:** Visible throughout active inspection; stays compact at the bottom edge out of the center of view (hides or recedes while the summary panel is open `(default)`).
- **Reference-frame flash:** Appears briefly only when a ~0.6 s long pinch completes on **Capture**.
- **Summary panel:** Hidden during inspection; shows only when **Finish** is pinched; hides when **Resume** is pinched (keeping all state) or after a confirmed **Reset**.
- If something needs attention out of view: None — all placed markers stay anchored in the space and are collected in numerical order in the **Finish** summary panel.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. Launch RoofScope in preview, look at surfaces in the room, and place at least **4** numbered world-anchored markers (including verifying the 2.5 m gaze-ray fallback if the ray misses).
2. Attach notes to at least **2** markers (via ASR or by clicking the active marker to cycle canned phrases) and verify each marker's label displays its number plus the start of its note; re-click an earlier marker to confirm it reactivates and re-opens its note.
3. Apply a category tag (**Damage**, **Vent**, **Flashing**, or **Siding**) to at least **1** marker (confirming max one tag per marker and that the tag row dismisses once picked) while leaving other markers validly untagged.
4. Perform a **~0.6 s** long pinch on **Capture** to increment the capture count with a reference-frame flash (confirming a short click does nothing), and check at least **2** roof planes (**F / B / L / R**) on the bottom-edge bar.
5. Pinch **Finish** to open an ordered summary panel showing all markers with tags and notes plus the checked planes spelled out (**Front / Back / Left / Right**); pinch **Resume** and confirm inspection returns with all state intact; reopen **Finish** and perform the two-pinch **Reset** (**"Sure?"** → confirm) to verify everything clears cleanly, with LEAF tests passing for the state logic behind each step.

## Out of scope
- No backend, no accounts, no cloud sync, and no sharing.
- No measurements in v1.
- No audio recording (notes are text only, from speech-to-text or canned fallback).
- No photo library or saved images (Capture is a counter with a reference-frame flash).

## Risks and open questions
- **View-locked bottom-edge checklist bar:** Kept camera-followed at the bottom edge by choice so the inspector never has to hunt for it. On SPECS' narrow ~37° × 32° additive display, edge visibility and comfort over a full inspection are **feel unproven** until tested on real glasses.
- **World-mesh hit reliability in preview:** Mitigated by the 2.5 m fixed-distance fallback along the gaze ray when no surface is hit.
- **ASR availability in preview:** Mitigated so markers never block on speech, with active-marker click cycling canned fallback notes (note explicitly in the demo video if fallback is used).
- **Capture long-pinch (~0.6 s) & gaze-click feel:** Works via mouse press-and-hold and click in Interactive Preview, while real hand-tracking precision, sunlight legibility on an additive display, and fatigue over time remain **feel unproven**.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
