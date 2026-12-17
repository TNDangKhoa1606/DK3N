import type { Body, State, Packet } from "../shared/game";
let previous: Body[] = [],
  items = new Map<number, string>(),
  meta = "";
const round = (_: string, v: unknown) =>
  typeof v === "number" ? Math.round(v * 1000) / 1000 : v;
export function serialize(g: State, full: boolean) {
  const { players, mode, score, phase, winner } = g;
  const info = { players, mode, score, phase, winner };
  const key = JSON.stringify(info);
  const changed = key !== meta;
  meta = key;
  if (!full && !changed && (phase === "lobby" || phase === "end")) return "";
  const packet: Packet = { b: [], time: g.time };
  if (full) packet.full = true;
  if (full || changed) Object.assign(packet, info);
  if (g.events.length) packet.events = g.events;
  if (phase !== "lobby") {
    for (const a of g.b) {
      const old = previous[a.t],
        diff: Partial<Body> = {};
      for (const field in a) {
        const k = field as keyof Body;
        if (full || !old || old[k] !== a[k]) Object.assign(diff, { [k]: a[k] });
      }
      packet.b.push(diff);
      previous[a.t] = { ...a };
    }
    const seen = new Set<number>();
    for (const i of g.items) {
      seen.add(i.id);
      const pos = i.x + "," + i.y + "," + i.z;
      if (full || items.get(i.id) !== pos) {
        (packet.items ??= []).push(i);
        items.set(i.id, pos);
      }
    }
    for (const id of items.keys())
      if (!seen.has(id)) {
        (packet.removed ??= []).push(id);
        items.delete(id);
      }
  }
  return JSON.stringify(packet, round);
}
