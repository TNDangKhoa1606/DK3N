import { held, look, sent } from "./motion";
import { counters } from "./stats";
import type { Input } from "../../../shared/game";
import { send } from "./network";
export function controls(canvas: HTMLCanvasElement) {
  const queue: Input[] = [];
  let mx = 0,
    my = 0,
    seq = 0;
  const hud = document.querySelector("aside")!;
  setInterval(() => {
    if (hud.hidden) {
      queue.length = 0;
      mx = my = 0;
      return;
    }
    if (!queue.length && !mx && !my) return;
    const batch: Input[] = [];
    if (mx || my) {
      const n = Math.min(
        32,
        Math.ceil(Math.max(Math.abs(mx), Math.abs(my)) / 600),
      );
      for (let i = 0; i < n; i++)
        batch.push({ key: "look", on: true, x: mx / n, y: my / n });
    }
    const take = Math.min(queue.length, 64 - batch.length);
    for (let i = 0; i < take; i++) batch.push(queue[i]);
    if (send("input", { seq: seq + 1, batch })) {
      sent(++seq, mx, my);
      counters.input++;
      mx = my = 0;
      queue.splice(0, take);
    }
  }, 17);
  function key(key: string, on: boolean, x = 0, y = 0) {
    if (document.querySelector("aside")!.hidden) return;
    if (key !== "look") {
      if (on) held.add(key);
      else held.delete(key);
    }
    if (key === "look") {
      mx += x;
      my += y;
      look(x, y);
    } else queue.push({ key, on, x: 0, y: 0 });
  }
  window.onkeydown = (e) => {
    if (document.querySelector("aside")!.hidden) return;
    e.preventDefault();
    if (e.code !== "F3" && !e.repeat) key(e.code, true);
  };
  window.onkeyup = (e) => {
    if (held.has(e.code)) key(e.code, false);
  };
  canvas.onmousedown = (e) => {
    if (!document.pointerLockElement)
      canvas.requestPointerLock()?.catch(() => {});
    key(e.button ? "R" : "L", true);
  };
  window.onmouseup = (e) => {
    const k = e.button ? "R" : "L";
    if (held.has(k)) key(k, false);
  };
  window.onmousemove = (e) => {
    if (document.pointerLockElement || e.buttons)
      key("look", true, e.movementX, e.movementY);
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  window.onblur = () => held.forEach((k) => key(k, false));
}
