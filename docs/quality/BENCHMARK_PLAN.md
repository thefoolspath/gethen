# Benchmark Plan

Last reviewed: 2026-09-08.

Status: Alpha 4 Worker engine-selection gate completed locally; renderer cross-hardware evidence remains open.

## Methodology Requirements

Every benchmark report must include:

- hardware
- operating system
- browser and version
- Node/Rust/runtime version
- dataset shape
- warm-up method
- iteration count
- median
- p75/p95 where relevant
- variability
- memory behavior
- limitations

Use more than one run. Do not rely on arithmetic mean alone.

## Required Benchmark Families

- renderer prototype comparison
- TypeScript reference engine
- TypeScript Worker
- Rust native compute
- Rust/WASM main thread
- Rust/WASM Worker
- Worker transfer formats
- memory disposal

## Decision Gates

- Alpha 4 implements equivalent TypeScript Worker and Rust/WASM Worker candidates with the same columnar schema, algorithms, fixtures, batching, and boundary.
- Select the end-to-end production winner at Alpha 4 exit and keep the other implementation as a parity oracle. If the measured difference is no more than 10%, select Rust.
- Benchmark ingestion, transfer, sort, filter, group, aggregate, and representative formula/pivot kernels. Include boundary, startup, bundle, peak memory, and retained-memory costs rather than compute time alone.
- Canvas should not be accepted unless it materially outperforms virtualized DOM for the alpha budget without blocking accessibility.
- Apply the 1,000,000-row primary gate and the documented 500,000-row fallback/blocking rule from [PERFORMANCE_BUDGET.md](PERFORMANCE_BUDGET.md).

## Alpha 4 Decision

The 1,000,000-row primary workload completed but missed responsiveness/cancellation thresholds. The complete 500,000-row fallback gate passed for TypeScript Worker, which is the selected production engine. Rust/WASM remains an internal oracle. See [../research/findings/2026-09-08-alpha4-engine-selection.md](../research/findings/2026-09-08-alpha4-engine-selection.md).

The local Alpha 5 filter measurement is recorded in [ALPHA_5_FILTER_LOCAL_BENCHMARK.md](ALPHA_5_FILTER_LOCAL_BENCHMARK.md). It is an engine-only A5-04 check and does not replace the A5-06 interaction and memory gates.

The [Alpha 5 Grid Table local measurement](ALPHA_5_GRID_TABLE_LOCAL_BENCHMARK.md) compares read-only and editable modes at 500,000 rows by 50 columns. It records query, interaction, frame, cancellation, and memory evidence. The A5-06 gate remains open because the local run still had tasks above 50 ms and the empty-page frame baseline exceeded the absolute scroll target.

## Verified Alpha 2 Commands

- `node benchmarks/typescript-reference/alpha2-customization-clipboard.mjs`
- `node benchmarks/renderer-prototype/measure-alpha2-customization.mjs`
- `node benchmarks/renderer-prototype/measure-alpha2-frame-trace.mjs`
- `pnpm run bench`

The Alpha 2 frame trace runs three independent Chromium processes per customization scenario and reports median, p75/p95, maxima, top-level long tasks, point-in-time heap movement, environment, dataset, and limitations. See [../research/findings/2026-08-10-alpha2-customization-clipboard.md](../research/findings/2026-08-10-alpha2-customization-clipboard.md).
