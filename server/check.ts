import assert from "node:assert/strict";
import { g, input, round, tick } from "./match";
import {
  animateBodies,
  held,
  look,
  reconcile,
  sent,
} from "../client/src/game/motion";
import { serialize } from "./snapshot";
g.mode = "trio";
g.players = Array.from({ length: 6 }, (_, id) => ({
  id,
  t: Math.floor(id / 3),
  r: id % 3,
  name: "P" + id,
  ready: true,
}));
function step(n: number) {
  while (n-- > 0) tick();
}
function press(id: number, key: string, on = true) {
  input(g.players[id], { key, on, x: 20, y: 0 });
}
function tap(id: number, key: string) {
  press(id, key);
  press(id, key, false);
}
round();
const first = JSON.parse(serialize(g, true));
assert.equal(first.items.length, 16);
const delta = JSON.parse(serialize(g, false));
assert(!delta.items && !delta.players && !delta.mode);
reconcile(g, g.players[0]);
look(100, 0);
const now = performance.now();
assert.equal(animateBodies(g, now)[0].yaw, -0.3);
assert.equal(g.b[0].yaw, 0);
sent(1, 100, 0);
reconcile(g, g.players[0]);
assert.equal(animateBodies(g, now + 1)[0].yaw, -0.3);
g.b[0].ack = 1;
g.b[0].yaw = -0.3;
reconcile(g, g.players[0]);
assert.equal(animateBodies(g, now + 2)[0].yaw, -0.3);
reconcile(g, g.players[2]);
held.add("KeyW");
assert(animateBodies(g, now + 18)[0].z < 6);
assert.equal(g.b[0].z, 6);
console.log(
  "PASS input prediction before server tick, acknowledgement and delta snapshots",
);
round();
const [a, b] = g.b;
press(1, "look");
assert.equal(a.yaw, 0);
assert(a.ax > 0);
press(0, "KeyW");
step(5);
assert.equal(a.z, 6);
tap(2, "KeyF");
step(5);
tap(1, "KeyE");
assert(a.boost);
assert.equal(a.hold, 0);
tap(1, "KeyE");
assert(g.items.some((i) => i.owner === 0 && i.air && i.k === 0));
a.water = 10;
tap(1, "KeyE");
assert.equal(a.hold, 6);
tap(1, "KeyE");
assert.equal(a.water, 60);
step(40);
tap(0, "L");
step(18);
assert(b.blind > 100);
tap(5, "KeyR");
assert(b.blind > 100);
tap(4, "KeyR");
assert.equal(b.blind, 32);
step(33);
assert.equal(b.blind, 0);
press(4, "ShiftLeft");
tap(0, "L");
step(20);
assert(b.dirty);
assert.equal(b.blind, 0);
press(4, "ShiftLeft", false);
b.z = 4.5;
tap(2, "KeyF");
step(25);
tap(2, "KeyF");
assert(b.down);
step(80);
assert.equal(b.post, 100);
g.time = 1;
step(1);
assert.equal(a.water, 100);
assert(g.items.some((i) => i.owner === 2));
b.hp = 1;
tap(2, "KeyF");
tick();
assert.equal(g.score[0], 1);
step(120);
assert.equal(g.b[1].hp, 100);
g.b[1].hp = 0;
tick();
assert.equal(g.phase, "end");
assert.equal(g.score[0], 2);
console.log(
  "PASS 3v3 permissions, combos, block, blind, fall, sudden death, best of 3",
);
