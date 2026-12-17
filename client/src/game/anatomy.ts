import * as T from "three";
import { part, group } from "./arena";
export const skin = "#ba795c",
  fabric = ["#152e56", "#791e2a"],
  pants = "#31333c";
function complexion() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const d = c.getContext("2d")!;
  d.fillStyle = skin;
  d.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26000; i++) {
    d.fillStyle = i % 2 ? "#80331c14" : "#ffe8c819";
    d.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
  }
  for (const y of [8, 89, 172, 245]) {
    const grad = d.createLinearGradient(0, y - 17, 0, y + 17);
    grad.addColorStop(0, "#642f2000");
    grad.addColorStop(0.5, "#6b281a49");
    grad.addColorStop(1, "#70321700");
    d.fillStyle = grad;
    d.fillRect(0, y - 17, 256, 34);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.61,
    bumpMap: map,
    bumpScale: 0.00065,
  });
}
const complexionMat = complexion();
const mat = new Map<string, T.MeshStandardMaterial>([[skin, complexionMat]]);
// Cross sections in metres: elevation, half-width, depth radius, sagittal offset.
export function form(
  parent: T.Object3D,
  rows: number[][],
  color: string | T.MeshStandardMaterial,
  n = 20,
) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d, z = 0] = rows[j];
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * 2 * Math.PI;
      pos.push(-w * Math.sin(a), y, z - d * Math.cos(a));
      uv.push(
        i / n,
        (y - rows[0][0]) / (rows[rows.length - 1][0] - rows[0][0]),
      );
      if (i < n && j) {
        const b = j * (n + 1) + i;
        indices.push(b - n - 1, b - n, b, b, b - n, b + 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  if (typeof color === "string" && !mat.has(color))
    mat.set(color, new T.MeshStandardMaterial({ color, roughness: 0.68 }));
  const mesh = new T.Mesh(
    geo,
    typeof color === "string" ? mat.get(color)! : color,
  );
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export function shirt(parent: T.Group, t: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const d = c.getContext("2d")!;
  d.fillStyle = fabric[t];
  d.fillRect(0, 0, 512, 512);
  if (t) {
    for (let i = 0; i < 512; i += 52) {
      d.fillStyle = "#320f1f77";
      d.fillRect(i, 0, 15, 512);
      d.fillRect(0, i, 512, 15);
      d.fillStyle = "#eca89877";
      d.fillRect(i + 24, 0, 2, 512);
      d.fillRect(0, i + 24, 512, 2);
    }
    d.fillStyle = "#601825";
    d.fillRect(250, 0, 12, 512);
  } else {
    d.fillStyle = "#f0ece1";
    for (let y = 0; y < 512; y += 64) d.fillRect(0, y, 512, 23);
  }
  for (let x = 0; x < 512; x += 3) {
    d.fillStyle = "#1b10121a";
    d.fillRect(x, 0, 1, 512);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshStandardMaterial({ map, roughness: 0.94 });
  form(
    parent,
    [
      [-0.03, 0, 0],
      [-0.026, 0.177, 0.125],
      [0.034, 0.18, 0.127],
      [0.05, 0.171, 0.122],
      [0.074, 0.184, 0.136],
      [0.18, 0.17, 0.133, -0.008],
      [0.3, 0.185, 0.133],
      [0.41, 0.212, 0.136],
      [0.48, 0.222, 0.119],
      [0.505, 0.205, 0.108],
      [0.53, 0.125, 0.084],
      [0.55, 0.075, 0.071],
      [0.548, 0, 0],
    ],
    material,
    32,
  );
  if (t) {
    for (let i = 0; i < 6; i++)
      part(
        parent,
        "#edd5b2",
        0,
        0.084 + i * 0.073,
        -0.138,
        0.012,
        0.012,
        0.008,
        1,
      );
    for (const s of [-1, 1]) {
      const collar = group(parent, s * 0.062, 0.49, -0.104);
      collar.rotation.z = s * 0.48;
      collar.rotation.x = 0.23;
      form(
        collar,
        [
          [-0.061, 0.001, 0.003],
          [-0.006, 0.049, 0.012],
          [0.055, 0.035, 0.019],
          [0.06, 0, 0],
        ],
        "#962935",
        8,
      );
    }
  } else part(parent, fabric[t], 0, 0.542, 0, 0.181, 0.033, 0.166, 2);
  return material;
}
export function face(parent: T.Group, t: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  let d = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshStandardMaterial({ map, roughness: 0.42 });
  form(
    parent,
    [
      [-0.111, 0.019, 0.034, -0.045],
      [-0.101, 0.043, 0.055, -0.033],
      [-0.081, 0.062, 0.07, -0.017],
      [-0.047, 0.074, 0.084, -0.005],
      [-0.026, 0.08, 0.093],
      [0.001, 0.081, 0.09, 0.004],
      [0.022, 0.083, 0.099, 0.003],
      [0.061, 0.081, 0.098, 0.006],
      [0.084, 0.075, 0.091, 0.011],
      [0.106, 0.061, 0.074, 0.014],
      [0.123, 0.038, 0.048, 0.014],
      [0.13, 0.013, 0.018, 0.014],
      [0.131, 0, 0, 0.014],
    ],
    material,
    48,
  );
  const details = group(parent),
    jaw = group(parent, 0, -0.064, -0.054),
    bumps = group(parent);
  for (const s of [-1, 1]) {
    part(
      parent,
      skin,
      s * 0.082,
      -0.015,
      0.005,
      0.029,
      0.064,
      0.035,
      1,
    ).rotation.z = -s * 0.2;
    part(parent, "#8c4938", s * 0.088, -0.014, -0.005, 0.016, 0.04, 0.016, 1);
    part(details, "#ac6c55", s * 0.011, -0.033, -0.098, 0.017, 0.013, 0.018, 1);
    part(details, "#351f1a", s * 0.009, -0.037, -0.104, 0.007, 0.004, 0.006, 1);
    part(
      bumps,
      "#b96656",
      s * 0.052,
      0.092 + s * 0.009,
      -0.03,
      0.039,
      0.037,
      0.045,
      1,
    );
  }
  const nose = group(details, 0, 0, -0.084);
  form(
    nose,
    [
      [-0.04, 0.003, 0.01, -0.012],
      [-0.033, 0.014, 0.016, -0.017],
      [-0.026, 0.012, 0.017, -0.018],
      [0.003, 0.008, 0.012, -0.009],
      [0.022, 0.012, 0.009],
    ],
    skin,
    14,
  );
  part(jaw, "#b77b5f", 0, -0.026, -0.009, 0.082, 0.042, 0.054, 1);
  const lower = part(jaw, "#9d5547", 0, -0.006, -0.035, 0.047, 0.01, 0.011, 1);
  let photo: HTMLImageElement | undefined,
    url = "",
    bruise = 0,
    wet = false,
    chipped = false;
  function ellipse(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    rot = 0,
  ) {
    d.fillStyle = color;
    d.beginPath();
    d.ellipse(x, y, w, h, rot, 0, Math.PI * 2);
    d.fill();
  }
  function stain(x: number, y: number, r: number, c: string) {
    const grad = d.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, c);
    grad.addColorStop(1, c.slice(0, 7) + "00");
    d.fillStyle = grad;
    d.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const overlayCanvas = document.createElement("canvas");
  overlayCanvas.width = 512;
  overlayCanvas.height = 256;
  const overlayMap = new T.CanvasTexture(overlayCanvas);
  overlayMap.colorSpace = T.SRGBColorSpace;
  const overlay = new T.Group();
  const mask = form(
    overlay,
    [
      [-0.106, 0.052, 0.087, -0.012],
      [-0.06, 0.084, 0.112, -0.008],
      [0, 0.092, 0.119, -0.006],
      [0.066, 0.091, 0.106],
      [0.131, 0.03, 0.015],
    ],
    new T.MeshStandardMaterial({
      map: overlayMap,
      transparent: true,
      depthWrite: false,
    }),
    32,
  );
  mask.castShadow = false;
  const base = document.createElement("canvas");
  base.width = 512;
  base.height = 256;
  function paint() {
    if (base.dataset.ready) d.drawImage(base, 0, 0);
    else {
      d.fillStyle = skin;
      d.fillRect(0, 0, 512, 256);
      stain(256, 218, 86, "#5f413c78");
      for (const s of [-1, 1]) {
        const x = 256 + s * 33;
        stain(x, 139, 27, "#553327dc");
        stain(x + s * 17, 172, 36, "#b65a4761");
        ellipse(x, 148, 15, 2, "#86453888", s * 0.13);
        ellipse(x, 137, 15, 6, "#4b241c", -s * 0.08);
        ellipse(x, 138, 14, 4.2, "#ddd3ba", -s * 0.08);
        ellipse(x, 137, 5, 5, "#392e25");
        ellipse(x, 138, 3, 3, "#110f12");
        ellipse(x - 2, 136, 1.1, 1.1, "white");
        ellipse(x, 122, 23, 3.1, "#43291f", -s * 0.17);
        ellipse(x + s * 13, 122, 13, 2, "#503024", s * 0.17);
      }
      for (let i = 0; i < 1600; i++) {
        const x = Math.random() * 156 - 78,
          y = Math.random() * 55 + 177;
        if (y > 213 || Math.abs(x) > 35 || y < 195)
          ellipse(256 + x, y, 0.38, 0.57, "#39211642");
      }
      for (let i = 0; i < 3; i++)
        ellipse(256, 91 + i * 7, 29 - i * 3, 0.6, "#86453666");
      ellipse(256, 201, 24, 5, "#834235");
      ellipse(256, 201, 23, 2, "#32191a");
      for (let i = 0; i < 12000; i++)
        ellipse(
          Math.random() * 512,
          Math.random() * 256,
          0.48,
          0.5,
          "#4927132a",
        );
      base.getContext("2d")!.drawImage(canvas, 0, 0);
      base.dataset.ready = "1";
    }
    const normal = d;
    d = overlayCanvas.getContext("2d")!;
    d.clearRect(0, 0, 512, 256);
    if (photo) {
      d.save();
      d.beginPath();
      d.ellipse(256, 153, 87, 91, 0, 0, 7);
      d.clip();
      d.drawImage(photo, 164, 57, 184, 192);
      d.restore();
    }
    if (bruise) {
      stain(256 + bruise * 34, 142, 36, "#320632fa");
      stain(256 + bruise * 43, 166, 30, "#b71929ef");
      ellipse(256 + bruise * 34, 141, 19, 10, "#4c2549a6");
      for (let i = 0; i < 3; i++)
        ellipse(256 - bruise * (38 + i * 6), 164 + i * 2, 1, 9, "#912d2a", 0.7);
      ellipse(248, 188, 2, 14, "#991e20", -0.12);
      ellipse(250, 202, 3, 4, "#a91619");
    }
    if (chipped) {
      ellipse(256, 202, 23, 7, "#411d18");
      for (let i = -3; i <= 3; i++)
        if (i !== 1)
          ((d.fillStyle = "#ffebcb"), d.fillRect(253 + i * 5, 198, 4.5, 6));
    }
    if (wet)
      for (let i = 0; i < 9; i++) {
        const x = 211 + i * 11;
        ellipse(x, 137, 15, 10, "#baffeee6");
        ellipse(x, 164, 4, 20 + (i % 4) * 13, "#d3fff4eb", 0.08);
      }
    d = normal;
    d.drawImage(overlayCanvas, 0, 0);
    overlayMap.needsUpdate = true;
    overlay.visible = !!photo || !!bruise || wet || chipped;
    bumps.visible = !!bruise;
    details.visible = !photo;
    lower.visible = !photo;
    map.needsUpdate = true;
  }
  window.addEventListener("portraits", (e) => {
    const src = (e as CustomEvent).detail[t];
    if (url === src) return;
    url = src;
    photo = undefined;
    paint();
    if (src) {
      const img = new Image();
      img.onload = () => {
        if (src === url) {
          photo = img;
          paint();
        }
      };
      img.src = src;
    }
  });
  paint();
  return {
    jaw,
    overlay,
    update(side: number, foam: boolean, broken: boolean) {
      if (bruise === side && wet === foam && chipped === broken) return;
      bruise = side;
      wet = foam;
      chipped = broken;
      paint();
    },
  };
}
