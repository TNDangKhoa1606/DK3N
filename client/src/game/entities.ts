import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { replaceMesh } from "./assetLoader";
import { kinds } from "../../../shared/game";
import { group, part, world } from "./arena";
import { surface } from "./surfaces";

const bounds = new T.Box3(),
  templates = new Map<number, T.Mesh>();
// Bake local parts and tints once. All copies of a prop share one instance batch.
function build(k: number) {
  const parts: T.BufferGeometry[] = [];
  function add(
    geo: T.BufferGeometry,
    c: string,
    x = 0,
    y = 0,
    z = 0,
    rz = 0,
    rx = 0,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateZ(rz).rotateX(rx).translate(x, y, z);
    const tint = new T.Color(c),
      n = g.attributes.position.count,
      colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tint.toArray(colors, i * 3);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  const box = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    rx = 0,
  ) => add(new RoundedBoxGeometry(w, h, d, 1, 0.014), c, x, y, z, rz, rx);
  const round = (c: string, profile: number[][]) =>
    add(
      new T.LatheGeometry(
        profile.map(([x, y]) => new T.Vector2(x, y)),
        24,
      ),
      c,
    );
  const band = (c: string, r: number, y: number, h: number) =>
    add(new T.CylinderGeometry(r, r, h, 24), c, 0, y);
  const ivory = "#fff6d8";
  if (k === 0) {
    const red = "#b71e19";
    box(red, 0, 0, 0, 0.65, 0.075, 0.59);
    for (const x of [-0.26, 0.26]) {
      for (const z of [-0.23, 0.23])
        box(red, x, -0.2, z, 0.068, 0.43, 0.069, x * 0.27, -z * 0.26);
      box(red, x, 0.25, 0.27, 0.062, 0.54, 0.06, 0, 0.12);
    }
    for (let i = -2; i <= 2; i++)
      box(red, i * 0.087, 0.29, 0.28, 0.054, 0.41, 0.035, 0, 0.12);
    box(red, 0, 0.5, 0.304, 0.6, 0.093, 0.064);
    box(red, 0, 0.11, 0.26, 0.55, 0.05, 0.05);
  } else if (k === 1) {
    round("#b8bfca", [
      [0, -0.053],
      [0.243, -0.053],
      [0.28, -0.043],
      [0.33, 0.06],
      [0.333, 0.08],
      [0.312, 0.08],
      [0.274, -0.009],
      [0.25, -0.022],
      [0, -0.022],
    ]);
    box("#dbdbdf", 0.412, 0.069, 0, 0.28, 0.038, 0.079, 0.19);
    box("#6a5244", 0.613, 0.106, 0, 0.31, 0.068, 0.101, 0.19);
  } else if (k === 2) {
    band("#fffaff", 0.322, 0, 0.62);
    const broken = new T.CylinderGeometry(0.34, 0.34, 0.24, 16);
    const p = broken.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) > 0)
        p.setY(i, 0.11 + p.getX(i) * 0.31 + 0.055 * Math.sin(p.getZ(i) * 28));
    broken.computeVertexNormals();
    add(broken, "#e4dece", 0, 0.4);
    band(ivory, 0.37, -0.28, 0.085);
    box("#efe7db", 0, -0.37, 0, 0.78, 0.1, 0.78);
  } else if (k === 3) {
    round("#bf623b", [
      [0, -0.34],
      [0.16, -0.34],
      [0.17, -0.29],
      [0.27, -0.16],
      [0.301, 0.02],
      [0.286, 0.12],
      [0.24, 0.19],
      [0.139, 0.258],
      [0.14, 0.32],
      [0.18, 0.33],
      [0.18, 0.36],
      [0.118, 0.36],
      [0.114, 0.19],
      [0, 0.12],
    ]);
    band("#71301c", 0.303, 0.019, 0.058);
    band("#f1af67", 0.304, 0.02, 0.019);
  } else if (k === 4) {
    round("#aa4b2a", [
      [0, -0.28],
      [0.187, -0.28],
      [0.275, 0.18],
      [0.305, 0.18],
      [0.305, 0.27],
      [0.25, 0.27],
      [0.243, 0.2],
      [0, 0.18],
    ]);
    band("#402b1c", 0.248, 0.216, 0.037);
    for (let i = -2; i <= 2; i++)
      add(
        new T.SphereGeometry(1, 10, 8).scale(0.066, 0.26, 0.095),
        i % 2 ? "#51662a" : "#748a42",
        i * 0.09,
        0.411 - Math.abs(i) * 0.044,
        (i % 2) * 0.07,
        -i * 0.48,
      );
  } else if (k === 5) {
    add(
      new T.SphereGeometry(1, 14, 10).scale(0.11, 0.28, 0.102),
      "#bc2713",
      0,
      0,
      0,
      0.55,
    );
    box("#475326", -0.156, 0.256, 0, 0.051, 0.153, 0.055, 0.25);
  } else if (k === 6) {
    round("#77bcd0", [
      [0, -0.31],
      [0.108, -0.31],
      [0.13, -0.28],
      [0.13, 0.129],
      [0.116, 0.175],
      [0.062, 0.224],
      [0.055, 0.285],
      [0, 0.285],
    ]);
    for (const y of [-0.257, -0.216, -0.175, 0.115, 0.148])
      band("#99c7d4", 0.134, y, 0.016);
    band("#e6edf3", 0.132, -0.03, 0.186);
    band("#1b5289", 0.133, -0.031, 0.072);
    band("#23738f", 0.064, 0.296, 0.067);
  } else {
    add(new T.SphereGeometry(1, 18, 12).scale(0.435, 0.168, 0.17), "#c98236");
    for (let i = -1; i <= 1; i++)
      add(
        new T.SphereGeometry(1, 10, 8).scale(0.04, 0.022, 0.109),
        "#efbf75",
        i * 0.17,
        0.152 - Math.abs(i) * 0.016,
        0,
        -i * 0.16,
      );
  }
  const mat = surface(k === 1 ? "iron" : k === 2 ? "stone" : "wear").clone();
  mat.vertexColors = true;
  if (k === 0 || k === 6 || k === 5) mat.roughness = k === 6 ? 0.24 : 0.43;
  const mesh = new T.Mesh(mergeGeometries(parts), mat);
  mesh.userData.primitive = true;
  templates.set(k, mesh);
  return mesh;
}
export function prop(k: number) {
  const o = group(world);
  if (k < 0) part(o, "#82ffe1", 0, 0, 0, 0.19, 0.19, 0.33, 1);
  else {
    o.add((templates.get(k) ?? build(k)).clone());
    o.userData.base = -bounds.setFromObject(o, true).min.y;
    void replaceMesh(o, kinds[k]).then((model) => {
      if (!model) return;
      o.remove(model);
      o.userData.base = -bounds.setFromObject(model, true).min.y;
      o.add(model);
    });
  }
  return o;
}
