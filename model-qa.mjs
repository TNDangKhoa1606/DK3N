import { chromium } from "playwright";
import WebSocket from "ws";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
const raw = process.argv.includes("--raw"),
  prefix = raw ? "original" : "cinema";
const url = process.env.URL_GAME || "http://localhost:5173";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const clients = [],
  errors = [],
  results = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function tab() {
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url() + r.status());
  });
  p.setDefaultTimeout(11000);
  if (raw)
    for (const t of ["blue", "red"])
      await p.route("**/characters/" + t + ".glb", (route) =>
        route.fulfill({
          path: "raw-models/" + t + "_team.glb",
          contentType: "model/gltf-binary",
        }),
      );
  await p.route("**/src/game/scene.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
 window.rendered=0;renderer.domElement.addEventListener("webglcontextlost",()=>console.error("context lost"));world.onAfterRender=()=>window.rendered++
 window.roots=actorsRoots
 window.model=t=>roots[t].getObjectByName('character_'+(t?'red':'blue'))
 window.metrics=t=>{
 const model=window.model(t),box=new T.Box3().setFromObject(model,true)
 const meshes=[]
 model.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o)})
 return {height:model.userData.height,feet:box.min.y-roots[t].position.y,top:box.max.y,joints:model.userData.joints,primitives:meshes.length,triangles:meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),calls:renderer.info.render.calls}
 }
 `,
    });
  });
  p.b = [{}, {}];
  p.on("websocket", (s) => {
    if (s.url().endsWith("/game"))
      s.on("framereceived", (e) => {
        const m = JSON.parse(e.payload);
        m.b?.forEach((a, i) => Object.assign(p.b[i], a));
        if (m.events?.some((v) => v.s === "hit" && v.heavy)) p.hit = true;
      });
  });
  await p.goto(url);
  await p.locator("article").first().waitFor();
  await p.waitForFunction(() => window.model?.(0) && window.model?.(1));
  return p;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const join = async (p, t) => {
  await p.locator("article").nth(t).locator("button").first().click();
  await click(p, "Sẵn sàng");
};
const shot = (p, name) =>
  p.screenshot({ path: "qa-screenshots/" + prefix + "-" + name + ".png" });
async function until(f) {
  for (let i = 0; i < 350; i++) {
    if (f()) return;
    await sleep(10);
  }
  throw Error(String(f));
}
async function metrics(p, t, key) {
  await p.bringToFront();
  await sleep(1600);
  const stats = await p.evaluate(async (t) => {
    const start = performance.now();
    const initial = window.rendered;
    while (performance.now() - start < 3000) {
      await new Promise(requestAnimationFrame);
    }
    return {
      fps: +(
        ((window.rendered - initial) * 1000) /
        (performance.now() - start)
      ).toFixed(1),
      ...window.metrics(t),
      f3: document.querySelector("#perf").textContent,
    };
  }, t);
  results[key] = stats;
  console.log(key, stats);
  assert(stats.joints.length >= 14);
  assert(Math.abs(stats.feet) < 0.001 && Math.abs(stats.height - 1.75) < 0.001);
  assert(stats.triangles === (raw ? [46301, 33047] : [11300, 11051])[t]);
}
const look = (p, y) =>
  p.evaluate(
    (y) =>
      window.dispatchEvent(
        new MouseEvent("mousemove", { movementY: y, buttons: 1 }),
      ),
    y,
  );
try {
  const a = await tab();
  await click(a, "Solo Debug");
  await a.getByText("Bot tập đánh").waitFor();
  await join(a, 0);
  await click(a, "Bắt đầu");
  await a.locator("aside").waitFor();
  await a.keyboard.down("w");
  await until(() => a.b[0].z < -4.57);
  await a.keyboard.up("w");
  await look(a, 60);
  await metrics(a, 1, "solo-red");
  await shot(a, "red-close");
  await a.mouse.move(800, 450);
  await a.mouse.down({ button: "right" });
  await sleep(985);
  await a.mouse.up({ button: "right" });
  await until(() => a.hit);
  await sleep(183);
  await shot(a, "heavy");
  await sleep(1250);
  await shot(a, "bruised");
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
    w.send(JSON.stringify({ action: "join", t, r: 1 }));
    w.send('{"action":"ready"}');
  }
  await click(a, "Bắt đầu");
  await b.locator("aside").waitFor();
  const move = (on) =>
    clients[0].send(
      JSON.stringify({ action: "input", batch: [{ key: "KeyW", on }] }),
    );
  move(true);
  await until(() => b.b[0].z < -3.15);
  move(false);
  await look(a, 94);
  await look(b, 94);
  await sleep(700);
  await shot(a, "red");
  await shot(b, "blue");
  move(true);
  await until(() => b.b[0].z < -4.61);
  move(false);
  await look(a, -42);
  await look(b, -42);
  await metrics(a, 1, "red");
  await metrics(b, 0, "blue");
  await shot(b, "blue-close");
  await b.mouse.move(800, 450);
  await b.mouse.down({ button: "right" });
  await sleep(950);
  await b.mouse.up({ button: "right" });
  await until(() => b.hit);
  await sleep(210);
  await shot(b, "blue-heavy");
  writeFileSync(
    "qa-screenshots/" + prefix + "-models.json",
    JSON.stringify(results, null, 2),
  );
  assert.deepEqual(errors, []);
} finally {
  console.log("errors", errors.slice(0, 3));
  clients.forEach((w) => w.close());
  await browser.close();
}
