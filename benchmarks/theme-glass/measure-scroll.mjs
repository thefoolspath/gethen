import { chromium } from "@playwright/test";
import { createStaticServer } from "../../scripts/serve-static.mjs";

const server = createStaticServer(0);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("Static server did not start.");
const browser = await chromium.launch({ channel: "chrome" });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://127.0.0.1:${address.port}/apps/core-demo/`);
  const result = await page.evaluate(async () => {
    const { mountVirtualDomGrid, gethenLightTheme, gethenGlassLightTheme } =
      await import("@thefoolspath/gethen-core");
    const columns = Array.from({ length: 20 }, (_, index) =>
      ({ id: `c${index}`, title: `Column ${index}`, dataType: "text", width: 120 }));
    const rows = Array.from({ length: 10_000 }, (_, index) => ({
      id: `row-${index}`,
      cells: Object.fromEntries(columns.map((column) => [column.id, `Value ${index}`]))
    }));
    const samples = {};
    for (const [name, theme] of [["Default Light", gethenLightTheme], ["Glass Light", gethenGlassLightTheme]]) {
      const host = document.createElement("div");
      host.style.cssText = "position:fixed;top:0;left:0;width:900px;height:500px;z-index:1000";
      document.body.append(host);
      const renderTimes = [];
      const grid = mountVirtualDomGrid(host, {
        columns, rows, theme,
        onRender: ({ renderMs }) => renderTimes.push(renderMs)
      });
      const gridElement = host.querySelector('[role="grid"]');
      const frameTimes = [];
      for (let step = 1; step <= 12; step++) {
        const start = performance.now();
        gridElement.scrollTop = step * 1300;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        frameTimes.push(performance.now() - start);
      }
      grid.destroy();
      host.remove();
      const median = (values) => {
        const sorted = [...values].sort((a, b) => a - b);
        return sorted[Math.floor(sorted.length / 2)];
      };
      samples[name] = {
        medianTwoFrameScrollMs: median(frameTimes),
        medianRenderMs: median(renderTimes.slice(1)),
        renderedSamples: renderTimes.length
      };
    }
    return samples;
  });
  console.log(JSON.stringify({ workload: "10,000 rows x 20 columns; 12 scroll steps; local Chrome", result }, null, 2));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
