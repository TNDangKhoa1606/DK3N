import * as T from "three";
let seed = 137;
export function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
export function canvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
}
export type Kind = "sand" | "stone" | "iron" | "wood" | "cloth" | "wear";
const cache = new Map<Kind, T.MeshStandardMaterial>();
const colors = {
  sand: "#b98c59",
  stone: "#a99a84",
  iron: "#5a4a40",
  wood: "#623b21",
  cloth: "#84242a",
  wear: "#efe9df",
};
function tex(d: CanvasRenderingContext2D, srgb = false) {
  const m = new T.CanvasTexture(d.canvas);
  m.wrapS = m.wrapT = T.RepeatWrapping;
  m.anisotropy = 4;
  if (srgb) m.colorSpace = T.SRGBColorSpace;
  return m;
}
// Tileable, multiscale grain. A single packed map stores relief in R and roughness in G.
export function surface(kind: Kind) {
  const cached = cache.get(kind);
  if (cached) return cached;
  const n = kind === "sand" ? 1024 : 512,
    d = canvas(n);
  d.fillStyle = colors[kind];
  d.fillRect(0, 0, n, n);
  const wood = kind === "wood",
    sand = kind === "sand",
    stone = kind === "stone",
    metal = kind === "iron",
    cloth = kind === "cloth";
  for (let f = 4; f <= n; f *= 2) {
    const w = f,
      h = wood ? Math.max(2, f >> 4) : f;
    const noise = canvas(w + 2, h + 2),
      data = noise.createImageData(w + 2, h + 2);
    for (let y = 0; y < h + 2; y++)
      for (let x = 0; x < w + 2; x++) {
        const i = (y * (w + 2) + x) * 4,
          v =
            x >= w || y >= h
              ? data.data[((y % h) * (w + 2) + (x % w)) * 4]
              : rand() * 255;
        data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
        data.data[i + 3] = 255;
      }
    noise.putImageData(data, 0, 0);
    d.globalCompositeOperation = "overlay";
    d.globalAlpha =
      (f === n ? 0.48 : sand ? 0.16 : 0.27) * (kind === "wear" ? 0.55 : 1);
    d.drawImage(noise.canvas, 0.5, 0.5, w, h, 0, 0, n, n);
  }
  d.globalAlpha = 1;
  d.globalCompositeOperation = "source-over";
  function path(
    x: number,
    y: number,
    dx: number,
    dy: number,
    steps: number,
    jitter: number,
    color: string,
    width: number,
  ) {
    d.beginPath();
    d.moveTo(x, y);
    for (let i = 0; i < steps; i++) {
      x += dx + (rand() - 0.5) * jitter;
      y += dy + (rand() - 0.5) * jitter;
      d.lineTo(x, y);
    }
    d.strokeStyle = color;
    d.lineWidth = width;
    d.stroke();
  }
  if (stone) {
    for (let row = 0; row < 5; row++)
      for (let col = -1; col < 3; col++) {
        const x = ((col + (row % 2) * 0.5) * n) / 3,
          y = (row * n) / 5;
        d.fillStyle = rand() > 0.5 ? "#422f1e20" : "#ffe5af19";
        d.fillRect(x, y, n / 3, n / 5);
        d.strokeStyle = "#fbe6c979";
        d.lineWidth = 3;
        d.strokeRect(x + 2, y + 3, n / 3 - 4, n / 5 - 5);
        d.strokeStyle = "#30271ec7";
        d.lineWidth = 3;
        d.strokeRect(x, y, n / 3, n / 5);
        for (let i = 0; i < 17; i++)
          d.fillRect(x + rand() * 171, y + rand() * 3, rand() * 12, rand() * 6);
        if (rand() < 0.6)
          path(x + rand() * 161, y, 1, 3, 19, 6, "#21190f94", 1.3);
      }
  }
  if (sand) {
    for (let i = 0; i < 320; i++) {
      const x = rand() * n,
        y = rand() * n;
      d.beginPath();
      d.moveTo(x, y);
      d.bezierCurveTo(x + 26, y - 9, x + 49, y + 6, x + 83, y - 6);
      d.strokeStyle = "#59341426";
      d.lineWidth = rand() * 3 + 0.5;
      d.stroke();
    }
    for (const radius of [362, 463]) {
      d.beginPath();
      d.arc(512, 512, radius, 0, 7);
      for (const [width, alpha] of [
        [25, 0.09],
        [14, 0.14],
        [6, 0.19],
      ]) {
        d.lineWidth = width;
        d.strokeStyle = "rgba(50,28,14," + alpha + ")";
        d.stroke();
      }
    }
    for (let i = 0; i < 28; i++)
      path(
        120 + rand() * 780,
        120 + rand() * 680,
        rand() * 7 - 3,
        6,
        14,
        3,
        "#43261323",
        rand() * 9,
      );
  }
  if (metal || wood || kind === "wear") {
    for (let i = 0; i < 610; i++)
      path(
        rand() * n,
        rand() * n,
        wood ? 0 : rand() * 3 - 1.5,
        rand() * 4,
        7,
        1,
        rand() < 0.5 ? "#1c140d47" : "#ffe2bb57",
        rand() * 1.7,
      );
    if (metal)
      for (let i = 0; i < 110; i++) {
        const x = rand() * n,
          y = rand() * n;
        for (let j = 0; j < 60; j++) {
          d.fillStyle = j % 2 ? "#ae4e1f90" : "#321e16a1";
          d.fillRect(x + rand() * 21, y + rand() * 34, rand() * 5, rand() * 5);
        }
      }
  }
  if (cloth) {
    for (let i = 0; i < n; i++) {
      const light = Math.sin(i * 0.08) + Math.sin(i * 0.031);
      d.fillStyle =
        light > 0
          ? "rgba(255,150,96," + light * 0.13 + ")"
          : "rgba(24,6,3," + -light * 0.31 + ")";
      d.fillRect(i, 0, 1, n);
      if (i % 3 === 0) {
        d.fillStyle = "#00000025";
        d.fillRect(0, i, n, 1);
      }
    }
    d.strokeStyle = "#c8955788";
    d.lineWidth = 6;
    d.strokeRect(40, -10, 432, 488);
    d.save();
    d.translate(256, 237);
    d.scale(1, 0.48);
    d.rotate(0.785);
    d.strokeRect(-88, -88, 176, 176);
    d.restore();
  }
  for (let i = 0; i < (sand ? 14000 : 4100); i++) {
    const x = rand() * n,
      y = rand() * n,
      r = rand() ** 4 * (sand ? 4 : 2) + 0.5;
    d.fillStyle = i % 3 ? "#21140054" : "#fff2cd64";
    d.fillRect(x, y, r, r * 0.72);
  }
  const relief = canvas(n),
    data = d.getImageData(0, 0, n, n);
  for (let i = 0; i < data.data.length; i += 4) {
    const a = data.data,
      lum = a[i] * 0.35 + a[i + 1] * 0.55 + a[i + 2] * 0.1;
    a[i] = lum;
    a[i + 1] = metal ? 254 - lum : 255 - lum * 0.32;
    a[i + 2] = 0;
  }
  relief.putImageData(data, 0, 0);
  const map = tex(d, true),
    packed = tex(relief);
  if (sand) {
    map.repeat.setScalar(4);
    packed.repeat.copy(map.repeat);
  }
  const mat = new T.MeshStandardMaterial({
    map,
    bumpMap: packed,
    roughnessMap: packed,
    bumpScale: sand ? 0.022 : stone ? 0.045 : 0.009,
    metalness: metal ? 0.83 : 0,
    roughness: metal ? 0.74 : 1,
  });
  cache.set(kind, mat);
  return mat;
}
