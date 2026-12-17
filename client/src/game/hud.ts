import {
  teams,
  roles,
  hz,
  type State,
  type Player,
} from "../../../shared/game";
import { send } from "./network";
import { effect } from "./vfx";
const hud = document.querySelector("aside")!;
hud.innerHTML = `<header></header><div id="feed"></div><div id="aim">+</div><div id="target">◇</div><div id="marker"></div><footer></footer><div id="keys"></div><div id="blind" hidden><strong>MẮT MÙ RỒI — TAY BẤM [R] LAU HỘ!</strong></div><div id="result" hidden></div><button id="back">Phòng chờ</button>`;
const el = (id: string) => document.getElementById(id)!;
// Rasterize once in the lobby so the first hit only composites a bitmap.
const foam = document.createElement("canvas");
foam.width = 1024;
foam.height = 640;
el("blind").prepend(foam);
const artwork = new Image();
artwork.onload = () =>
  foam.getContext("2d")!.drawImage(artwork, 0, 0, foam.width, foam.height);
artwork.src = "/foam.svg";
el("back").onclick = () => send("leave");
const cache = new Map<HTMLElement, string>();
function html(node: HTMLElement, value: string) {
  if (cache.get(node) !== value) {
    cache.set(node, value);
    node.innerHTML = value;
  }
}
function hide(node: HTMLElement, value: boolean) {
  if (node.hidden !== value) node.hidden = value;
}
const header = hud.querySelector("header")!,
  footer = hud.querySelector("footer")!;
const bars = ["MÁU", "NƯỚC BỌT", "THĂNG BẰNG"].map((label, i) => {
  const row = document.createElement("div"),
    amount = document.createTextNode(""),
    bar = document.createElement("i");
  bar.style.background = ["#ff6154", "#44cbff", "#ffce52"][i];
  row.append(label + "　", amount, bar);
  footer.append(row);
  let last = -1;
  return (v: number) => {
    v = Math.ceil(v);
    if (last === v) return;
    last = v;
    amount.data = String(v);
    bar.style.width = v + "%";
  };
});
const tips = {
  solo: "WASD Đi • Chuột Nhìn • Space Nhảy • Shift Lướt|Tab Phun/Đấm • LMB Dùng • RMB Đấm • F Đá|E Nhặt/Ném/Ăn • R Lau • T Test mù • C Đỡ|Q Hét • V Cắn • Ctrl Né",
  head: "Chuột Nhìn • LMB Phun/Gồng • RMB Cắn|Q Hét • Ctrl Né",
  hand: "Chuột Ngắm • LMB/RMB Đấm/Gồng|E Nhặt/Ném • E giữa tâm Ăn • Shift Đỡ • R Lau",
  leg: "WASD Đi • Q/E Xoay • Shift Lướt|Space Nhảy • F Đá • LMB Quét",
  duo: "Chuột Nhìn • LMB Phun • RMB Đấm|E Nhặt/Ném/Ăn • V Cắn • Q Hét • Ctrl Né",
};
export function display(g: State, p: Player, t: number) {
  const a = g.b[t],
    solo = g.mode === "solo",
    duo = g.mode === "duo",
    r = p.r;
  for (const e of g.events) {
    effect(e, g.b[e.t]);
    if (e.s === "eye" && e.t !== t) {
      el("marker").textContent = "✧ TRÚNG MẮT";
      setTimeout(() => (el("marker").textContent = ""), 650);
    }
    if (e.msg) {
      const line = document.createElement("div");
      line.textContent = e.msg;
      el("feed").prepend(line);
      setTimeout(() => line.remove(), 3200);
    }
  }
  hide(el("back"), r < 0 && g.players[0].id !== p.id);
  const icons = solo ? "⚔" : duo ? "◉ ✊　⚡" : "◉　✊　⚡";
  html(
    header,
    "<span>" +
      icons +
      "　" +
      g.score[0] +
      "</span> " +
      (g.time <= 0
        ? "SUDDEN DEATH"
        : g.phase === "fight"
          ? Math.ceil(g.time / hz) + "s"
          : "⚔") +
      " <span>" +
      g.score[1] +
      "　" +
      icons +
      "</span>",
  );
  html(
    el("keys"),
    "<b>" +
      (roles[g.mode][r] ?? "Khán giả") +
      (solo ? (a.debugPunch ? " / ĐẤM" : " / PHUN") : "") +
      "</b><br>" +
      (r < 0
        ? ""
        : solo
          ? tips.solo
          : duo
            ? r
              ? tips.leg + "|C Đỡ • R Lau • G Nhặt"
              : tips.duo
            : [tips.head, tips.hand, tips.leg][r]
      ).replaceAll("|", "<br>"),
  );
  bars[0](a.hp);
  bars[1](a.water);
  bars[2](a.post);
  const blind = el("blind");
  hide(blind, !a.blind);
  if (blind.classList.contains("dense") !== a.blind > 120)
    blind.classList.toggle("dense", a.blind > 120);
  const target = el("target");
  hide(target, g.mode !== "trio" || r !== 1);
  if (!target.hidden) {
    const x = 50 + a.ax * 50 + "%",
      y = 50 - a.ay * 50 + "%";
    if (target.style.left !== x) target.style.left = x;
    if (target.style.top !== y) target.style.top = y;
  }
  const charge = Math.max(a.charge / 50, a.l / 32, a.r / 32);
  html(
    el("aim"),
    "+<small>" +
      (a.down
        ? "NGÃ SẤP"
        : a.guard
          ? "ĐỠ"
          : charge
            ? "GỒNG " + Math.min(100, Math.round(charge * 100)) + "%"
            : a.hold >= 0
              ? (a.boost ? "⚡ " : "") +
                ["Ghế", "Chảo", "Cột", "Bình", "Chậu", "Ớt", "Nước", "Bánh mì"][
                  a.hold
                ]
              : a.dirty
                ? "ĐẤM BẨN"
                : "") +
      "</small>",
  );
  hide(el("result"), g.phase === "fight");
  if (g.phase === "fight") return;
  html(
    el("result"),
    (g.winner < 0
      ? "HÒA"
      : teams[g.winner] + " thắng " + (g.phase === "end" ? "trận" : "hiệp")
    ).toUpperCase(),
  );
}
