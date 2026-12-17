import { reconcile } from "./game/motion";
import "./style.css";
import { display } from "./game/hud";
import { roles, teams, type State, type Mode } from "../../shared/game";
import { connect, id, send } from "./game/network";
import { draw, syncScene } from "./game/scene";
const main = document.querySelector("main")!,
  hud = document.querySelector("aside")!;
main.innerHTML =
  '<div class="brand">◆　 ĐẤU TRƯỜNG LAN　 ◆</div><h1>MỘT XÁC <em>BA HỒN</em></h1><input maxlength="18" placeholder="Tên đấu sĩ"><label id="portrait">Ảnh mặt Miệng · 256 × 256<input type="file" accept="image/png,image/jpeg,image/webp"></label><button id="clearFace" hidden>Xóa ảnh</button><section></section><small>Chọn vai rồi bấm Sẵn sàng　•　Chủ phòng bắt đầu trận</small>';
const name = main.querySelector("input")!,
  section = main.querySelector("section")!;
let last = "",
  state: State,
  team = 0;
function lobby(g: State) {
  const hash = JSON.stringify([g.players, g.mode]);
  if (hash === last) return;
  last = hash;
  const host = g.players[0].id === id,
    p = g.players.find((p) => p.id === id)!;
  section.replaceChildren();
  function button(
    label: string,
    click: () => void,
    disabled = false,
    active = false,
    parent: HTMLElement = section,
  ) {
    const el = document.createElement("button");
    el.textContent = label;
    el.disabled = disabled;
    el.classList.toggle("active", active);
    el.onclick = click;
    parent.append(el);
  }
  for (const mode of ["trio", "duo", "solo"] as Mode[])
    button(
      { trio: "3v3", duo: "2v2", solo: "Solo Debug" }[mode],
      () => send("mode", { mode }),
      !host,
      mode === g.mode,
    );
  const row = document.createElement("div");
  section.append(row);
  teams.forEach((s, t) => {
    const col = document.createElement("article");
    row.append(col);
    col.innerHTML = "<b>ĐỘI " + s.toUpperCase() + "</b>";
    if (t && g.mode === "solo") {
      col.append("Bot tập đánh");
      return;
    }
    roles[g.mode].forEach((role, r) => {
      const q = g.players.find((q) => q.t === t && q.r === r);
      button(
        role + " • " + (q ? q.name + (q.ready ? " ✓" : "") : "Trống"),
        () => send("join", { t, r, name: name.value }),
        !!q && q !== p,
        q === p,
        col,
      );
    });
  });
  button(
    p.ready ? "Hủy sẵn sàng" : "Sẵn sàng",
    () => send("ready"),
    p.r < 0,
    p.ready,
  );
  if (host)
    button(
      "Bắt đầu",
      () => send("start"),
      g.players.filter((p) => p.ready).length !==
        (g.mode === "solo" ? 1 : roles[g.mode].length * 2),
    );
}
connect((g) => {
  state = g;
  syncScene(g);
  const p = g.players.find((p) => p.id === id)!;
  team = Math.max(0, p.t);
  reconcile(g, p);
  if (main.hidden !== (g.phase !== "lobby")) {
    main.hidden = g.phase !== "lobby";
    hud.hidden = !main.hidden;
  }
  if (!main.hidden) {
    if (document.pointerLockElement) document.exitPointerLock();

    lobby(g);
  } else {
    last = "";
    display(g, p, team);
  }
});
const interval = 1000 / 60;
let nextFrame = 0;
function frame(t: number) {
  requestAnimationFrame(frame);
  if (t + 1 < nextFrame) return;
  nextFrame = (t - nextFrame > interval ? t : nextFrame) + interval;
  if (state) draw(state, team);
}
requestAnimationFrame(frame);
const upload = document.querySelector<HTMLInputElement>("#portrait input")!,
  clear = document.getElementById("clearFace")!;
upload.onchange = async () => {
  const file = upload.files?.[0];
  if (!file) return;
  try {
    const image = await createImageBitmap(file);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const size = Math.min(image.width, image.height);
    c.getContext("2d")!.drawImage(
      image,
      (image.width - size) / 2,
      (image.height - size) / 2,
      size,
      size,
      0,
      0,
      256,
      256,
    );
    image.close();
    send("portrait", { portrait: c.toDataURL("image/jpeg", 0.8) });
    clear.hidden = false;
  } catch {
    alert("Không đọc được ảnh. Hãy chọn JPEG, PNG hoặc WebP.");
  }
};
clear.onclick = () => {
  upload.value = "";
  clear.hidden = true;
  send("portrait", { portrait: "" });
};
