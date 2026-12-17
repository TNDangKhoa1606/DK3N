export const roles = {
  solo: ["Toàn thân"],
  duo: ["Miệng + Tay", "Chân + Hỗ trợ"],
  trio: ["Miệng", "Tay", "Chân"],
};
export type Mode = keyof typeof roles;
export const teams = ["Xanh", "Đỏ"],
  hz = 40,
  limit = 90 * hz;
export const kinds = [
  "chair",
  "pan",
  "pillar",
  "vase",
  "plant",
  "chili",
  "water",
  "bread",
];
export type Player = {
  id: number;
  name: string;
  t: number;
  r: number;
  ready: boolean;
};
export type Input = { key: string; on: boolean; x: number; y: number };
export type Message = {
  action:
    | "mode"
    | "join"
    | "ready"
    | "start"
    | "leave"
    | "input"
    | "ping"
    | "portrait";
  portrait?: string;
  seq?: number;
  batch?: Input[];
  mode?: Mode;
  input?: Input;
} & Partial<Player>;
export function body(t: number) {
  return {
    t,
    ack: 0,
    x: 0,
    z: t ? -6 : 6,
    y: 0,
    vy: 0,
    yaw: t ? Math.PI : 0,
    dir: t ? Math.PI : 0,
    pitch: 0,
    ax: 0,
    ay: 0,
    hp: 100,
    water: 100,
    post: 100,
    blind: 0,
    down: 0,
    shake: 0,
    dodge: 0,
    dash: 0,
    kick: 0,
    left: 0,
    right: 0,
    guard: false,
    dirty: false,
    moving: false,
    hold: -1,
    boost: false,
    charge: 0,
    l: 0,
    r: 0,
    stun: 0,
    cd: 0,
    shout: 0,
    sprint: 0,
    evade: 0,
    debugPunch: false,
  };
}
export type Body = ReturnType<typeof body>;
export type Item = {
  id: number;
  k: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  owner: number;
  air: boolean;
};
export type Effect = {
  force?: [number, number, number];
  heavy?: boolean;
  s: string;
  t: number;
  x: number;
  y: number;
  z: number;
  msg: string;
};
export type State = {
  mode: Mode;
  players: Player[];
  phase: "lobby" | "fight" | "pause" | "end";
  b: Body[];
  items: Item[];
  events: Effect[];
  score: number[];
  time: number;
  winner: number;
};
export const clamp = (a: number, m: number) => Math.max(-m, Math.min(m, a));
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export type Packet = Partial<Omit<State, "b" | "items">> & {
  full?: boolean;
  b: Partial<Body>[];
  items?: Item[];
  removed?: number[];
};
export function bounds(a: Body) {
  a.x = clamp(a.x, 13.4);
  a.z = clamp(a.z, 13.4);
  const d = Math.max(0, (Math.abs(a.x) + Math.abs(a.z) - 24.9) / 2);
  a.x -= Math.sign(a.x) * d;
  a.z -= Math.sign(a.z) * d;
}
export function move(a: Body, x: number, z: number, dt: number) {
  if (a.dash && !x && !z) z = 1;
  a.moving = !!(x || z);
  const v = ((a.dash ? 16 : 5.4) * dt) / Math.max(1, Math.hypot(x, z));
  a.x += (x * Math.cos(a.dir) - z * Math.sin(a.dir)) * v;
  a.z -= (x * Math.sin(a.dir) + z * Math.cos(a.dir)) * v;
  bounds(a);
}
