# Isolated Anatomy Atlas prototype

The product owner accepted Task 15.3A as an isolated technical prototype. It previews full-body Muscular System and Skeletal System together at 100%. Both layers load independently, and either can become usable first. Production approval and real-device benchmarking remain open. The prototype runs separately from Clinora beta. The binaries remain within the [internal license boundary](../../docs/atlas-asset-pipeline.md#license-and-release-boundary).

## Run locally

From the repository root, using Node and npm:

```powershell
npm.cmd --prefix prototypes/atlas ci
npm.cmd --prefix prototypes/atlas run dev
```

Open [http://127.0.0.1:4183/](http://127.0.0.1:4183/). Press **Ctrl+C** in the server terminal to stop it. Run the dev command again to restart. Vite serves only the two files below via their corresponding `/atlas-assets/<filename>` URLs. Missing files can be restored locally and retried from their own layer controls.

| Local baseline under `Clinora-Assets/exports/z-anatomy-1.0/` | Placements | Meshes | Materials | Triangles | Bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| `baseline-muscular/muscular-system.glb` | 447 | 232 | 5 | 3,830,537 | 45,391,460 |
| `baseline/skeletal-system.glb` | 436 | 334 | 4 | 1,888,680 | 31,085,360 |

The combined 72.93 MiB is the size of the local files. It does not measure transfer, GPU memory or frame rate. Body Surface, Muscular Insertions and the other anatomical baselines remain historical assets outside the allowlist. The prior skin transparency experiment and evidence are archived locally in ignored `Clinora-Assets/working/atlas-15-3a-transparency/`.

React and React DOM 19.3.1, TypeScript 7.0.2, and Vite 8.4.2 match the beta toolchain. React Three Fiber 9.8.2 connects its canvas lifecycle to React 19. Three.js 0.188.0 supplies WebGL, GLTFLoader and OrbitControls. The prototype has its own lockfile.

## Directory structure

- `index.html`, `src/main.tsx` and `src/style.css` define the entry and workspace.
- `src/layers.ts` defines the allowed layers. `src/scene.tsx` owns GLB loading, disposal, rendering and camera navigation.
- `vite.config.ts` limits local delivery. `playwright.config.ts` and `tests/viewer.spec.ts` cover the preview in Chrome.

## Viewer

- Drag with the left mouse button or one finger to rotate. Right-drag or move two fingers together to pan. Scroll or pinch to zoom.
- Use **Front**, **Back**, **Left**, and **Right** for anatomical views. Focus the viewport and use arrow keys to pan, **+**/**−** to zoom, and **Home** to reset the camera.
- **Reset camera** preserves layer settings. **Reset viewer** restores both systems at 100% and the front view. **Hide panel** changes only the sidebar. **Focus view** increases space. **Escape** exits it.
- Each layer controls its own visibility, opacity, loading and retry. Unavailable WebGL has a separate recovery action. A 2D model, picking and other systems remain outside this step.

## Asset review

The report review matched all 883 GLB placements to node indices, mesh indices, source memberships and unresolved technical IDs. It found no dedicated reproductive geometry in either payload against the source records, including comparison with the reproductive collections in the visceral export. Confirmed shared anatomy includes pelvic diaphragm and anal sphincter muscles, eye structures (sclera and cornea), and the two fibrous loops for the intermediate digastric tendon present in both assets. The skeletal bundle also includes joint anatomy, ligaments and cartilage. The muscular export used thyroid cartilage during evaluation and did not include that helper as a placement. These findings are technical evidence for the internal preview. Anatomical completeness and learner suitability still need review.

At 100% the original authored materials and transforms are used. Reduced opacity uses normal Three.js material blending and can accumulate where structures overlap. Shared placements remain in both baselines and can affect overlapping views. Review material clarity and the appearance of the head, eyes, and exposed bone under the intended learning conditions before choosing a production presentation. The earlier skin compositor stays outside this viewer.

## Check

```powershell
npm.cmd --prefix prototypes/atlas run build
npm.cmd --prefix prototypes/atlas test
```

Playwright defaults to installed Chrome. Use `ATLAS_TEST_CHANNEL=msedge` for installed Edge or `ATLAS_TEST_SOFTWARE=1` for SwiftShader in Chromium. It reuses or starts the loopback server. Evidence stays under ignored `Clinora-Assets/working/atlas-musculoskeletal-preview/`. Software rendering and viewport emulation help review appearance and controls. Device measurements follow the [benchmark protocol](../../docs/atlas-performance.md).
