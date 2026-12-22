# Atlas performance protocol

Task 15.4 instruments the isolated full-body viewer. Task 15.5 compares configurations on real devices. Results inform supported layer combinations, asset packaging, and fallback at Task 1G. Learner research and review use the separate [pilot protocol](../PILOT-REVIEW.md).

Task 15.2A measured baseline file sizes of **10,075,792 bytes** for Body Surface and **31,085,360 bytes** for Skeletal System. These are local export sizes. Browser transfer and production performance remain unmeasured.

## Device and scenario matrix

| Device | Required record |
| --- | --- |
| MSI GF63 Thin 11UC laptop | Actual CPU, GPU, RAM, OS, browser and version, and power mode. |
| Representative mainstream smartphone | Actual model, hardware, OS, browser and version, and power or thermal conditions. |
| Lower-performance smartphone | Same record, with reason for its device tier. |

Run each configuration at least three times on each device and retain every run. Emulation can supplement real-device results. Run baseline and optimized variants under matched conditions when optimization is evaluated.

| Scenario | Procedure |
| --- | --- |
| A. Initial Atlas entry | Request full-body Body Surface and necessary shared dependencies only. For cold and warm entry separately, record transfer, time to first rendered Body Surface frame, time to first successful camera interaction, and time to first successful anatomical target selection with visible highlight. |
| B. Incremental activation | Request a named layer while rotating or selecting in the current scene. Record additional bytes, decode and measurable GPU preparation time, time to visible and selectable, and the impact on ongoing input and frame time. |
| C. Repeated activation | Disable and re-enable a resident layer, then re-enable an evicted layer. Distinguish browser cache hits, retained binary data, and decoded memory reuse. Check for duplicate requests for the same asset revision. |
| D. Multiple simultaneous layers | Exercise Body Surface plus skeleton, Body Surface plus muscles, skeleton plus muscles, and multiple anatomical systems where available. Enable every available layer as a stress case. Record the actual combination. |
| E. Transparency and selection | Compare opaque and transparent rendering. Check depth ordering and artifacts where transparent geometry overlaps. Pick through the reference surface, select the surface explicitly, and check visibility, isolation, and independent highlights on shared materials. |
| F. Resource lifecycle | Exercise repeat and rapid toggles, failures and retry, exit during download, decode or GPU preparation, and five viewer open/close cycles. Track memory growth, abandoned resources, listeners, and render loops. |
| G. Network verification | Record requests by route and asset revision. Check that unrelated routes request no anatomical GLBs, default entry requests only surface geometry and required dependencies, unrequested layers stay unloaded, and mappings match loaded revisions. |
| Close-up inspection | Use a recorded camera path and target set. Pan, zoom, and select at close range. |

Record the build and asset revisions, browser, viewport, device pixel ratio, quality settings, camera path, network conditions, and cache state. Use an empty relevant browser cache for cold runs and confirm reusable entries for warm runs. Set thresholds before measurement by device tier and scenario. Treat initial open and incremental layer loads separately. A configuration’s acceptance depends on alignment and correct selection as well as speed.

## Measurements

| Metric | Definition |
| --- | --- |
| Asset size and actual network transfer | File bytes per asset and configuration, plus actual response transfer bytes and cache hits from browser network instrumentation. Record the accounting method for headers and cached or unavailable entries. |
| Initial entry timing | Measure milliseconds from viewer entry to each milestone independently. Record the first rendered Body Surface frame, the first successful camera interaction, and the first successful selection of an intended anatomical target with a visible highlight. Full interaction readiness is reached when both camera interaction and intended target selection are available. Use the later of the two interaction times. Record cold and warm entry separately. |
| Incremental timing | Milliseconds from layer request to first visible frame and to first correct selection. Record decode duration and GPU preparation time separately where measurable. Compare existing interaction and frame time before and during the load. |
| FPS and frame-time distribution | Collect frame timestamps over the recorded interaction window. Log the window, FPS, and frame-time distribution with median and upper-percentile values. |
| Triangles and draw calls | Record renderer counters per frame for the common camera and scenario, with assets and visibility documented. |
| Selection latency | Elapsed milliseconds from a select input to the first frame showing the correct highlight. Log input mode and target. |
| Memory and cleanup | Record measurable memory and resource counts at defined checkpoints, including after closing. Check cancellation of pending loads and disposal of viewer-owned resources. State which memory the measurement covers. |

Use N/A with a reason for unavailable measurements. Record failed configurations and observed limits. A device can qualify for one approved layer combination even if a heavier combination needs fallback. Keep the source geometry counts as context and the [export baseline](atlas-asset-pipeline.md#export-and-reimport-checks) as the comparison for optimization. The former 4 MiB single-leg proposal is retired for full-body evaluation. No replacement budget or benchmark outcome is recorded.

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
