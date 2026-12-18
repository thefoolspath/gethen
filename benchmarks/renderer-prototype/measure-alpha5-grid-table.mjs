import os from "node:os";

import { chromium } from "@playwright/test";

import { createStaticServer } from "../../scripts/serve-static.mjs";

const rowCount = 500_000;
const columnCount = 50;
const cancellationOnly = process.argv.includes("--cancellation-only");
const server = createStaticServer(0);
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const address = server.address();
if (!address || typeof address === "string") throw new Error("Alpha 5 benchmark server did not bind.");

const browser = await chromium.launch({
  ...(process.env.GETHEN_BROWSER_CHANNEL === "chrome" ? { channel: "chrome" } : {}),
  args: ["--js-flags=--expose-gc --max-old-space-size=8192", "--enable-precise-memory-info"]
});

try {
  const scenarios = [];
  for (const readOnly of cancellationOnly ? [] : [true, false]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    page.on("console", (message) => {
      if (message.type() === "log" && message.text().startsWith("alpha5-benchmark:")) {
        process.stderr.write(`${readOnly ? "read-only" : "editable"}: ${message.text()}\n`);
      }
    });
    page.setDefaultTimeout(600_000);
    await page.goto(`http://127.0.0.1:${address.port}/benchmarks/renderer-prototype/alpha5-grid-table.html`);
    const baselineFramesMs = await page.evaluate(() => new Promise((resolve) => {
      const values = [];
      let previous;
      function frame(now) {
        if (previous !== undefined) values.push(now - previous);
        previous = now;
        if (values.length < 120) requestAnimationFrame(frame);
        else resolve(values);
      }
      requestAnimationFrame(frame);
    }));
    const result = await page.evaluate(async ({ rowCount, columnCount, readOnly }) => {
      const core = await import("/packages/core/dist/index.js");
      const columns = Array.from({ length: columnCount }, (_, index) => ({
        id: `c${index}`,
        title: `Column ${index}`,
        dataType: index < 5 ? "number" : "text"
      }));
      const fixtureStarted = performance.now();
      const rows = Array.from({ length: rowCount }, (_, rowIndex) => {
        const cells = {};
        for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
          cells[`c${columnIndex}`] = columnIndex < 5
            ? (rowIndex + columnIndex) % 1000
            : `value-${(rowIndex + columnIndex) % 100}`;
        }
        return { id: `r${rowIndex}`, cells };
      });
      const fixtureMs = performance.now() - fixtureStarted;
      globalThis.alpha5BenchmarkRows = rows;
      console.log(`alpha5-benchmark: fixture created in ${fixtureMs.toFixed(0)} ms`);
      globalThis.gc?.();
      const beforeMountHeapBytes = performance.memory?.usedJSHeapSize ?? null;
      const host = document.getElementById("grid-host");
      const renderSamples = [];
      const mountedAt = performance.now();
      let grid = core.mountVirtualDomGrid(host, {
        columns, rows, readOnly, sortingMode: core.GridSortingMode.Multiple,
        filterPresentation: "filter-row", history: readOnly ? false : { maxEntries: 100 },
        statusBar: { totalRowCount: rowCount },
        onRender: ({ renderMs }) => renderSamples.push({ endMs: performance.now(), renderMs })
      });
      const mountMs = performance.now() - mountedAt;
      console.log(`alpha5-benchmark: grid mounted in ${mountMs.toFixed(0)} ms`);
      const mountedHeapBytes = performance.memory?.usedJSHeapSize ?? null;
      if (grid.element.getAttribute("aria-readonly") !== String(readOnly)) {
        throw new Error("Grid mode does not match the scenario.");
      }

      await new Promise((resolve) => setTimeout(resolve, 0));

      const longTasks = [];
      const phases = [];
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) longTasks.push({ startMs: entry.startTime, durationMs: entry.duration });
      });
      observer.observe({ entryTypes: ["longtask"] });

      const queryRuns = [];
      for (let index = 0; index < 4; index += 1) {
        const started = performance.now();
        await grid.setQueryState({
          sort: [{ columnId: "c1", direction: index % 2 === 0 ? "asc" : "desc" }],
          filter: [{ columnId: "c0", operator: "greaterThan", value: 100 }]
        });
        const finished = performance.now();
        phases.push({ name: `query-${index + 1}`, startMs: started, endMs: finished });
        queryRuns.push({ warmup: index === 0, startMs: started, elapsedMs: finished - started });
        console.log(`alpha5-benchmark: query ${index + 1} completed`);
      }
      if (grid.getQueryState().filter.length !== 1) throw new Error("Filter state was lost.");

      const interactionRuns = [];
      grid.element.focus();
      const interactionStarted = performance.now();
      for (let index = 0; index < 20; index += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const started = performance.now();
        grid.element.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        interactionRuns.push(performance.now() - started);
      }
      phases.push({ name: "keyboard", startMs: interactionStarted, endMs: performance.now() });
      const frameIntervals = [];
      const scrollStarted = performance.now();
      await new Promise((resolve) => {
        let last;
        let count = 0;
        function frame(now) {
          if (last !== undefined) frameIntervals.push(now - last);
          last = now;
          grid.element.scrollTop += 96;
          grid.element.dispatchEvent(new Event("scroll"));
          count += 1;
          if (count < 120) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });
      phases.push({ name: "scroll", startMs: scrollStarted, endMs: performance.now() });
      const peakObservedHeapBytes = performance.memory?.usedJSHeapSize ?? null;
      for (const entry of observer.takeRecords()) longTasks.push({ startMs: entry.startTime, durationMs: entry.duration });
      observer.disconnect();
      grid.destroy();
      grid = undefined;
      await new Promise((resolve) => setTimeout(resolve, 0));
      globalThis.gc?.();
      const afterDestroyHeapBytes = performance.memory?.usedJSHeapSize ?? null;
      return {
        readOnly, fixtureMs, mountMs, beforeMountHeapBytes, mountedHeapBytes,
        peakObservedHeapBytes, afterDestroyHeapBytes,
        retainedHeapDeltaBytes: null,
        queryRuns,
        interactionMs: summarize(interactionRuns),
        frameIntervalsMs: summarize(frameIntervals),
        renderSamples: renderSamples.map((sample) => ({
          ...sample,
          phase: phases.find((phase) => sample.endMs >= phase.startMs && sample.endMs < phase.endMs)?.name ?? "between-phases"
        })),
        longTasks: longTasks.map((task) => ({
          ...task,
          phase: phases.find((phase) => task.startMs >= phase.startMs && task.startMs < phase.endMs)?.name ?? "between-phases"
        })),
        longTaskCount: longTasks.filter((task) => task.durationMs > 50).length,
        maxLongTaskMs: Math.max(0, ...longTasks.map((task) => task.durationMs))
      };

      function summarize(values) {
        const sorted = [...values].sort((a, b) => a - b);
        return {
          median: sorted[Math.floor(sorted.length / 2)],
          p75: sorted[Math.ceil(sorted.length * 0.75) - 1],
          p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
          min: sorted[0], max: sorted.at(-1)
        };
      }
    }, { rowCount, columnCount, readOnly });
    result.afterSettledHeapBytes = await page.evaluate(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      globalThis.gc?.();
      return performance.memory?.usedJSHeapSize ?? null;
    });
    result.retainedHeapDeltaBytes = result.beforeMountHeapBytes === null || result.afterSettledHeapBytes === null
      ? null : result.afterSettledHeapBytes - result.beforeMountHeapBytes;
    await page.evaluate(() => { globalThis.alpha5BenchmarkRows = undefined; });
    result.baselineFramesMs = baselineFramesMs;
    scenarios.push(result);
    await context.close();
  }

  const cancellationPage = await browser.newPage();
  cancellationPage.setDefaultTimeout(600_000);
  await cancellationPage.goto(`http://127.0.0.1:${address.port}/benchmarks/renderer-prototype/alpha5-grid-table.html`);
  const cancellation = await cancellationPage.evaluate(async () => {
    const [{ createAlpha4MixedTypeFixture }, core] = await Promise.all([
      import("/benchmarks/engine-bakeoff/alpha4-mixed-type-fixtures.mjs"),
      import("/packages/core/dist/index.js")
    ]);
    const fixture = createAlpha4MixedTypeFixture("fallback");
    const engine = core.createGridWorkerEngine();
    const controller = new AbortController();
    const progress = [];
    let outcome = "resolved";
    let abortedAt;
    const started = performance.now();
    try {
      await engine.shape({
        data: fixture.data,
        definition: core.createGridWorkerShapeDefinition({
          filter: [{ columnId: "number-02", operator: "greaterThan", value: -7_500 }]
        }),
        signal: controller.signal,
        onProgress: ({ stage }) => {
          progress.push(stage);
          if (stage === "accepted") {
            abortedAt = performance.now();
            controller.abort();
          }
        }
      });
    } catch (error) {
      outcome = error instanceof DOMException && error.name === "AbortError" ? "aborted" : String(error);
    } finally {
      engine.destroy();
    }
    const finished = performance.now();
    return {
      outcome,
      requestElapsedMs: finished - started,
      acknowledgementMs: abortedAt === undefined ? null : finished - abortedAt,
      progress
    };
  });
  await cancellationPage.close();

  process.stdout.write(`${JSON.stringify({
    description: "Alpha 5 Grid Table local 500,000-row by 50-column mode comparison",
    environment: {
      os: `${os.platform()} ${os.release()}`,
      cpu: os.cpus()[0]?.model,
      logicalCores: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      node: process.version,
      browser: browser.version()
    },
    method: "One warm-up and three measured query changes per mode; 20 synthetic keyboard events paced one per animation frame and 120 scrolling animation frames. Fixture time is separate from mount and query time.",
    scenarios,
    cancellation,
    limitations: [
      "Local headless browser measurement only; no cross-hardware evidence.",
      "PerformanceObserver long tasks cover query changes and interactions, excluding fixture construction, mount, and teardown.",
      "Retained memory uses exposed GC and point-in-time JS heap readings, not a heap snapshot.",
      "Keyboard dispatch durations measure synchronous handler work, not end-to-end physical input latency.",
      "Long-task phases are assigned by task start time; tasks can overlap phase boundaries and include browser work beyond the measured renderer callback.",
      "Cancellation timing starts at the shape request and aborts on the first accepted progress event."
    ]
  }, null, 2)}\n`);
} finally {
  await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
