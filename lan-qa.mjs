import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const url = process.env.URL_GAME || "http://localhost:5173";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--enable-unsafe-swiftshader",
  ],
});
const pages = [],
  errors = [],
  out = {},
  before = process.argv.includes("--before"),
  prefix = before ? "lan-before" : "lan-after";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function open() {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.route("**/src/game/scene.ts*", async (route) => {
    const response = await route.fetch();
    const body =
      (await response.text())
        .replace(
          "export function draw(g, t) {",
          "export function draw(g, t) {const cpuStart=performance.now();",
        )
        .replace(
          "renderer.render(world, camera);",
          "renderer.render(world, camera); if(window.measuring){window.total+=performance.now()-cpuStart;window.measuredFrames++;window.peak=Math.max(window.peak,renderer.info.render.calls)}",
        ) +
      '\nwindow.R=renderer;window.actorsReady=()=>actorsRoots.every((r,i)=>r.getObjectByName(i?"character_red":"character_blue"))';
    await route.fulfill({ response, body });
  });
  await p.goto(url);
  await p.waitForFunction(() => window.actorsReady?.());
  pages.push(p);
  return p;
}
async function measure(key) {
  await sleep(1800);
  const list = await Promise.all(
    pages.map((p) =>
      p.evaluate(async () => {
        window.total = window.measuredFrames = window.peak = 0;
        window.measuring = true;
        const start = performance.now();
        await new Promise((r) => setTimeout(r, 4500));
        window.measuring = false;
        const ms = performance.now() - start;
        return {
          fps: +((framesCount() * 1000) / ms).toFixed(1),
          cpu: +(total / framesCount()).toFixed(2),
          calls: peak,
          textures: R.info.memory.textures,
          programs: R.info.programs.length,
          triangles: R.info.render.triangles,
          canvas: [R.domElement.width, R.domElement.height],
          f3: document.querySelector("#perf").textContent,
        };
        function framesCount() {
          return window.measuredFrames;
        }
      }),
    ),
  );
  out[key] = list;
  console.log(
    key,
    list.map(({ f3, ...rest }) => rest),
  );
  writeFileSync(
    "qa-screenshots/" + prefix + ".json",
    JSON.stringify(out, null, 2),
  );
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const join = async (p, t, r) => {
  await p.locator("article").nth(t).locator("button").nth(r).click();
  await click(p, "Sẵn sàng");
};
try {
  const a = await open();
  await click(a, "Solo Debug");
  await a.getByText("Bot tập đánh").waitFor();
  await join(a, 0, 0);
  await click(a, "Bắt đầu");
  await a.locator("aside").waitFor();
  await measure("solo");
  await a.screenshot({ path: "qa-screenshots/" + prefix + "-arena.png" });
  if (!before) {
    const look = async (x, y) => {
      await a.evaluate(
        ([movementX, movementY]) =>
          window.dispatchEvent(
            new MouseEvent("mousemove", { movementX, movementY, buttons: 1 }),
          ),
        [x, y],
      );
      await sleep(350);
    };
    await look(-185, -93);
    await a.screenshot({ path: "qa-screenshots/arena-sunset.png" });
    await look(185, 255);
    await a.screenshot({ path: "qa-screenshots/arena-props.png" });
    await look(0, -162);
    await a.locator("#quality").click();
    await measure("soloLight");
    await a.locator("#quality").click();
  }
  await click(a, "Phòng chờ");
  await click(a, "3v3");
  await a
    .getByText(/^Miệng •/)
    .first()
    .waitFor();
  for (let i = 0; i < 6; i++)
    await join(i ? await open() : a, Math.floor(i / 3), i % 3);
  await click(a, "Bắt đầu");
  await pages[5].locator("aside").waitFor();
  await pages[2].keyboard.down("w");
  await sleep(600);
  await pages[2].keyboard.up("w");
  await measure("six");
  if (!before) {
    await Promise.all(pages.map((p) => p.locator("#quality").click()));
    await measure("sixLight");
  }
  assert.deepEqual(errors, []);
} finally {
  console.log(errors.slice(0, 2));
  await browser.close();
}
