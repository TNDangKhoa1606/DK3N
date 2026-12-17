import { batchGroup, updateBatches } from "./batches";
import { atmosphere } from "./atmosphere";
import { floor, masonry } from "./masonry";
import { sample, diagnose } from "./stats";
import { animateBodies, fraction } from "./motion";
import { actorsRoots, fighter } from "./human";
import { resetParticles, freeze, updateParticles } from "./vfx";
import * as T from "three";
import { world } from "./arena";
import { prop } from "./entities";
import { controls } from "./controls";
import type { State } from "../../../shared/game";
const renderer = new T.WebGLRenderer({
  antialias: true,
  powerPreference: "high-performance",
});
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
controls(renderer.domElement);
diagnose(renderer);
const camera = new T.PerspectiveCamera(72, 1, 0.045, 110);
const air = atmosphere(world, renderer),
  sun = air.sun;
let light = false,
  ready = false;
const quality = document.createElement("button");
quality.id = "quality";
document.body.append(quality);
function resize() {
  renderer.setPixelRatio(light ? 1 : Math.min(window.devicePixelRatio, 1.25));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  air.resize();
}
function configure() {
  quality.textContent = light ? "Nhẹ (LAN)" : "Chuẩn";
  quality.title = "Chuyển mức đồ họa";
  quality.setAttribute("aria-pressed", String(light));
  air.dust.visible = !light;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  if (sun.shadow.map) {
    sun.shadow.map.dispose();
    sun.shadow.map = null;
  }
  resize();
  if (ready) renderer.shadowMap.needsUpdate = true;
}
quality.onclick = () => {
  light = !light;
  configure();
};
window.addEventListener("resize", resize);
configure();
floor(world);
void masonry(world).then(() => {
  ready = true;
  renderer.shadowMap.needsUpdate = true;
});

// Start compiling the actual skinned materials in the lobby. Spread image
// uploads across frames instead of uploading every map at first sight.
function prepare(asset: T.Object3D) {
  void renderer.compileAsync(asset, camera, world);
  const textures = new Set<T.Texture>();
  asset.traverse((o) => {
    if (o instanceof T.Mesh)
      for (const value of Object.values(o.material))
        if (value instanceof T.Texture) textures.add(value);
  });
  const maps = Array.from(textures);
  function upload() {
    const start = performance.now();
    while (maps.length && performance.now() - start < 2)
      renderer.initTexture(maps.pop()!);
    if (maps.length) requestAnimationFrame(upload);
  }
  requestAnimationFrame(upload);
}
const actors = [fighter(0, prepare), fighter(1, prepare)];

const roots = actorsRoots.slice();
for (const root of roots) {
  batchGroup(root);
  root.visible = false;
}
type Slot = {
  o: T.Group;
  k: number;
  stamp: number;
  from: T.Vector3;
  target: T.Vector3;
};
const contactSize = [1.22, 1.05, 1.12, 0.87, 0.98, 0.5, 0.57, 1.03];
const items = new Map<number, Slot>(),
  pools = new Map<number, Slot[]>();
let stamp = 0,
  lastPhase = "",
  fall = 0,
  lastFrame = 0;
function create(k: number) {
  const o = prop(k);
  o.visible = false;
  roots.push(o);
  batchGroup(o);
  const slot = {
    o,
    k,
    stamp: 0,
    from: new T.Vector3(),
    target: new T.Vector3(),
  };
  if (!pools.has(k)) pools.set(k, []);
  pools.get(k)!.push(slot);
}
for (let k = -2; k < 8; k++)
  for (let i = 0; i < (k < 0 ? 8 : 3); i++) create(k);
// Prime instanced colors and shader variants before the first round.
for (const root of actorsRoots) root.visible = true;
updateBatches(roots);
void renderer.compileAsync(world, camera);
for (const root of actorsRoots) root.visible = false;
updateBatches(roots);
function release(id: number, s: Slot) {
  s.o.visible = false;
  pools.get(s.k)!.push(s);
  items.delete(id);
}
function sync(id: number, k: number, x: number, y: number, z: number) {
  let s = items.get(id);
  if (s && s.k !== k) {
    release(id, s);
    s = undefined;
  }
  if (!s) {
    const pool = pools.get(k)!;
    if (!pool.length) create(k);
    s = pool.pop()!;
    items.set(id, s);
    s.target.set(x, y, z);
    s.o.position.set(x, y, z);
    s.o.visible = true;
    s.o.rotation.set(0, 0, 0);
    s.o.scale.setScalar(id < 0 ? (k === 0 ? 0.285 : 0.36) : k === -2 ? 3 : 1);
  }
  s.stamp = stamp;
  s.from.copy(s.target);
  s.target.set(x, y, z);
}
export function syncScene(g: State) {
  stamp++;
  if (lastPhase !== g.phase) {
    lastPhase = g.phase;
    if (g.phase === "lobby" || g.phase === "fight") {
      for (const actor of actors) actor.reset();
      fall = 0;
    }
  }
  for (const e of g.events) if (g.b[e.t]) actors[e.t].event(e, g.b[e.t]);
  if (g.phase === "lobby") {
    resetParticles();
    for (const root of actorsRoots) root.visible = false;
  } else {
    for (const root of actorsRoots) root.visible = true;
    for (const i of g.items) sync(i.id, i.k, i.x, i.y, i.z);
    for (const b of g.b) if (b.hold >= 0) sync(-1 - b.t, b.hold, b.x, b.y, b.z);
  }
  for (const [id, s] of items) if (s.stamp !== stamp) release(id, s);
  if (g.phase === "lobby") {
    // All slots share geometry/materials. Drop surplus Sudden Death instances only.
    for (const [k, pool] of pools)
      while (pool.length > (k < 0 ? 8 : 3)) {
        const { o } = pool.pop()!;
        o.removeFromParent();
        roots.splice(roots.indexOf(o), 1);
        o.traverse((node) => {
          if (node instanceof T.SkinnedMesh) node.skeleton.dispose();
        });
      }
  }
}
export function draw(g: State, t: number) {
  const now = performance.now(),
    time = now / 1000;
  air.begin(time, camera);

  if (g.phase === "lobby") {
    camera.position.set(6, 5, 10);
    camera.lookAt(0, 2, 0);
  } else {
    const bodies = animateBodies(g, now);
    updateParticles(bodies);
    const a = bodies[t];
    fall +=
      ((a.down ? 1 : 0) - fall) *
      (1 - Math.exp(-Math.min(0.06, time - lastFrame) * 12));
    lastFrame = time;
    camera.position.set(a.x, a.y + 1.65 - 1.39 * fall, a.z);
    camera.rotation.set(
      a.pitch * (1 - fall) -
        0.11 * fall +
        (a.shake ? Math.sin(time * 84) * 0.03 : 0),
      a.yaw,
      fall * 0.54 + (a.dodge ? 0.22 : 0),
      "YXZ",
    );
    const other = bodies[1 - t];
    air.contact(other.x, other.z, 1.25, other.down ? 2.4 : 0.88);
    if (now >= freeze) {
      for (let i = 0; i < 2; i++)
        actors[i].pose(bodies[i], i === t, time, camera);
      const alpha = fraction(now);
      for (const [id, s] of items) {
        if (id < 0) {
          s.o.position.copy(actors[-id - 1].grip);
          s.o.rotation.set(
            -0.29,
            bodies[-id - 1].yaw + (s.k === 1 ? Math.PI : 0),
            0.31,
            "YXZ",
          );
        } else {
          s.o.position.lerpVectors(s.from, s.target, alpha);
          // Server tracks prop centres at 0.32 m when resting. Blend into the
          // measured support height near the ground, leaving flight unchanged.
          if (s.k >= 0) {
            const pos = s.o.position,
              elevation = Math.max(0, pos.y - 0.32);
            pos.y =
              0.32 +
              elevation +
              (s.o.userData.base - 0.32) * Math.max(0, 1 - elevation / 0.45);
          }
        }
      }
    }
  }
  for (const [id, s] of items)
    if (g.phase !== "lobby" && id >= 0 && s.k >= 0 && s.o.position.y < 2) {
      const p = s.o.position,
        diameter = contactSize[s.k];
      air.contact(p.x, p.z, diameter, diameter * 0.84);
    }
  air.finish();
  updateBatches(roots);
  renderer.render(world, camera);
  sample(renderer, now);
}
window.addEventListener("pagehide", (e) => {
  if (e.persisted) return;
  const resources = new Set<{ dispose(): void }>();
  world.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points) {
      resources.add(o.geometry);
      if (o instanceof T.SkinnedMesh) resources.add(o.skeleton);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        resources.add(m);
        for (const v of Object.values(m))
          if (v instanceof T.Texture) resources.add(v);
      }
      if (o instanceof T.InstancedMesh) resources.add(o);
    }
  });
  for (const r of resources) r.dispose();
  air.env.dispose();
  sun.shadow.dispose();
  renderer.dispose();
});
