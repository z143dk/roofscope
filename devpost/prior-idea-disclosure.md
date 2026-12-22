# Prior-Idea Disclosure — RoofScope (Round 2 → Round 3 Fresh Rebuild)

**Project:** RoofScope  
**Hackathon:** Learn AR with SPECS — Round 3  
**Rebuild Start Date:** December 22, 2026 (within Round 3 window)  
**Submission Deadline:** January 25, 2027, 5:00 PM ET  
**Repository:** `https://github.com/z143dk/roofscope`

---

## Transparent Disclosure of Prior Idea (Round 2)

1. **Prior Concept:** The name **RoofScope** and the general roofing-inspector domain were previously submitted as a prototype in **Learn AR with SPECS — Round 2**. That earlier snapshot remains preserved on the `main` branch at commit `086a79d` so judges have a complete, auditable git history.
2. **Scope Difference Between Round 2 and Round 3:**
   - **Round 2 RoofScope** was an *inspection marker-pinning and voice-note checklist* prototype (dropping numbered markers, picking 1 of 4 damage tags, cycling canned note strings, checking F/B/L/R planes). Measurements and cost estimation were explicitly excluded (`"No measurements in v1"` in the Round 2 brief).
   - **Round 3 RoofScope** is a **fresh, ground-up rebuild** focused on a **complete end-to-end AR roof measurement and material/cost estimation loop**: placing 3D corner vertices with live tape lines, computing sloped 3D polygon area via Newell's plane projection, inferring/adjusting roof pitch (`4/12`–`12/12`), accumulating multiple facets, and generating an itemized material takeoff (shingle bundles / metal panels, underlayment rolls, drip edge/starter, ridge cap) and USD cost range.
3. **Zero Code Reuse Attestation:**
   - **No Round 2 code was copied, adapted, or reused as new Round 3 work.**
   - On the `round-3-rebuild` branch, all Round 2 custom TypeScript scripts (`Assets/Scripts/*`), Round 2 LEAF test scenarios (`Assets/Tests/*`), Round 2 custom materials/meshes (`Assets/Materials/*`, `Assets/Meshes/*`), and Round 2 custom SceneObjects in `Assets/Scene.scene` were completely removed before writing Round 3 code.
   - Only Lens Studio's official Base Template infrastructure (`roofscope.esproj`, `Assets/Render/*`, official Snap `Packages/*.lspkg`, and the 6 official Snap/Base Template scene objects: `ThemeManager`, `Camera Object`, `Lighting`, `InteractionKit`, `AiPreviewAgent Handler`, `LEAF Plugin Bridge`) was retained as the clean project shell.
   - Every line of source code under `Assets/Scripts/RoofScopeR3/`, `Assets/Tests/RoofScopeR3/`, and `tests/roofscope-r3.test.mjs`, plus every document in `devpost/` and `README.md`, was newly authored in-window for Round 3 starting December 22, 2026.

## Short Disclosure Snippet (for Devpost Form / Video Description)

> *Prior-idea disclosure: RoofScope builds on a prior concept name from Learn AR with SPECS Round 2 (which was an inspection pin/note checklist with no measurements). This Round 3 entry is a 100% fresh clean-room rebuild written in-window starting Dec 22, 2026, implementing an end-to-end 3D roof measurement and material/cost estimate workflow with zero reused Round 2 code.*
