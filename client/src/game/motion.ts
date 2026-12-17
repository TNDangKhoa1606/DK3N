import {
  angle,
  hz,
  body,
  clamp,
  move,
  type Body,
  type State,
  type Player,
} from "../../../shared/game";
import { Quaternion, Euler } from "three";
export const held = new Set<string>();
const smooth = [body(0), body(1)];
// Play the last two authoritative poses one tick behind the local player.
const from = [body(0), body(1)],
  latest = [body(0), body(1)];
const interval = 1000 / hz;
let anchor = 0;
export function fraction(now: number) {
  return Math.max(0, Math.min(1, (now - anchor) / interval));
}
let head = false,
  leg = false,
  local = 0,
  lastPhase = "",
  last = 0,
  received = 0;
const pending: { seq: number; x: number; y: number }[] = [];
let dx = 0,
  dy = 0;
export function look(x: number, y: number) {
  dx += x;
  dy += y;
  const a = smooth[local];
  if (head && !a.down && !a.stun) {
    a.yaw -= x * 0.003;
    a.pitch = clamp(a.pitch - y * 0.003, 1.16);
  }
}
export function sent(seq: number, x: number, y: number) {
  if (head && lastPhase === "fight") pending.push({ seq, x, y });
  dx = dy = 0;
}
export function reconcile(g: State, p: Player) {
  received = performance.now();
  const reset =
    g.phase !== lastPhase || Math.abs(received - anchor) > interval * 3;
  anchor = reset
    ? received
    : anchor + interval + (received - anchor - interval) * 0.15;
  for (const a of g.b) {
    Object.assign(from[a.t], reset ? a : latest[a.t]);
    Object.assign(latest[a.t], a);
  }
  local = Math.max(0, p.t);
  head = p.r === 0;
  leg = p.r === { solo: 0, duo: 1, trio: 2 }[g.mode];
  if (g.phase !== lastPhase) {
    lastPhase = g.phase;
    pending.length = 0;
    held.clear();
    dx = dy = 0;
    for (const b of g.b) Object.assign(smooth[b.t], b);
    last = received;
  }
  if (!head || g.phase !== "fight") return;
  const a = g.b[local],
    v = smooth[local];
  while (pending.length && pending[0].seq <= a.ack) pending.shift();
  let yaw = a.yaw,
    pitch = a.pitch;
  if (!a.down && !a.stun) {
    for (const m of pending) {
      yaw -= m.x * 0.003;
      pitch = clamp(pitch - m.y * 0.003, 1.16);
    }
    yaw -= dx * 0.003;
    pitch = clamp(pitch - dy * 0.003, 1.16);
  }
  if (
    a.down ||
    a.stun ||
    Math.abs(yaw - v.yaw) > 0.008 ||
    Math.abs(pitch - v.pitch) > 0.008
  ) {
    v.yaw = yaw;
    v.pitch = pitch;
  }
}
const q = new Quaternion(),
  to = new Quaternion(),
  rot = new Euler(0, 0, 0, "YXZ");
function turn(b: Body, a: Body, k: number) {
  q.setFromEuler(rot.set(b.pitch, b.yaw, 0, "YXZ"));
  to.setFromEuler(rot.set(a.pitch, a.yaw, 0, "YXZ"));
  rot.setFromQuaternion(q.slerp(to, k), "YXZ");
  b.yaw += angle(rot.y - b.yaw);
  b.pitch = rot.x;
}
export function animateBodies(g: State, now: number) {
  const dt = clamp((now - last) / 1000, 0.06),
    k = fraction(now);
  last = now;
  for (const a of g.b) {
    const b = smooth[a.t],
      self = a.t === local,
      prev = from[a.t];
    const { x, z, yaw, pitch } = b;
    Object.assign(b, a);
    if (self && head) {
      b.yaw = yaw;
      b.pitch = pitch;
    } else {
      b.yaw = prev.yaw;
      b.pitch = prev.pitch;
      turn(b, a, k);
    }
    b.dir =
      self && head && leg ? b.yaw : prev.dir + angle(a.dir - prev.dir) * k;
    for (const c of ["ax", "ay", "left", "right", "kick", "y"] as const)
      b[c] = prev[c] + (a[c] - prev[c]) * k;
    if (self && leg && !a.down && g.phase === "fight" && now - received < 150) {
      b.x = x;
      b.z = z;
      const sx = Number(held.has("KeyD")) - Number(held.has("KeyA")),
        sz = Number(held.has("KeyW")) - Number(held.has("KeyS"));
      const px = b.x,
        pz = b.z;
      move(b, sx, sz, dt);
      const lead = a.moving
        ? Math.min(0.05, (now - received) / 1000 + 0.012) / Math.max(0.001, dt)
        : 0;
      const correct = 1 - Math.exp(-dt * 12);
      b.x += (a.x + (b.x - px) * lead - b.x) * correct;
      b.z += (a.z + (b.z - pz) * lead - b.z) * correct;
    } else {
      b.x = prev.x + (a.x - prev.x) * k;
      b.z = prev.z + (a.z - prev.z) * k;
    }
    if (Math.hypot(a.x - b.x, a.z - b.z) > 2) {
      b.x = a.x;
      b.z = a.z;
    }
  }
  return smooth;
}
