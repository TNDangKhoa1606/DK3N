import { chromium } from "playwright";
import WebSocket from "ws";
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
const clients = [],
  errors = [];
async function tab() {
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text());
      errors.push(m.text());
    }
  });
  await p.route("**/src/game/scene.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
      window.roots=actorsRoots;
      window.ground=()=>Array.from(items.values(),s=>[s.k,new T.Box3().setFromObject(s.o,true).min.y]);
      const render=renderer.render.bind(renderer);
      renderer.render=(...args)=>{
        render(...args);
        if(!window.armShot)return;
        const root=actorsRoots[1];
        const roll=Math.abs(root.getObjectByName("head").rotation.z+root.getObjectByName("neck").rotation.z)*180/Math.PI;
        if(roll>=84 && root.getObjectByName("tooth0").visible){
          window.armShot=false;
          window.captured={roll,png:renderer.domElement.toDataURL()};
        }
      };`,
    });
  });
  p.b = [{}, {}];
  p.hits = [];
  p.on("websocket", (s) => {
    if (s.url().endsWith("/game"))
      s.on("framereceived", (e) => {
        const m = JSON.parse(e.payload);
        if (m.b) m.b.forEach((a, i) => Object.assign(p.b[i], a));
        for (const ev of m.events || []) if (ev.s === "hit") p.hits.push(ev);
        if (m.portraits) p.photo = m.portraits[0];
      });
  });
  p.setDefaultTimeout(9000);
  await p.goto(url);
  await p.locator("article").first().waitFor();
  return p;
}
const shot = (p, s) =>
  p.screenshot({ path: "qa-screenshots/human-" + s + ".png" });
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const join = async (p, t) => {
  await p.locator("article").nth(t).locator("button").first().click();
  await click(p, "Sẵn sàng");
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(f) {
  for (let i = 0; i < 250; i++) {
    if (f()) return;
    await sleep(12);
  }
  throw Error(String(f));
}
const look = (p, y) =>
  p.evaluate(
    (y) =>
      window.dispatchEvent(
        new MouseEvent("mousemove", { movementY: y, buttons: 1 }),
      ),
    y,
  );
const stats = (p) => p.locator("#perf").innerText();
try {
  const a = await tab();
  await click(a, "Solo Debug");
  await a.getByText("Bot tập đánh").waitFor();
  await join(a, 0);
  await click(a, "Bắt đầu");
  await sleep(2100);
  await shot(a, "hands");
  console.log("hands", await stats(a));
  const ground = await a.evaluate(() => window.ground());
  console.log("prop bottoms", ground);
  assert(ground.length === 16 && ground.every(([, y]) => Math.abs(y) < 1e-5));
  await a.keyboard.press("e");
  await sleep(260);
  await shot(a, "grip");
  await look(a, -50);
  await sleep(100);
  await a.keyboard.press("e");
  await until(() => a.hits.length > 0);
  assert(a.hits[0].heavy);
  console.log("chair impact", a.hits[0]);
  await a.keyboard.press("t");
  await a.locator("#blind").waitFor();
  await a.keyboard.press("r");
  await sleep(290);
  await shot(a, "wipe");
  await a.keyboard.press("f");
  await sleep(255);
  await shot(a, "kick");
  await sleep(600);
  await click(a, "Phòng chờ");
  await join(a, 0);
  await click(a, "Bắt đầu");
  await a.locator("aside").waitFor();
  await a.keyboard.down("w");
  await until(() => a.b[0].z < -4.73);
  await a.keyboard.up("w");
  await look(a, 55);
  await sleep(450);
  await shot(a, "before");
  await a.mouse.move(800, 450);
  await a.mouse.down({ button: "right" });
  await sleep(980);
  await shot(a, "fist");
  await a.evaluate(() => (window.armShot = true));
  await a.mouse.up({ button: "right" });
  await until(() => a.hits.length > 1);
  await sleep(147);
  const impact = await a.evaluate(() => {
    const root = window.roots[1],
      head = root.getObjectByName("head");
    return {
      roll:
        (Math.abs(head.rotation.z + root.getObjectByName("neck").rotation.z) *
          180) /
        Math.PI,
      teeth: root.children.filter(
        (o) => o.visible && o.name.startsWith("tooth"),
      ).length,
      stars: root.getObjectByName("stars").visible,
    };
  });
  console.log("on impact", impact);
  assert(impact.roll > 55 && impact.teeth === 3 && impact.stars);
  await shot(a, "hit");
  await a.waitForFunction(() => window.captured);
  const { roll, png } = await a.evaluate(() => window.captured);
  console.log("captured roll", roll);
  writeFileSync(
    "qa-screenshots/punch-84deg.png",
    Buffer.from(png.split(",")[1], "base64"),
  );
  console.log("punch", a.hits.at(-1), await stats(a));
  assert(a.hits.at(-1).heavy);
  await sleep(240);
  await shot(a, "limp");
  await sleep(1180);
  await shot(a, "bruises");
  await a.keyboard.press("Escape");
  await a.evaluate(() => document.exitPointerLock());
  await click(a, "Phòng chờ");
  await click(a, "2v2");
  await a.getByText(/Miệng/).first().waitFor();
  const b = await tab();
  for (const [t, p] of [a, b].entries()) {
    await join(p, t);
    const w = new WebSocket(url.replace("http", "ws") + "/game");
    clients.push(w);
    await new Promise((r) => w.once("open", r));
    w.send(JSON.stringify({ action: "join", r: 1, t }));
    w.send('{"action":"ready"}');
  }
  await click(a, "Bắt đầu");
  await b.locator("aside").waitFor();
  const move = (on) =>
    clients[0].send(
      JSON.stringify({ action: "input", batch: [{ key: "KeyW", on }] }),
    );
  move(true);
  await until(() => b.b[0].z < -3);
  move(false);
  await look(a, 94);
  await look(b, 94);
  await sleep(650);
  await shot(a, "red");
  await shot(b, "blue");
  console.log("duo", await stats(b));
  move(true);
  await until(() => b.b[0].z < -4.6);
  move(false);
  const kick = () =>
    clients[0].send(
      JSON.stringify({
        action: "input",
        batch: [
          { key: "KeyF", on: true },
          { key: "KeyF", on: false },
        ],
      }),
    );
  kick();
  await sleep(700);
  kick();
  await until(() => b.b[1].down > 0);
  await sleep(480);
  await shot(b, "fallen");
  console.log("fall confirmed");
  await click(a, "Phòng chờ");
  await a
    .locator("input[type=file]")
    .setInputFiles("qa-screenshots/human-hands.png");
  await a.locator("#clearFace").waitFor();
  for (const p of [a, b]) await click(p, "Sẵn sàng");
  for (const w of clients) w.send('{"action":"ready"}');
  await click(a, "Bắt đầu");
  await until(() => b.photo?.startsWith("data:image/jpeg;"));
  console.log("portrait transfer", b.photo.length);
  assert.deepEqual(errors, []);
} finally {
  clients.forEach((w) => w.close());
  await browser.close();
}
