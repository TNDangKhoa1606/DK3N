import * as T from "three";
import { world } from "./arena";
import { sound } from "./audio";
import type { Effect, Body } from "../../../shared/game";
const capacity = 192;
const dustColor = new T.Color(0xffd291),
  wetColor = new T.Color(0x86ffde);
const cloud = new T.InstancedMesh(
  new T.SphereGeometry(0.045, 6, 5),
  new T.MeshBasicMaterial(),
  capacity,
);
world.add(cloud);
cloud.frustumCulled = false;
cloud.count = 0;
cloud.setColorAt(0, wetColor);
const particles = Array.from({ length: capacity }, () => ({
  pos: new T.Vector3(),
  v: new T.Vector3(),
  end: 0,
  dust: false,
}));
const matrix = new T.Matrix4();
let next = 0;
export let freeze = 0;
export function resetParticles() {
  for (const p of particles) p.end = 0;
  cloud.count = 0;
  freeze = 0;
}
function burst(x: number, y: number, z: number, dust: boolean, n: number) {
  while (n--) {
    const p = particles[next++ % capacity];
    p.pos.set(x, y, z);
    p.v.set(Math.random() * 4 - 2, Math.random() * 3, Math.random() * 4 - 2);
    p.end = performance.now() + 420;
    p.dust = dust;
  }
}
export function effect(e: Effect, b: Body) {
  if (e.s !== "hit") sound(e.s);
  if (e.s === "heavy") freeze = performance.now() + 68;
  if (["fall", "kick", "dash"].includes(e.s))
    burst(e.x, e.y + 0.1, e.z, true, 23);
  if (["spit", "wet", "eye"].includes(e.s))
    burst(
      e.x - Math.sin(b.yaw) * 0.55,
      e.y + 1.57,
      e.z - Math.cos(b.yaw) * 0.55,
      false,
      18,
    );
}
let last = 0;
export function updateParticles(b: Body[]) {
  const now = performance.now(),
    dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const a of b)
    if (a.charge && Math.random() < 0.4)
      burst(
        a.x - Math.sin(a.yaw) * 0.66,
        a.y + 1.4,
        a.z - Math.cos(a.yaw) * 0.66,
        false,
        1,
      );
  cloud.count = 0;
  for (const p of particles) {
    if (now >= p.end) continue;
    p.pos.addScaledVector(p.v, dt);
    p.v.y -= 9 * dt;
    const s = (p.end - now) / 420;
    matrix.makeScale(s, s, s).setPosition(p.pos);
    cloud.setMatrixAt(cloud.count, matrix);
    cloud.setColorAt(cloud.count++, p.dust ? dustColor : wetColor);
  }
  cloud.visible = cloud.count > 0;
  if (cloud.count) {
    cloud.instanceMatrix.needsUpdate = true;
    cloud.instanceColor!.needsUpdate = true;
  }
}
