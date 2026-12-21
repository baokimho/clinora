# Atlas performance protocol

Task 15.4 instruments the isolated full-body viewer. Task 15.5 compares configurations on real devices. Results inform supported layer combinations, asset packaging, and fallback at Task 1G. Learner research and review use the separate [pilot protocol](../PILOT-REVIEW.md).

## Device and scenario matrix

| Device | Required record |
| --- | --- |
| MSI GF63 Thin 11UC laptop | Actual CPU, GPU, RAM, OS, browser and version, and power mode. |
| Representative mainstream smartphone | Actual model, hardware, OS, browser and version, and power or thermal conditions. |
| Lower-performance smartphone | Same record, with reason for its device tier. |

Run each configuration at least three times on each device and retain every run. Emulation can supplement real-device results. Run baseline and optimized variants under matched conditions when optimization is evaluated.

| Scenario | Procedure |
| --- | --- |
| One full-body layer | Load, rotate, and select in a named layer. Record cold and warm runs. |
| Multiple simultaneous layers | Load a named combination, measure incremental layer loading, then select visible targets. |
| All available layers | Enable every exported layer available in the build and record the actual combination. |
| Close-up inspection | Use a recorded camera path and target set. Pan, zoom, and select at close range. |
| Repeated layer toggles | Repeat a fixed sequence and count. Record growth in resources and the correctness of selection. |
| Five viewer open/close cycles | Measure before the first open and after each close. Check late loads, resource release, listeners, and render loops. |

Record the build and asset revisions, browser, viewport, device pixel ratio, quality settings, camera path, network conditions, and cache state. Use an empty relevant browser cache for cold runs and confirm reusable entries for warm runs. Set thresholds before measurement by device tier and scenario. Treat initial open and incremental layer loads separately. A configuration’s acceptance depends on alignment and correct selection as well as speed.

## Measurements

| Metric | Definition |
| --- | --- |
| Asset size and actual network transfer | File bytes per asset and configuration, plus actual response transfer bytes and cache hits from browser network instrumentation. Record the accounting method for headers and cached or unavailable entries. |
| Cold and warm load | Elapsed milliseconds from opening the viewer or requesting a layer to the first rendered frame with the requested geometry, reported by cache state. |
| Time to interactive | Elapsed milliseconds from the same start until camera input works and a known target can be selected and visibly highlighted. |
| FPS and frame-time distribution | Collect frame timestamps over the recorded interaction window. Log the window, FPS, and frame-time distribution with median and upper-percentile values. |
| Triangles and draw calls | Record renderer counters per frame for the common camera and scenario, with assets and visibility documented. |
| Selection latency | Elapsed milliseconds from a select input to the first frame showing the correct highlight. Log input mode and target. |
| Memory and cleanup | Record measurable memory and resource counts at defined checkpoints, including after closing. Check cancellation of pending loads and disposal of viewer-owned resources. State which memory the measurement covers. |

Use N/A with a reason for unavailable measurements. Record failed configurations and observed limits. A device can qualify for one approved layer combination even if a heavier combination needs fallback. Keep the source geometry counts as context and the [export baseline](atlas-asset-pipeline.md#export-and-reimport-checks) as the comparison for optimization. The former 4 MiB single-leg proposal is retired for full-body evaluation. No replacement budget or benchmark outcome is recorded.

## Blank result templates

| Build / asset / variant | Device / OS / browser | Viewport / quality / network | Scenario / layers / camera path | Predeclared metrics, thresholds and decision rule |
| --- | --- | --- | --- | --- |
| | | | | |

| Configuration | Run / cache state | Asset and transfer bytes | Load / interactive ms | FPS / frame-time distribution | Triangles / draws | Selection ms | Memory / cleanup | Geometry and selection correctness / N/A reason |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | 1 | | | | | | | |
| | 2 | | | | | | | |
| | 3 | | | | | | | |

For cleanup runs, add one line per cycle with memory and resource counts before open and after close, and any active loads, listeners, or render loops.

| Device / scenario | Baseline vs. optimized result | Decision and evidence | Follow-up or fallback |
| --- | --- | --- | --- |
| | | | |

Use measured bottlenecks to decide whether to evaluate lazy loading, LOD, Meshopt, Draco, KTX2, browser caching, frustum culling, draw-call optimization, adaptive rendering quality, or changes to resource disposal. Rerun the same scenario after a change. Record which combinations can be enabled, need reduced load or 2D fallback, or need more evidence.
