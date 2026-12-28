# Asset & Provenance Inventory

All assets in **Forma 1:10 — RC Car Teardown** are either original procedural creations, generated specifically for this project without third-party brand marks, or open-source libraries under permissive licenses.

| Asset | Source / License | Notes |
| --- | --- | --- |
| Reference studio images (`src/assets/images/*.jpg`) | Original AI-generated studio renders (no brand logos or real manufacturer parts) | 4 angles: front 3/4, side profile, top-down, body-off cutaway |
| 3D RC Car geometry (`src/scene/buildRcCar.ts`) | Original procedural Three.js geometry (MIT) | Generic 1:10 scale open-wheel formula educational kit; approximate proportions only |
| Procedural PBR textures (`src/scene/materials.ts`) | Original HTML5 Canvas textures (MIT) | Woven 2×2 twill carbon albedo/bump/roughness, brushed metal normal, slick rubber micro-grain normal, cross-drilled brake rotor, nose/sidepod/airbox unbranded livery maps, generic PCB solder mask/pads, radial contact shadow |
| Procedural Web Audio SFX (`src/scene/teardownAudio.ts`) | Original Web Audio API synthesis (MIT) | Motor whine oscillator, servo chirp, suspension thump, part click/separate ticks, soft filtered ambient bed |
| `three` & addons (`OrbitControls`, `RoomEnvironment`, `GLTFExporter`) | Three.js (MIT) | Rendering, studio IBL, camera controls, GLB binary export |
| `lucide-react` | Lucide (ISC) | Minimal UI iconography |
| Typography (`Archivo`, `DM Sans`, `IBM Plex Mono`) | Google Fonts (SIL OFL) | Loaded via stylesheet in `index.html` |
| Recorded tour video (`public/rc-car-tour-1080p.mp4`) | Original rendered captures + `ffmpeg` synthesized soundtrack (MIT) | 1920×1080, 30 fps, 24.6 s, H.264/AAC stereo, ~1.2 MB |
| Exported 3D model (`forma-1-10-rc-car-teardown.glb`) | Generated client-side via `GLTFExporter` (MIT) | Binary glTF with all 20 named contract nodes, ~3.4 MB (3,537,836 bytes) |

## Honest Engineering Disclaimer

- All dimensions, masses, voltage curves, RPM values, and speed telemetry shown in the simulator are **approximate generic educational ranges** for a 1:10 scale open-wheel kit.
- This model **does not** certify mechanical fitment, electrical wiring correctness, thermal behavior, or LiPo battery safety limits.
- Always verify wiring polarity, fuse/BEC ratings, fastener clearances, and LiPo handling guidelines with a qualified instructor and actual hardware datasheets before energizing physical hardware.
