import { chromium } from "playwright";
import assert from "node:assert/strict";
import { PNG } from "pngjs";

const url = process.env.URL_GAME || "http://localhost:5173";
const browser = await chromium.launch({
  channel: process.env.BROWSER_GAME || "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const issues = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tab(name) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text());
  });
  p.on("pageerror", (e) => issues.push(e.message));
  p.on("websocket", (s) => {
    if (s.url().endsWith("/game"))
      s.on("framereceived", (e) => {
        const g = JSON.parse(e.payload);
        if (g.full) p.g = g;
        else if (g.b) {
          const { b, ...rest } = g;
          Object.assign(p.g, rest);
          b.forEach((body, i) => Object.assign(p.g.b[i], body));
        }
      });
  });
  p.setDefaultTimeout(12000);
  await p.goto(url);
  await p.locator("input[placeholder]").fill(name);
  return p;
}
async function wait(f) {
  for (let i = 0; i < 150; i++) {
    if (f()) return;
    await sleep(50);
  }
  throw Error(String(f));
}
const button = (p, s) =>
  p.getByRole("button", { name: s, exact: true }).click();
const seat = (p, t, r) =>
  p.locator("article").nth(t).locator("button").nth(r).click();
const shot = (p, s) => p.screenshot({ path: "qa-screenshots/" + s + ".png" });
async function guest(t, r) {
  const p = await tab(t ? "Sóc" : "Cáo");
  await seat(p, t, r);
  await button(p, "Sẵn sàng");
  return p;
}
try {
  const a = await tab("Hổ");
  await button(a, "Solo Debug");
  await a.getByText("Bot tập đánh").waitFor();
  await seat(a, 0, 0);
  await button(a, "Sẵn sàng");
  await button(a, "Bắt đầu");
  await a.locator("aside").waitFor();
  await sleep(1000);
  await a.keyboard.press("F3");
  assert(await a.locator("#perf").isHidden());
  await a.keyboard.press("F3");
  await a.locator("#perf").waitFor();
  console.log("F3", await a.locator("#perf").innerText());
  const png = PNG.sync.read(await shot(a, "solo"));
  const colors = new Set();
  for (let i = 0; i < png.data.length; i += 64)
    colors.add(png.data.readUInt32BE(i));
  assert(colors.size > 250);
  console.log("solo colors", colors.size);
  await a.keyboard.press("t");
  await a.locator("#blind").waitFor();
  await a.locator("#blind strong").waitFor();
  console.log("blind warning", await a.locator("#blind strong").boundingBox());
  await shot(a, "blind");
  const start = Date.now();
  await a.keyboard.press("r");
  await wait(() => a.g.b[0].blind > 0 && a.g.b[0].blind <= 32);
  await a.locator("#blind").waitFor({ state: "hidden" });
  console.log("wipe ms", Date.now() - start);
  assert(Date.now() - start < 2100);
  await shot(a, "wiped");
  await button(a, "Phòng chờ");
  await button(a, "2v2");
  await wait(() => a.g.mode === "duo");
  const b = await tab("Gấu");
  await seat(a, 0, 1);
  await b.getByText(/Chân .*Hổ/).waitFor();
  await seat(a, 0, 0);
  await b.getByText(/Miệng .*Hổ/).waitFor();
  await seat(b, 1, 0);
  await button(b, "Sẵn sàng");
  await button(a, "Sẵn sàng");
  const c = await guest(0, 1),
    d = await guest(1, 1);
  await wait(() => a.g.players.filter((p) => p.ready).length === 4);
  await shot(a, "lobby");
  await button(a, "Bắt đầu");
  await b.locator("aside").waitFor();
  console.log("lobby sync + role change OK");
  await c.bringToFront();
  await c.keyboard.down("w");
  await wait(() => b.g.b[0].z < 4.9);
  await c.keyboard.up("w");
  await a.bringToFront();
  await a.mouse.move(640, 360);
  await a.mouse.down();
  await a.mouse.up();
  await wait(() => b.g.b[1].hp < 100 && a.g.b[1].hp < 100);
  console.log("move + spit", b.g.b[0].z, b.g.b[1].hp);
  await wait(() => b.g.b[1].blind > 0 && d.g.b[1].blind > 0);
  await shot(b, "duo-hit");
  assert(d.g.b[1].blind > 32);
  await d.keyboard.press("r");
  await wait(
    () => b.g.b[1].blind > 0 && b.g.b[1].blind <= 32 && d.g.b[1].blind <= 32,
  );
  console.log("shared blindness OK");
  await a.mouse.move(700, 360);
  await wait(() => Math.abs(b.g.b[0].yaw) > 0.01);
  console.log("yaw", b.g.b[0].yaw);
  await shot(a, "duo");
  assert.deepEqual(issues, []);
  console.log("PASS");
} finally {
  console.log("errors", issues.slice(0, 4));
  await browser.close();
}
