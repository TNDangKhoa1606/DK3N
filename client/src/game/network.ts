import type { Message, State, Packet, Item } from "../../../shared/game";
import { counters } from "./stats";
const ws = new WebSocket(location.origin.replace("http", "ws") + "/game");
export let id = 0;
export function send(action: Message["action"], data: Partial<Message> = {}) {
  if (ws.readyState !== 1) return false;
  if (action === "input" && ws.bufferedAmount > 8192) return false;
  ws.send(JSON.stringify({ action, ...data }));
  return true;
}
const ping = setInterval(() => send("ping", { seq: performance.now() }), 1000);
export function connect(cb: (g: State) => void) {
  const items = new Map<number, Item>();
  let state: State;
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.portraits) {
      window.dispatchEvent(
        new CustomEvent("portraits", { detail: m.portraits }),
      );
      return;
    }
    if (m.id) {
      id = m.id;
      return;
    }
    if (m.pong !== undefined) {
      counters.ping = Math.round(performance.now() - m.pong);
      return;
    }
    counters.snap++;
    const { b, items: changed, removed, events, full, ...meta } = m as Packet;
    if (full) {
      items.clear();
      state = { ...meta, b, items: [], events: [] } as State;
    } else {
      Object.assign(state, meta);
      for (let i = 0; i < b.length; i++) Object.assign(state.b[i], b[i]);
    }
    if (removed) for (const i of removed) items.delete(i);
    if (changed) for (const i of changed) items.set(i.id, i);
    if (changed || removed) state.items = Array.from(items.values());
    state.events = events ?? [];
    cb(state);
  };
  ws.onclose = () => {
    clearInterval(ping);
    document.body.innerText = "Mất kết nối LAN • F5 để vào lại";
  };
}
