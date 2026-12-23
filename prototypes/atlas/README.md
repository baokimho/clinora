# Isolated Anatomy Atlas prototype

The product owner accepted Task 15.3A as an isolated technical prototype. The 15.3B continuation retains Muscular System and Skeletal System as independent entry requests at 100% opacity. Muscular Insertions, Respiratory System, Digestive System and Urinary System (partial) load on explicit activation in the same full-body scene. The owner accepted the six-layer technical baseline. The compact workspace and system interactions await visual review. The prototype runs separately from Clinora beta. The binaries remain within the [internal license boundary](../../docs/atlas-asset-pipeline.md#license-and-release-boundary).

## Run locally

From the repository root, using Node and npm:

```powershell
npm.cmd --prefix prototypes/atlas ci
npm.cmd --prefix prototypes/atlas run dev
```

Open [http://127.0.0.1:4183/](http://127.0.0.1:4183/). Press **Ctrl+C** in the server terminal to stop it. Run the dev command again to restart. Vite serves the six files below via their exact `/atlas-assets/<filename>` URLs. Missing files can be restored locally and retried from their layer controls.

| Local baseline under `Clinora-Assets/exports/z-anatomy-1.0/` | Placements | Meshes | Materials | Triangles | Bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| `baseline-muscular/muscular-system.glb` | 447 | 232 | 5 | 3,830,537 | 45,391,460 |
| `baseline/skeletal-system.glb` | 436 | 334 | 4 | 1,888,680 | 31,085,360 |
| `baseline-muscular/muscular-insertions.glb` | 441 | 441 | 3 | 623,592 | 10,279,320 |
| `derived-visceral/respiratory-system.glb` | 10 | 10 | 4 | 100,772 | 1,824,576 |
| `derived-visceral/digestive-system.glb` | 31 | 31 | 7 | 606,558 | 13,000,452 |
| `derived-visceral/urinary-system.glb` | 5 | 5 | 2 | 9,504 | 175,936 |

The two default local GLBs total 72.93 MiB. Body Surface, the deferred Nervous System, Cardiovascular System and the combined Visceral Systems GLB are outside the allowlist. The partial urinary layer includes both kidneys, both ureters and one bladder. The dedicated reproductive placements and two urethral placements stay outside the viewer. See the [visceral separation audit](../../docs/atlas-inspection.md#task-153b-visceral-separation). The earlier skin transparency experiment remains archived in ignored `Clinora-Assets/working/atlas-15-3a-transparency/`.

React and React DOM 19.3.1, TypeScript 7.0.2, and Vite 8.4.2 match the beta toolchain. React Three Fiber 9.8.2 connects its canvas lifecycle to React 19. Three.js 0.188.0 supplies WebGL, GLTFLoader and OrbitControls. The prototype has its own lockfile.

## Directory structure

- `index.html`, `src/main.tsx` and `src/style.css` define the entry and workspace.
- `src/layers.ts` defines the allowed layers. `src/scene.tsx` owns GLB loading, disposal, rendering and camera navigation.
- `vite.config.ts` limits local delivery. `playwright.config.ts` and `tests/viewer.spec.ts` cover the preview in Chrome.

## Viewer

- Drag with the left mouse button or one finger to rotate. Right-drag or move two fingers together to pan. Wheel zoom follows the cursor. Pinch zoom works on touch. The default camera fits the whole body inside the canvas. Default framing follows window resizing until the camera is manually adjusted.
- Use **Front**, **Back**, **Left**, and **Right** for anatomical views. Focus the viewport and use arrow keys to pan, **+**/**−** to zoom, and **Home** to reset the camera.
- The switch sits beside each system name. Turning a system off hides its slider. At zero opacity an enabled system stays adjustable. Turning it off and back on restores its last positive opacity.
- **Focus** aims the camera at a loaded system. Opaque foreground layers can still cover the system. **Isolate** can load a disabled system and keeps the previous view during loading or failure. A successful isolation shows the target at 100%. Switching between isolated systems keeps one exploration snapshot. **Restore view** restores the earlier camera and layer settings. Using a visibility switch exits isolation and applies the requested change.
- **Reset camera** frames the active isolation or returns to the default full-body camera. **Reset viewer** exits isolation, restores the default layers and camera, and cancels pending optional loads. Camera transitions respect reduced motion and stop on orbit input.
- **Clean view** hides layer controls. The phone bottom sheet opens halfway or expands using the handle or buttons. **Escape** closes open disclosures and sheets before leaving Clean view or isolation. The coverage buttons describe gaps in Respiratory, Digestive and Urinary. The urinary layer represents both kidneys, both ureters and the bladder.
- A layer starts downloading on activation. Rapid hide/show changes share one in-flight request. A late completion respects current visibility. A hidden resident asset reappears without downloading or decoding. A zero-opacity layer contributes neither colour nor depth. Failures have per-layer retry. WebGL recovery creates a new canvas and reloads only previously requested layers, preserving visibility and opacity.
- Each mounted revision owns its decoded scene, geometries, materials and textures. HTTP delivery uses `no-store`. Response bytes are transient, decoded resources stay in the viewer session, and Three.js uploads rendered resources to the GPU. Teardown, including the explicit WebGL recovery path, aborts fetch, disposes owned resources and controls, and disposes results returned after an uncancellable parse. There is no eviction policy or cross-session decoded cache.

## Asset review

The report review matched all 883 GLB placements to node indices, mesh indices, source memberships and unresolved technical IDs. It found no dedicated reproductive geometry in either payload against the source records, including comparison with the reproductive collections in the visceral export. Confirmed shared anatomy includes pelvic diaphragm and anal sphincter muscles, eye structures (sclera and cornea), and the two fibrous loops for the intermediate digastric tendon present in both assets. The skeletal bundle also includes joint anatomy, ligaments and cartilage. The muscular export used thyroid cartilage during evaluation and did not include that helper as a placement. These findings are technical evidence for the internal preview. Anatomical completeness and learner suitability still need review.

The two intermediate digastric tendon loops have matching source identities, world transforms, positions and indices across the entry revisions. Both associations remain in the mappings. Only one copy renders per loop, using the highest active owner opacity. At equal opacity Muscular System wins. The other owner takes over when the first is hidden or reduced. Separate GLBs retain their own geometry ownership. The external anal sphincter pair stays in Muscular System, with its combined visceral association retained in the audit. The eye overlaps involve excluded Body Surface.

At 100% the authored material flags and transforms are used. Intermediate opacity uses normal depth-tested, double-sided Three.js material blending without transparent depth writes. Intersecting geometry and multiple surfaces in a pixel can darken dense regions. See the [transparency findings](../../docs/atlas-performance.md#task-153b-transparency-observations). Placement picking and highlight eligibility are work for 15.3C.

## Check

```powershell
npm.cmd --prefix prototypes/atlas run build
npm.cmd --prefix prototypes/atlas test
```

Playwright defaults to installed Chrome. Use `ATLAS_TEST_CHANNEL=msedge` for installed Edge or `ATLAS_TEST_SOFTWARE=1` for SwiftShader in Chromium. It reuses or starts the loopback server. UX screenshots and test results stay under ignored `Clinora-Assets/working/atlas-15-3b-ux/`. Earlier asset and viewer evidence remains under `atlas-15-3b-visceral/` and `atlas-15-3b/`. Device measurements follow the [benchmark protocol](../../docs/atlas-performance.md).
