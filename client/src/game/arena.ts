import { surface } from "./surfaces";
import * as T from "three";
export const world = new T.Scene();
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(0.5, 12, 8),
  cyl = new T.CylinderGeometry(0.5, 0.5, 1, 16);
const mats = new Map<string, T.MeshStandardMaterial>();
export function group(p: T.Object3D, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  p.add(o);
  o.position.set(x, y, z);
  return o;
}
export function part(
  p: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  shape = 0,
) {
  if (!mats.has(c))
    mats.set(
      c,
      c === "stone" || c === "sand"
        ? surface(c)
        : new T.MeshStandardMaterial({ color: c }),
    );
  const o = new T.Mesh([cube, sphere, cyl][shape], mats.get(c));
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.userData.primitive = true;
  o.receiveShadow = true;
  p.add(o);
  return o;
}
export const gold = "#ffb42a",
  dark = "#352532";
