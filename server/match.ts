import { move, bounds } from "../shared/game";
import {
  body,
  hz,
  limit,
  angle,
  clamp,
  teams,
  type State,
  type Body,
  type Player,
  type Input,
  type Item,
} from "../shared/game";
export const g: State = {
  mode: "trio",
  players: [],
  phase: "lobby",
  b: [],
  items: [],
  events: [],
  score: [0, 0],
  time: 0,
  winner: -1,
};
const keys = new Map<number, Set<string>>();
let serial = 0;
const dist = (a: Body, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);
function spawn(
  k: number,
  x: number,
  y: number,
  z: number,
  owner = -1,
  vx = 0,
  vy = 0,
  vz = 0,
) {
  const i = { id: ++serial, k, x, y, z, vx, vy, vz, owner, air: false };
  g.items.push(i);
  return i;
}
function fx(
  a: Body,
  s: string,
  msg = "",
  p: { x: number; y: number; z: number } = a,
) {
  g.events.push({
    t: a.t,
    s,
    x: p.x,
    y: p.y,
    z: p.z,
    msg: msg ? teams[a.t] + " " + msg : "",
  });
}
export function round() {
  keys.clear();
  g.phase = "fight";
  g.time = limit;
  g.b = [body(0), body(1)];
  g.items = [];
  for (let n = 0; n < 16; n++) {
    const f = n < 8 ? 1 : -1;
    spawn(
      n % 8,
      [-1, 3, -6, 7, -9, 10, 1, -3][n % 8] * f,
      0.32,
      [4.7, 3, 7, 1, 2, 9, 4.7, 9][n % 8] * f,
    );
  }
  fx(g.b[0], "bell");
}
function impact(target: Body, strong: boolean, side = 0, projectile?: Item) {
  const attacker = g.b[1 - target.t];
  const vx = projectile?.vx ?? target.x - attacker.x,
    vz = projectile?.vz ?? target.z - attacker.z;
  const len = Math.hypot(vx, vz) || 1;
  const power = (strong ? 2 : 1) * (target.guard ? 0.4 : 1);
  g.events.push({
    s: "hit",
    t: target.t,
    x: target.x,
    y: target.y + 1.65,
    z: target.z,
    msg: "",
    force: [
      power * (vx / len + side * 0.35 * Math.cos(attacker.yaw)),
      power * (projectile ? projectile.vy / len : 0.26),
      power * (vz / len - side * 0.35 * Math.sin(attacker.yaw)),
    ],
    heavy: strong && !target.guard,
  });
}
function hurt(a: Body, d: number, p: number) {
  const m = (a.guard ? 0.28 : 1) * (g.time <= 0 ? 2 : 1);
  a.hp = Math.max(0, a.hp - d * m);
  a.post = Math.max(0, a.post - p * m);
  if (!a.post && !a.down) {
    a.down = 80;
    a.l = a.r = a.charge = a.dash = 0;
    a.guard = false;
    fx(a, "fall", "đo sàn!");
  }
}
function face(a: Body, strong: boolean) {
  if (a.dodge) return;
  if (a.guard) {
    a.dirty = true;
    fx(a, "wet", "hứng đờm bằng tay!");
    return;
  }
  a.blind = strong ? 140 : 120;
  fx(a, "eye", strong ? "ăn đờm đại bác!" : "dính đờm ngay mắt!");
}
function shoot(a: Body, k: number, hand = false) {
  const pitch =
    a.pitch + (hand ? a.ay * 0.65 : 0) + (k === -2 ? 0.24 : hand ? 0.13 : 0);
  const yaw = a.yaw - (hand ? a.ax * 0.87 : 0),
    speed = hand ? (a.boost ? 26 : 17) : k === -2 ? 18 : 32;
  const v = speed * Math.cos(pitch);
  const i = spawn(
    k,
    a.x,
    a.y + 1.65,
    a.z,
    a.t,
    -Math.sin(yaw) * v,
    speed * Math.sin(pitch),
    -Math.cos(yaw) * v,
  );
  i.air = hand && a.boost;
  a.boost = false;
  fx(a, hand ? "throw" : "spit");
}
export function input(p: Player, e: Input) {
  if (g.phase !== "fight" || typeof e.key !== "string" || e.key.length > 14)
    return;
  const a = g.b[p.t],
    b = g.b[1 - p.t],
    solo = g.mode === "solo",
    duo = g.mode === "duo";
  const head = p.r === 0,
    hand = solo || p.r === (duo ? 0 : 1),
    leg = solo || p.r === (duo ? 1 : 2),
    support = duo ? leg : hand;
  const k = e.key,
    on = e.on;
  if (!keys.has(p.id)) keys.set(p.id, new Set());
  const set = keys.get(p.id)!;
  if (k === "look") {
    if (a.down || !Number.isFinite(e.x) || !Number.isFinite(e.y)) return;
    if (head) {
      a.yaw -= clamp(e.x, 600) * 0.003;
      a.pitch = clamp(a.pitch - e.y * 0.003, 1.16);
      a.dir = a.yaw - clamp(angle(a.yaw - a.dir), solo ? 0 : 1.15);
    } else if (hand) {
      a.ax = clamp(a.ax + e.x * 0.003, 0.95);
      a.ay = clamp(a.ay - e.y * 0.004, 0.95);
    }
    return;
  }
  if (on === set.has(k)) return;
  if (on) set.add(k);
  else set.delete(k);
  if (a.down) return;
  const near = dist(a, b),
    aim = angle(Math.atan2(a.x - b.x, a.z - b.z) - a.yaw);
  if (solo && on && k === "Tab") {
    a.debugPunch = !a.debugPunch;
    a.charge = a.l = 0;
  }
  if (solo && on && k === "KeyT")
    spawn(
      -1,
      a.x - Math.sin(a.yaw) * 2,
      1.65 + a.y,
      a.z - Math.cos(a.yaw) * 2,
      b.t,
      Math.sin(a.yaw) * 18,
      0,
      Math.cos(a.yaw) * 18,
    );
  if (head) {
    if (k === "L" && !a.debugPunch) {
      if (on && a.water >= 8 && !a.cd) {
        a.charge = 1;
        fx(a, "load");
      }
      if (!on && a.charge) {
        const big = a.charge >= 50 && a.water >= 22;
        shoot(a, big ? -2 : -1);
        a.charge = 0;
        a.cd = 12;
        if (g.time > 0) a.water -= big ? 22 : 8;
      }
    }
    if (on && k === "ControlLeft" && !a.evade) {
      a.dodge = 16;
      a.evade = 38;
    }
    if (on && k === "KeyQ" && !a.shout) {
      a.shout = 160;
      fx(a, "yell", "ợ vang trời!");
      if (near < 10) {
        b.shake = 26;
        b.l = b.r = 0;
        b.stun = 20;
      }
    }
    if (on && k === (hand ? "KeyV" : "R") && !a.cd) {
      a.cd = 20;
      fx(a, "bite");
      if (near < 1.9 && Math.abs(aim) < 0.8) hurt(b, 14, 10);
    }
  }
  if (support) {
    if (k === (duo || solo ? "KeyC" : "ShiftLeft")) a.guard = on;
    if (on && k === "KeyR" && a.blind) {
      a.blind = Math.min(a.blind, 32);
      fx(a, "wipe", "lau mắt thần tốc");
    }
  }
  if (hand && (k === "R" || (k === "L" && (!head || a.debugPunch)))) {
    const c = k === "L" ? "l" : "r",
      f = c === "l" ? "left" : "right";
    if (on && !a[f] && !a.stun) a[c] = 1;
    if (!on && a[c]) {
      const big = a[c] >= 32;
      a[c] = 0;
      a[f] = big ? 21 : 14;
      const hit =
        near < 2.55 &&
        Math.abs(angle(aim + a.ax * 0.87)) < 0.76 &&
        Math.abs(a.pitch + a.ay * 0.65) < 0.94;
      fx(
        a,
        hit && big ? "heavy" : "punch",
        hit ? "tặng đối thủ cú móc!" : "đấm gió",
      );
      if (hit) {
        impact(b, big, k === "L" ? 1 : -1);
        hurt(b, (big ? 24 : 11) + (a.dirty ? 9 : 0), big ? 38 : 13);
        a.dirty = false;
        if (big) b.shake = 9;
      }
    }
  }
  if (on && ((hand && k === "KeyE") || (duo && leg && k === "KeyG"))) {
    if (a.hold < 0) {
      const i = g.items
        .filter(
          (i) => i.k >= 0 && i.owner < 0 && dist(a, i) < 2.9 && i.y < a.y + 3,
        )
        .sort(
          (i, j) => Number(j.air) - Number(i.air) || dist(a, i) - dist(a, j),
        )[0];
      if (i) {
        a.hold = i.k;
        a.boost = i.air;
        g.items.splice(g.items.indexOf(i), 1);
        fx(a, "catch", i.air ? "chụp bóng trên không!" : "nhặt đồ");
      }
    } else if (hand) {
      if (a.hold >= 6 && Math.hypot(a.ax, a.ay) < 0.24) {
        if (a.hold === 6) a.water = Math.min(100, a.water + 50);
        else a.hp = Math.min(100, a.hp + 30);
        fx(a, "wet", "ăn tiếp tế");
        a.boost = false;
      } else shoot(a, a.hold, true);
      a.hold = -1;
    }
  }
  if (leg && on) {
    if (k === "Space" && !a.y) a.vy = 6;
    if (k === "ShiftLeft" && !a.sprint) {
      a.dash = 8;
      a.sprint = 40;
      fx(a, "dash");
    }
    if ((k === "KeyF" || (!solo && k === "L")) && !a.kick) {
      a.kick = 24;
      const hit =
        near < 2.65 && Math.abs(angle(aim + a.yaw - a.dir)) < 1.2 && b.y < 0.8;
      if (hit) {
        impact(b, true);
        hurt(b, 9, k === "L" ? 65 : 52);
      }
      const i = g.items.find(
        (i) => i.k >= 0 && i.owner < 0 && i.y < 0.5 && dist(a, i) < 2.35,
      );
      if (i) {
        i.vy = 7;
        i.air = true;
      }
      fx(a, "kick", hit ? "đá quét trụ!" : i ? "tâng đồ!" : "đá hụt");
    }
  }
}
export function tick() {
  if (g.phase === "pause") {
    if (--g.time <= 0) round();
    return;
  }
  if (g.phase !== "fight") return;
  g.time--;
  if (g.time <= 0 && g.time % 12 === 0) {
    spawn(
      Math.floor(Math.random() * 8),
      Math.random() * 24 - 12,
      10,
      Math.random() * 24 - 12,
      2,
    );
    if (g.items.length > 90) g.items.shift();
  }
  for (const a of g.b) {
    for (const c of [
      "blind",
      "down",
      "shake",
      "dodge",
      "dash",
      "kick",
      "left",
      "right",
      "stun",
      "cd",
      "shout",
      "sprint",
      "evade",
    ] as const)
      if (a[c]) a[c]--;
    for (const c of ["charge", "l", "r"] as const) if (a[c]) a[c]++;
    if (!a.down && !a.post) a.post = 100;
    a.water = g.time <= 0 ? 100 : Math.min(100, a.water + 0.075);
    a.y = Math.max(0, a.y + (a.vy -= 0.45) / hz);
    if (!a.y) a.vy = 0;
    if (a.down) continue;
    a.post = Math.min(100, a.post + 0.09);
    const p = g.players.find((p) => p.t === a.t && p.r === rolesLeg());
    const key = (k: string) => Number(!!p && !!keys.get(p.id)?.has("Key" + k));
    if (g.mode !== "solo")
      a.dir =
        a.yaw +
        clamp(angle(a.dir - a.yaw) + (key("Q") - key("E")) * 0.055, 1.15);
    move(a, key("D") - key("A"), key("W") - key("S"), 1 / hz);
  }
  const [a, b] = g.b,
    d = dist(a, b);
  if (d < 1.12) {
    const f = (1.12 - d) / 2,
      x = d ? (a.x - b.x) / d : 1,
      z = d ? (a.z - b.z) / d : 0;
    a.x += x * f;
    b.x -= x * f;
    a.z += z * f;
    b.z -= z * f;
    bounds(a);
    bounds(b);
  }
  g.items = g.items.filter((i) => {
    if (i.owner === -1 && i.y === 0.32 && !i.vy) return true;
    i.x += i.vx / hz;
    i.z += i.vz / hz;
    if (i.k !== -1) i.vy -= 0.325;
    i.y += i.vy / hz;
    if (
      Math.max(Math.abs(i.x), Math.abs(i.z)) > 13.7 ||
      Math.abs(i.x) + Math.abs(i.z) > 25.6
    )
      return false;
    for (const t of g.b) {
      if (
        i.owner < 0 ||
        i.owner === t.t ||
        dist(t, i) > (i.k === -2 ? 0.92 : 0.63)
      )
        continue;
      const h = i.y - t.y,
        head = Math.abs(h - 1.65) < (i.k === -2 ? 0.85 : 0.52);
      if (i.k < 0) {
        if (!head || t.dodge) continue;
        hurt(t, i.k === -2 ? 18 : 7, 6);
        if (Math.cos(t.yaw) * i.vz + Math.sin(t.yaw) * i.vx > 0)
          face(t, i.k === -2);
        else fx(t, "wet", "ướt gáy!");
      } else {
        if (h > 2.25 || h < -0.1) continue;
        impact(t, i.k < 3 || i.air, 0, i);
        hurt(t, i.air ? 30 : 16, i.k < 3 ? 60 : 17);
        if (head && i.k >= 3 && i.k <= 5) {
          t.pitch = clamp(t.pitch + 0.31, 1.16);
          t.shake = 14;
        }
        fx(t, i.k === 1 ? "clang" : "impact", "ăn nguyên món đồ!");
      }
      return false;
    }
    if (i.y <= 0.32) {
      if (i.k < 0 || (i.owner >= 0 && i.k >= 3 && i.k <= 5)) return false;
      Object.assign(i, { y: 0.32, vx: 0, vy: 0, vz: 0, owner: -1, air: false });
    }
    return true;
  });
  if (!a.hp || !b.hp) {
    g.winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    g.phase = g.winner >= 0 && ++g.score[g.winner] >= 2 ? "end" : "pause";
    g.time = 120;
    fx(a, "bell");
  }
}
function rolesLeg() {
  return g.mode === "solo" ? 0 : g.mode === "duo" ? 1 : 2;
}
