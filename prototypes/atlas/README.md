# Isolated Anatomy Atlas prototype

The product owner accepted Tasks 15.3A–15.3C, including selection, highlighting, picking and context-aware camera navigation, for internal technical prototype use. The integration checks complete 15.3 in that scope. The viewer presents seven top-level groups and nine logical display layers using eight physical GLB resources: the six existing assets, an independent Heart asset and one vascular network shared by Arteries and Veins. Muscular System and Skeletal System remain independent entry requests at 100% opacity. Muscular Insertions, Respiratory System, Digestive System and Urinary System (partial) load on explicit activation in the same full-body scene. The checksum-pinned Heart and vascular candidates are approved for internal preview only. Cardiovascular starts off and collapsed; its child groups load only on activation. Coverage is partial. Clinical validation, beta integration and production approval remain open. The binaries remain within the [internal license boundary](../../docs/atlas-asset-pipeline.md#license-and-release-boundary).

## Run locally

From the repository root, using Node and npm:

```powershell
npm.cmd --prefix prototypes/atlas ci
npm.cmd --prefix prototypes/atlas run dev
```

Open [http://127.0.0.1:4183/](http://127.0.0.1:4183/). Press **Ctrl+C** in the server terminal to stop it. Run the dev command again to restart. Vite serves the six baseline files below via their exact `/atlas-assets/<filename>` URLs, plus only the two approved cardiovascular candidate GLBs and the minimal vascular membership response. Missing files can be restored locally and retried from their layer controls.

| Local baseline under `Clinora-Assets/exports/z-anatomy-1.0/` | Placements | Meshes | Materials | Triangles | Bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| `baseline-muscular/muscular-system.glb` | 447 | 232 | 5 | 3,830,537 | 45,391,460 |
| `baseline/skeletal-system.glb` | 436 | 334 | 4 | 1,888,680 | 31,085,360 |
| `baseline-muscular/muscular-insertions.glb` | 441 | 441 | 3 | 623,592 | 10,279,320 |
| `derived-visceral/respiratory-system.glb` | 10 | 10 | 4 | 100,772 | 1,824,576 |
| `derived-visceral/digestive-system.glb` | 31 | 31 | 7 | 606,558 | 13,000,452 |
| `derived-visceral/urinary-system.glb` | 5 | 5 | 2 | 9,504 | 175,936 |

The two default local GLBs total 72.93 MiB. Body Surface, the deferred Nervous System, the parent Cardiovascular baseline and the combined Visceral Systems GLB are outside the allowlist. The partial urinary layer includes both kidneys, both ureters and one bladder. The dedicated reproductive placements and two urethral placements stay outside the viewer. See the [visceral separation audit](../../docs/atlas-inspection.md#task-153b-visceral-separation). The earlier skin transparency experiment remains archived in ignored `Clinora-Assets/working/atlas-15-3a-transparency/`.

The approved internal Cardiovascular candidates are served from `Clinora-Assets/exports/z-anatomy-1.0-cardiovascular-candidate-final/`, without moving them into the six-layer baseline directory:

| Candidate | Logical group | Placements | Triangles | SHA-256 |
| --- | --- | ---: | ---: | --- |
| `heart.glb` | Heart | 19 | 148,219 | `bb08988e3ea09208ce44b97786b7eb1072daad861af05a09deb1a061fe3a0b0c` |
| `vascular-network.glb` | Arteries and Veins | 414 total (283 / 131) | 1,016,570 | `c78b887837944166d12ef4f7d8d4c027bb69574d7f2013b0d98848e6eda2f00d` |

The exact local Vite allowlist exposes these two GLBs and a small, on-demand membership response containing only the vascular node indices for Arteries and Veins. The membership is generated from the checksum-pinned candidate selection mapping; the full mapping, parent cardiovascular baseline, original model and inspection reports are not served. The 9 dedicated reproductive placements, 25 unresolved placements and two aggregate curves (598 splines) remain excluded.

React and React DOM 19.3.1, TypeScript 7.0.2, and Vite 8.4.2 match the beta toolchain. React Three Fiber 9.8.2 connects its canvas lifecycle to React 19. Three.js 0.188.0 supplies WebGL, GLTFLoader and OrbitControls. The prototype has its own lockfile.

## Directory structure

- `index.html`, `src/main.tsx` and `src/style.css` define the entry and workspace.
- `src/layers.ts` defines the six baseline layers, the Cardiovascular child groups and their physical resource revisions. `src/selection.ts` defines revision-pinned technical placement references and prototype selection groups without assigning anatomical identity. `src/scene.tsx` owns GLB loading, runtime placement registration, picking, highlighting, shared-resource disposal, rendering and camera navigation.
- `vite.config.ts` limits local delivery and derives minimal vascular membership from the verified candidate mapping. `playwright.config.ts` and `tests/viewer.spec.ts` cover the preview in Chrome.

## Viewer

- Drag with the left mouse button or one finger to rotate. Right-drag or move two fingers together to pan. Wheel zoom follows the cursor. Pinch zoom works on touch. The default camera fits the whole body inside the canvas. Default framing follows window resizing until the camera is manually adjusted.
- Use **Front**, **Back**, **Left**, and **Right** to turn around the visible selection, the isolated layer or group, or the full body, in that order. The camera retains the current zoom when the target fits and adjusts for its projected shape and the available viewport. Focus the viewport and use arrow keys to pan, **+**/**−** to zoom, and **Home** to reset the camera.
- The switch sits beside each system name. Turning a system off hides its slider. At zero opacity an enabled system stays adjustable. Turning it off and back on restores its last positive opacity.
- Cardiovascular System is a collapsible parent with an accessible Off/On/Mixed state and parent-level Focus, Isolate, coverage information and **Hide all** when mixed. During isolation its state follows the child groups currently presented; **Restore view** returns the saved exploration configuration. Expanding it does not download assets. Its first enable shows all three groups at 100%; hiding an all-on parent saves child visibility and opacity, and turning it back on restores them. A mixed parent switch enables every child; **Hide all** saves the current mixed configuration for later restoration. There is no parent opacity control.
- Heart, Arteries and Veins have independent visibility, opacity, focus, isolate and coverage information. The parent **Focus** frames the combined world-space bounds of cardiovascular children that are currently visible and loaded; it does not enable hidden children. The parent **Isolate** loads Heart and the shared vascular network as needed, leaves the current scene in place until all groups are ready, then shows all three at 100%. Failure keeps the prior view and offers retry or cancel. Parent and child isolation share the original exploration snapshot; **Restore view** restores camera position, target, orientation and layer configuration.
- Arteries and Veins use the same `vascular-network.glb`: the viewer fetches and decodes that physical resource once, filters nodes by the revision-pinned selection mapping, and retains it while either logical group is resident. Turning one group off does not dispose geometry still used by the other.
- **Focus** aims the camera at a loaded system. Opaque foreground layers can still cover the system. **Isolate** can load a disabled system and keeps the previous view during loading or failure. A successful isolation shows the target at 100%. Switching between isolated systems keeps one exploration snapshot. **Restore view** restores the earlier camera and layer settings. Using a visibility switch exits isolation and applies the requested change.
- **Reset camera** frames the active isolation or returns to the default full-body camera without clearing selection. **Reset viewer** exits isolation, clears selection and its camera snapshot, restores the default layers and camera, and cancels pending optional loads. Camera transitions respect reduced motion and stop on camera input without clearing selection or restarting autofocus.
- **Clean view** hides layer controls. The phone bottom sheet opens halfway or expands using the handle or buttons. **Escape** closes open disclosures and sheets before leaving Clean view or isolation. Coverage buttons remain available while Cardiovascular is off or collapsed. Learner-facing Cardiovascular coverage explains that only selected vessels are shown and that the model is for learning, not clinically validated; technical exclusions and provenance remain in this documentation. Respiratory, Digestive and Urinary coverage disclosures describe their known omissions. The urinary layer represents both kidneys, both ureters and the bladder.
- A layer starts downloading on activation. Rapid hide/show changes share one in-flight request. A late completion respects current visibility. A hidden resident asset reappears without downloading or decoding. A zero-opacity layer contributes neither colour nor depth. Failures have per-layer retry. WebGL recovery creates a new canvas and reloads only previously requested layers, preserving visibility and opacity.
- Cardiovascular coverage is partial and source-derived. The unresolved vascular branches and aggregate curves are omitted; anatomical completeness and clinical suitability are not established. The candidate preview is for internal technical review only.
- Each mounted revision owns its decoded scene, geometries, materials and textures. HTTP delivery uses `no-store`. Response bytes are transient, decoded resources stay in the viewer session, and Three.js uploads rendered resources to the GPU. Teardown, including the explicit WebGL recovery path, aborts fetch, disposes owned resources and controls, and disposes results returned after an uncancellable parse. There is no eviction policy or cross-session decoded cache.

## Asset review

The report review matched all 883 GLB placements to node indices, mesh indices, source memberships and unresolved technical IDs. It found no dedicated reproductive geometry in either payload against the source records, including comparison with the reproductive collections in the visceral export. Confirmed shared anatomy includes pelvic diaphragm and anal sphincter muscles, eye structures (sclera and cornea), and the two fibrous loops for the intermediate digastric tendon present in both assets. The skeletal bundle also includes joint anatomy, ligaments and cartilage. The muscular export used thyroid cartilage during evaluation and did not include that helper as a placement. These findings are technical evidence for the internal preview. Anatomical completeness and learner suitability still need review.

The two intermediate digastric tendon loops have matching source identities, world transforms, positions and indices across the entry revisions. Both associations remain in the mappings. Only one copy renders per loop, using the highest active owner opacity. At equal opacity Muscular System wins. The other owner takes over when the first is hidden or reduced. Separate GLBs retain their own geometry ownership. The external anal sphincter pair stays in Muscular System, with its combined visceral association retained in the audit. The eye overlaps involve excluded Body Surface.

At 100% the authored material flags and transforms are used. Intermediate opacity uses normal depth-tested, double-sided Three.js material blending without transparent depth writes. Intersecting geometry and multiple surfaces in a pixel can darken dense regions. See the [transparency findings](../../docs/atlas-performance.md#task-153b-transparency-observations).

The 15.3C prototype accepts mouse and touch selection on currently visible, loaded, non-zero-opacity placements. It prefers opaque intersections. Picking a new target focuses its world-space placement or group bounds while retaining the current viewing direction. Picking it again refocuses it. Disposable per-mesh material clones provide the highlight and restore the original materials when selection clears. Selected arteries and veins use a teal accent to distinguish them from both vessel palettes. Camera movement, presets and Reset camera retain selection. A new target keeps the original camera snapshot, Clear selection and Escape restore it, and an empty click clears selection without moving the camera. If the target is hidden or becomes fully transparent, selection clears without restoring an older pose. Isolation and selection keep independent camera snapshots. Reduced-motion settings apply to autofocus, orientation changes and restoration.

Heart, left/right lung and Liver labels are bound to exact asset and placement-mapping revisions. Every mapped node must be registered under its expected resource and logical layer before the group label/highlight is used; stale or incomplete mappings emit a developer diagnostic and fall back to **Structure selected**. Other hits remain technical placements. Feedback uses approved short group labels or the generic phrase, never raw node names or IDs. None of these placements has an approved anatomical ID; the prototype does not establish clinical correctness or content suitability and does not change the product or beta viewer.

## Check

Round 4 recorded **72/72 Playwright tests passed** in Chrome. The suite verified autofocus, refocus, camera restoration, preset framing, revision fallback, shared resource lifetime, error recovery and responsive desktop and emulated touch interactions. Asset alignment evidence is recorded in the [asset pipeline](../../docs/atlas-asset-pipeline.md#layer-delivery-and-revisions). Device measurements remain part of 15.4–15.5.

```powershell
npm.cmd --prefix prototypes/atlas run build
npm.cmd --prefix prototypes/atlas test
```

Playwright defaults to installed Chrome. Use `ATLAS_TEST_CHANNEL=msedge` for installed Edge or `ATLAS_TEST_SOFTWARE=1` for SwiftShader in Chromium. It reuses or starts the loopback server. Current camera, selection and viewer evidence is written to ignored `Clinora-Assets/working/atlas-15-3c-camera-refinement/`. Earlier evidence remains under `atlas-15-3c-refinement/`, `atlas-15-3b-cardiovascular-ui/`, `atlas-15-3b-visceral/` and `atlas-15-3b/`. Device measurements follow the [benchmark protocol](../../docs/atlas-performance.md).
