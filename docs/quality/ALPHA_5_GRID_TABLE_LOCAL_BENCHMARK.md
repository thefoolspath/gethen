# Alpha 5 Grid Table local capacity measurement

Date: 2026-12-18. Run `node benchmarks/renderer-prototype/measure-alpha5-grid-table.mjs` after `pnpm run build`; set `GETHEN_BROWSER_CHANNEL=chrome` to use installed Chrome. The fixture has 500,000 rows and 50 columns. The mounted grid queries one numeric filter and one numeric sort through the production TypeScript Worker. Both read-only and editable modes are measured independently.

## Environment and method

| Item | Local setup |
| --- | --- |
| Hardware | Intel Core i5-12500H, 16 logical cores, 16 GB RAM |
| OS | Windows 10.0.26300 |
| Runtime and browser | Node 24.4.1, Chrome 158.0.8127.108 |
| Query runs | One warm-up and three measured changes per mode; fixture construction excluded |
| Interaction and scroll | 20 dispatched ArrowRight events, 120 scrolling animation frames, and 120 empty-page baseline frames per mode |
| Memory | Chrome JS heap before mount, observed peak, and a separate post-destroy GC reading while retaining the original fixture |
| Cancellation | Separate 500,000 × 50 mixed-type Worker fixture; abort when `accepted` progress arrives |

The fixture uses five numeric and 45 text columns. It creates unique row IDs and values deterministically. The query result is checked for retained filter state; the browser suite checks visible sorting, filtering, and row identity. The renderer prepares only query columns for Worker transfer, while the mounted grid retains all 50 columns.

## Measurements

| Metric | Read-only | Editable |
| --- | ---: | ---: |
| Fixture construction | 3,234 ms | 3,454 ms |
| Mount | 3,248 ms | 3,470 ms |
| Measured query times | 1,990 / 1,998 / 2,010 ms | 1,947 / 1,964 / 2,015 ms |
| Query median; p75/p95; range | 1,998 ms; 2,010/2,010 ms; 20 ms | 1,964 ms; 2,015/2,015 ms; 68 ms |
| Dispatched key handler median; p75/p95 | 6.1 ms; 6.7/9.6 ms | 8.8 ms; 11.1/12.3 ms |
| Empty-page frame median | 17.8 ms | 17.8 ms |
| Grid scroll frame median; p75/p95 | 17.7 ms; 18.0/18.7 ms | 17.8 ms; 18.0/20.7 ms |
| Tasks over 50 ms; maximum | 2; 145 ms | 1; 196 ms |
| Observed peak JS heap | 1,515 MB | 1,511 MB |
| Post-destroy retained heap above fixture | 0.54 MB | 0.55 MB |

The Worker cancellation attempt ended with `AbortError`. Acknowledgement after `abort()` was 0.2 ms; total time from request start was 54 ms. These are separate timings. The cancellation-only run uses `--cancellation-only` and writes the same result format.

## Gate status and limits

The implementation and local capacity query complete in both modes. The 500,000-row interaction/performance gate is **open**: the read-only run recorded two tasks above 50 ms, and the editable run recorded one. The absolute 16.7 ms scroll-frame median target cannot be established on this machine because the empty-page baseline was already 17.8 ms. Dispatched keyboard events measure synchronous handler work, not physical input-to-paint latency. The memory values are Chrome point-in-time JS heap readings after exposed GC, not heap snapshots. This is one local headless Chrome run, not cross-hardware release evidence. A5-06 remains open until a suitable environment and the remaining interaction/long-task evidence satisfy the accepted gate or the maintainer explicitly changes that gate.

## Follow-up diagnostic, 2026-12-18

The benchmark now records the phase in which each long task starts and the renderer callback duration. It also dispatches the 20 synthetic keyboard events one per animation frame. The previous unpaced loop combined all 20 events into one browser task, so its long-task maximum cannot identify a single slow key interaction. The follow-up uses the same 500,000 × 50 fixture, one warm-up, three query runs, 120 scroll frames, and installed Chrome; the original table remains the first-run record.

| Follow-up metric | Read-only | Editable |
| --- | ---: | ---: |
| Query median, three measured runs | 2,464 ms | 2,310 ms |
| Paced synthetic key handler p95 | 15.4 ms | 15.8 ms |
| Empty-page / grid scroll median frame interval | 16.7 / 49.9 ms | 16.7 / 33.4 ms |
| Long tasks above 50 ms, query / keyboard / scroll | 5 / 3 / 42 | 2 / 4 / 14 |
| Median renderer callback during scroll | 17.7 ms | 14.0 ms |
| Retained JS heap above fixture after destroy | 0.53 MB | 0.56 MB |

The read-only measured query runs were 3,650 / 2,464 / 2,398 ms; editable runs were 2,326 / 2,305 / 2,310 ms. The read-only scroll result varied sharply from the earlier run, and the renderer callback accounts for only part of many long tasks. These observations do not establish whether the remaining time is style/layout, GC, system contention, or another browser activity. Phase labels use task start time and can overlap phase boundaries. Both modes still fail the current scroll and long-task gates in this follow-up. No other machine or CI environment is currently available to confirm an absolute frame target independently.

A second independent process with the paced method produced read-only/editable query medians of 2,216/2,153 ms, key-handler p95 of 8.1/7.9 ms, empty-page medians of 17.7/17.9 ms, and grid-scroll medians of 17.7/17.7 ms. It recorded 3/2 tasks above 50 ms, all during query phases; median renderer callbacks during scroll were 8.0/8.4 ms. The large difference between these two paced runs prevents attributing the first run's slow scroll to a stable renderer defect. The second run's empty-page baseline itself exceeds the absolute 16.7 ms target. The A5-06 gate remains open; further performance code changes need a reproducible trace, and the absolute frame gate needs a suitable measurement environment or an explicit maintainer decision.
