import { chromium } from "playwright";
import WebSocket from "ws";
import fs from "node:fs";
const url = process.env.URL_GAME || "http://localhost:5173",
  label = process.argv[2] || "after";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const results = {},
  clients = [];
async function page() {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", console.error);
  await p.route("**/src/game/scene.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()) + "\nwindow.info=renderer.info.render;",
    });
  });
  await p.addInitScript(() => {
    window.count = { input: 0, snap: 0, bytes: 0 };
    const WS = WebSocket;
    window.WebSocket = class extends WS {
      constructor(...args) {
        super(...args);
        if (this.url.endsWith("/game"))
          this.addEventListener("message", (e) => {
            if (!e.data.includes('"pong"')) {
              count.snap++;
              count.bytes += e.data.length;
            }
          });
      }
      send(data) {
        if (data.includes('"input"')) count.input++;
        super.send(data);
      }
    };
  });
  await p.goto(url);
  await p.locator("article").first().waitFor();
  return p;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
async function measure(p, name, duration) {
  const result = await p.evaluate(async (duration) => {
    const start = performance.now(),
      initial = { ...count },
      dt = [];
    let last = start,
      calls = 0,
      n = 0;
    const mouse = setInterval(() => {
      for (let i = 0; i < 4; i++)
        window.dispatchEvent(
          new MouseEvent("mousemove", {
            buttons: 1,
            movementX: ++n % 8 < 4 ? 1 : -1,
          }),
        );
    }, 16);
    while (last - start < duration) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      dt.push(now - last);
      last = now;
      calls += info.calls;
    }
    clearInterval(mouse);
    const rate = (v) => +((v * 1000) / (last - start)).toFixed(1);
    return {
      fps: rate(dt.length),
      p95: Math.round(dt.sort((a, b) => a - b)[Math.floor(dt.length * 0.95)]),
      calls: Math.round(calls / dt.length),
      input: rate(count.input - initial.input),
      snap: rate(count.snap - initial.snap),
      bytes: rate(count.bytes - initial.bytes),
    };
  }, duration);
  console.log(name, result);
  results[name] = result;
  await p.screenshot({ path: "qa-screenshots/" + label + "-" + name + ".png" });
}
try {
  const a = await page();
  results.gpu = await a.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    return gl.getParameter(
      gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
    );
  });
  console.log(results.gpu);
  await click(a, "Solo Debug");
  await a.getByText("Bot tập đánh").waitFor();
  await a.locator("article button").first().click();
  await click(a, "Sẵn sàng");
  await click(a, "Bắt đầu");
  await a.locator("aside").waitFor();
  await a.waitForTimeout(1300);
  await measure(a, "solo", 4000);
  await a.keyboard.press("t");
  await a.locator("#blind").waitFor();
  await measure(a, "blind", 1900);
  await a.locator("#blind").waitFor({ state: "hidden" });
  await click(a, "Phòng chờ");
  await click(a, "2v2");
  await a.getByText(/Miệng/).first().waitFor();
  const b = await page();
  for (const [t, p] of [a, b].entries()) {
    await p.locator("article").nth(t).locator("button").first().click();
    await click(p, "Sẵn sàng");
    const w = new WebSocket(url.replace("http", "ws") + "/game");
    clients.push(w);
    await new Promise((r) => w.once("open", r));
    w.send(JSON.stringify({ action: "join", t, r: 1 }));
    w.send('{"action":"ready"}');
  }
  await click(a, "Bắt đầu");
  await b.locator("aside").waitFor();
  await a.bringToFront();
  await a.waitForTimeout(1200);
  await measure(a, "duo", 4000);
  fs.writeFileSync(
    "qa-screenshots/" + label + ".json",
    JSON.stringify(results, null, 2),
  );
} finally {
  clients.forEach((w) => w.close());
  await browser.close();
}
