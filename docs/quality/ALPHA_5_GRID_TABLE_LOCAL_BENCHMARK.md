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
