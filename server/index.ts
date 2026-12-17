import { serialize } from "./snapshot";
const port = Number(process.env.PORT || 5173);
const syncing = new WeakSet<import("ws").WebSocket>();
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { createServer as vite } from "vite";
import { WebSocketServer } from "ws";
import { g, input, round, tick } from "./match";
import { roles, hz, type Message } from "../shared/game";
const server = createServer();
const app = await vite({
  root: "client",
  server: {
    middlewareMode: true,
    hmr: { server, clientPort: port, path: "/vite-hmr" },
    fs: { allow: [process.cwd()] },
  },
});
server.on("request", app.middlewares);
const sockets = new WebSocketServer({
  noServer: true,
  path: "/game",
  maxPayload: 98304,
});
server.on("upgrade", (request, socket, head) => {
  if (request.url === "/game")
    sockets.handleUpgrade(request, socket, head, (ws) =>
      sockets.emit("connection", ws, request),
    );
});
const portraits = new Map<number, string>();
function faces() {
  return JSON.stringify({
    portraits: [0, 1].map(
      (t) =>
        portraits.get(
          g.players.find((p) => p.t === t && p.r === 0)?.id ?? -1,
        ) ?? "",
    ),
  });
}
let id = 0;
function reset() {
  g.phase = "lobby";
  g.players.forEach((p) => (p.ready = false));
  g.score = [0, 0];
}
sockets.on("connection", (ws) => {
  const p = { id: ++id, t: -1, r: -1, name: "Đấu sĩ " + id, ready: false };
  g.players.push(p);
  syncing.add(ws);
  ws.send(JSON.stringify({ id }));
  if (g.phase !== "lobby") ws.send(faces());
  ws.on("close", () => {
    portraits.delete(p.id);
    g.players.splice(g.players.indexOf(p), 1);
    if (p.ready) reset();
  });
  ws.on("message", (data) => {
    let m: Message;
    try {
      m = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (!m) return;
    if (m.action === "ping" && typeof m.seq === "number") {
      ws.send(JSON.stringify({ pong: m.seq }));
      return;
    }
    if (
      m.action === "portrait" &&
      g.phase === "lobby" &&
      typeof m.portrait === "string"
    ) {
      if (!m.portrait) portraits.delete(p.id);
      else if (
        /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(m.portrait)
      ) {
        const jpg = Buffer.from(m.portrait.split(",")[1], "base64");
        const sof = jpg.indexOf(Buffer.from([255, 192]));
        if (
          sof > 0 &&
          sof + 9 < jpg.length &&
          jpg.readUInt16BE(sof + 5) === 256 &&
          jpg.readUInt16BE(sof + 7) === 256
        )
          portraits.set(p.id, m.portrait);
      }
      return;
    }
    const host = p === g.players[0];
    if (m.action === "leave" && (host || p.ready)) {
      reset();
      return;
    }
    if (g.phase !== "lobby") {
      if (
        m.action === "input" &&
        p.ready &&
        Array.isArray(m.batch) &&
        m.batch.length <= 64
      ) {
        for (const e of m.batch)
          if (e && typeof e.on === "boolean") input(p, e);
        if (p.r === 0 && g.phase === "fight" && Number.isSafeInteger(m.seq))
          g.b[p.t].ack = m.seq!;
      }
      return;
    }
    if (m.action === "mode" && host && m.mode && Object.hasOwn(roles, m.mode)) {
      g.mode = m.mode;
      for (const q of g.players)
        Object.assign(q, { r: -1, t: -1, ready: false });
    }
    if (m.action === "join") {
      if (typeof m.name === "string" && m.name.trim())
        p.name = m.name.trim().slice(0, 18);
      const { t, r } = m;
      if (
        (t === 0 || (t === 1 && g.mode !== "solo")) &&
        typeof r === "number" &&
        Number.isInteger(r) &&
        roles[g.mode][r] &&
        !g.players.some((q) => q !== p && q.t === t && q.r === r)
      )
        Object.assign(p, { t, r, ready: false });
    }
    if (m.action === "ready" && p.r >= 0) p.ready = !p.ready;
    if (
      m.action === "start" &&
      host &&
      g.players.filter((q) => q.ready).length ===
        (g.mode === "solo" ? 1 : roles[g.mode].length * 2)
    ) {
      const data = faces();
      for (const client of sockets.clients)
        if (client.readyState === 1) client.send(data);
      round();
    }
  });
});
let deadline = performance.now(),
  lastPhase = "";
function run() {
  deadline += 1000 / hz;
  tick();
  const full = lastPhase !== g.phase;
  lastPhase = g.phase;
  const data = serialize(g, full);
  let initial: string | undefined;
  for (const ws of sockets.clients) {
    if (ws.readyState !== 1) continue;
    if (ws.bufferedAmount > 32768) {
      syncing.add(ws);
      continue;
    }
    if (syncing.has(ws)) {
      ws.send((initial ??= serialize(g, true)));
      syncing.delete(ws);
    } else if (data) ws.send(data);
  }
  g.events.length = 0;
  const now = performance.now();
  if (deadline < now - 100) deadline = now;
  setTimeout(run, Math.max(1, deadline - now));
}
run();
server.listen(port, "0.0.0.0", () => {
  console.log("MỘT XÁC BA HỒN • http://localhost:" + port);
  for (const net of Object.values(networkInterfaces()))
    for (const ip of net ?? [])
      if (ip.family === "IPv4" && !ip.internal)
        console.log("LAN  http://" + ip.address + ":" + port);
});
