# Atlas performance protocol

Task 15.4 instruments the isolated full-body viewer. Task 15.5 compares configurations on real devices. Results inform supported layer combinations, asset packaging, and fallback at Task 1G. Learner research and review use the separate [pilot protocol](../PILOT-REVIEW.md).

Historical Body Surface measured 10,075,792 bytes. Muscular and skeletal baselines total **76,476,820 bytes (72.93 MiB)** and **5,719,217 placed triangles**. These are local counts. Measure browser transfer, startup and GPU memory independently.

## Device and scenario matrix

| Device | Required record |
| --- | --- |
| MSI GF63 Thin 11UC laptop | Actual CPU, GPU, RAM, OS, browser and version, and power mode. |
| Tablet | Actual device, GPU, RAM, OS, browser and power mode. Check both orientations. |
| Representative mainstream smartphone | Actual model, hardware, OS, browser and version, and power or thermal conditions. |
| Lower-performance smartphone | Same record, with reason for its device tier. |

Run each configuration at least three times on each device and retain every run. Emulation can supplement real-device results. Run baseline and optimized variants under matched conditions when optimization is evaluated.

| Scenario | Procedure |
| --- | --- |
| A. Initial Atlas entry | Compare muscles alone, skeleton alone, the pair, and the pair with individually justified supporting geometry. On cold and warm entry, record transfer, first visible geometry, complete configuration, camera readiness and first correct selection. |
| B. Incremental activation | Request a named layer while rotating or selecting in the current scene. Record additional bytes, decode and measurable GPU preparation time, time to visible and selectable, and the impact on ongoing input and frame time. |
| C. Repeated activation | Disable and re-enable a resident layer, then re-enable an evicted layer. Distinguish browser cache hits, retained binary data, and decoded memory reuse. Check for duplicate requests for the same asset revision. |
| D. Multiple simultaneous layers | Compare incremental activation and all eligible Full Body systems. Record exact layers and opacity settings. |
| E. Transparency and selection | Compare opacity settings and check sorting, overlaps and shared placements during rotation. Test eligibility, selection across layers, isolation and independent highlights. |
| F. Resource lifecycle | Exercise repeat and rapid toggles, failures and retry, exit during download, decode or GPU preparation, and five viewer open/close cycles. Track memory growth, abandoned resources, listeners, and render loops. |
| G. Network verification | Verify no anatomical downloads on unrelated routes. Confirm that Full Body entry requests only approved assets and dependencies. Independently verify payload membership. A future dedicated reproductive payload needs deliberate entry. |
| Close-up inspection | Use a recorded camera path to inspect the head, eyes, skull, jaw, fingers, toes, pelvis and perineum for gaps, duplicates, unexpected structures, alignment and material clarity. |

Record the build and asset revisions, browser, viewport, device pixel ratio, quality settings, camera path, network conditions, and cache state. Use an empty relevant browser cache for cold runs and confirm reusable entries for warm runs. Set thresholds before measurement by device tier and scenario. Treat initial open and incremental layer loads separately. A configuration’s acceptance depends on alignment and correct selection as well as speed.

## Measurements

| Metric | Definition |
| --- | --- |
| Asset size and actual network transfer | File bytes per asset and configuration, plus actual response transfer bytes and cache hits from browser network instrumentation. Record the accounting method for headers and cached or unavailable entries. |
| Initial entry timing | Measure first visible geometry, complete configuration, first camera action and first correct highlight separately. Record cold and warm entry separately. |
| Incremental timing | Milliseconds from layer request to first visible frame and to first correct selection. Record decode duration and GPU preparation time separately where measurable. Compare existing interaction and frame time before and during the load. |
| FPS and frame-time distribution | Collect frame timestamps over the recorded interaction window. Log the window, FPS, and frame-time distribution with median and upper-percentile values. |
| Triangles and draw calls | Record renderer counters per frame for the common camera and scenario, with assets and visibility documented. |
| Selection latency | Elapsed milliseconds from a select input to the first frame showing the correct highlight. Log input mode and target. |
| Memory and cleanup | Record measurable memory and resource counts at defined checkpoints, including after closing. Check cancellation of pending loads and disposal of viewer-owned resources. State which memory the measurement covers. |

Use N/A with a reason for unavailable measurements. Record failed configurations and observed limits. A device can qualify for one approved layer combination even if a heavier combination needs fallback. Keep the source geometry counts as context and the [export baseline](atlas-asset-pipeline.md#export-and-reimport-checks) as the comparison for optimization. The former 4 MiB single-leg proposal is retired for full-body evaluation. No replacement budget or benchmark outcome is recorded.

## Task 15.3B transparency observations

An Edge WebGL 2 comparison on Intel UHD via ANGLE/D3D11 used the same front and neck views with Nervous System at 100%, Muscular System at 15% and Skeletal System at 30%. Forcing front faces only at reduced opacity made the abdomen and neck lighter, but uneven density persisted. Back faces contributed to the effect. Multiple distinct front faces still blend, and transparent objects are sorted at object granularity. With identical alpha and colour, five 15% fragments accumulate to about 56% opacity before other occlusion is considered. Depth testing preserves occlusion by opaque geometry. Transparent materials disable depth writes so intersecting surfaces can still contribute.

The prototype retains authored double-sided materials. Opaque layers can obscure structures behind them, and low-opacity overlays still vary in density around the abdomen and neck. A per-layer compositor could enforce one layer-level alpha, but would need a depth strategy for interleaved systems and extra render targets or passes. Evaluate that trade-off only if learning or device evidence warrants it. The browser comparison and screenshots are visual evidence, and device frame time, GPU memory and transfer remain for the benchmark steps.

Desktop, tablet and narrow-phone screenshots show the default feet above the camera controls. The phone drawer scrolls independently. The insertion patches visually align with skeletal landmarks in the inspected views. The nervous-only rendering exposes source asymmetry and thin geometry. The four-layer opaque view obscures much of the nerve geometry, while transparent reference layers reveal more. Approved combinations and close-ups are in `Clinora-Assets/working/atlas-15-3b/review-rendering.png`; the opacity comparison and layout review are in `review-opacity-layout.png` in the same directory.


## Task 15.3B visceral visual review

The local Edge ANGLE/D3D11 captures show the internal systems centered in their existing body positions. In isolation, the lungs sit in the rib cage, the liver and stomach occupy the upper abdomen, and the kidneys are clearer from the back. Dark original organ colours and opaque lung lobes can obscure underlying structures. The airway between the epiglottis and trachea and several digestive transition regions have source coverage gaps. At 15% muscular opacity, layered surfaces still darken the neck and abdomen. A 10% muscular and 20% skeletal reference view leaves more of the internal systems visible. The prototype keeps manual opacity and the existing translucent depth behaviour.

The comparison, close-ups and responsive captures are in `Clinora-Assets/working/atlas-15-3b-visceral/`, including `review-combinations.png` and `review-details-layout.png`. These views show technical placement and appearance. Real-device timing, memory and bandwidth measurements remain for 15.4–15.5.

## Blank result templates

| Build / asset / variant | Device / OS / browser | Viewport / quality / network | Scenario / layers / camera path | Predeclared metrics, thresholds and decision rule |
| --- | --- | --- | --- | --- |
| | | | | |

| Configuration | Run / cache and residency state | File / initial or incremental transfer bytes | Entry or activation milestone timings | FPS / frame-time distribution | Triangles / draws | Selection ms | Memory / cleanup | Geometry and selection correctness / N/A reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | 1 | | | | | | | |
| | 2 | | | | | | | |
| | 3 | | | | | | | |

For cleanup runs, add one line per cycle with memory and resource counts before open and after close, and any active loads, listeners, or render loops.

| Device / scenario | Baseline vs. optimized result | Decision and evidence | Follow-up or fallback |
| --- | --- | --- | --- |
| | | | |

Demand-driven loading is approved. Use measured bottlenecks to evaluate its packaging and cache policy, LOD, Meshopt, Draco, KTX2, frustum culling, draw-call optimization, adaptive rendering quality, or changes to resource disposal. Rerun the same scenario after a change. Record which combinations can be enabled, need reduced load or 2D fallback, or need more evidence.
