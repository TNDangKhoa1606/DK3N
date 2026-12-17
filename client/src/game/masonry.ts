import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { surface, rand, type Kind } from "./surfaces";
import { replaceMesh } from "./assetLoader";
const cube = new T.BoxGeometry(),
  column = new T.CylinderGeometry(0.45, 0.53, 1, 14),
  ring = new T.TorusGeometry(0.48, 0.038, 5, 28, Math.PI * 1.72);
const cloth = new T.PlaneGeometry(1, 1, 30, 8);
const v = cloth.attributes.position;
for (let i = 0; i < v.count; i++) {
  const x = v.getX(i),
    y = v.getY(i);
  v.setZ(i, 0.043 * Math.cos(x * 19) + 0.009 * Math.sin(x * 54 + y * 3));
  if (y < -0.49) v.setY(i, y + rand() ** 6 * 0.14 + Math.abs(x) * 0.16);
}
cloth.computeVertexNormals();
const arch = new T.ExtrudeGeometry(
  (() => {
    const shape = new T.Shape();
    shape.absarc(0, 0, 1.76, 0, Math.PI / 12 - 0.012, false);
    shape.absarc(0, 0, 1.29, Math.PI / 12 - 0.012, 0, true);
    shape.closePath();
    return shape;
  })(),
  { depth: 1.36, bevelEnabled: false, curveSegments: 2 },
);
export async function masonry(world: T.Scene) {
  const walls = new T.Group(),
    gates: Promise<unknown>[] = [];
  const add = (
    parent: T.Object3D,
    kind: Kind,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: T.BufferGeometry = cube,
  ) => {
    const m = new T.Mesh(geo, surface(kind));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.userData.kind = kind;
    parent.add(m);
    return m;
  };
  for (let j = 0; j < 4; j++) {
    const side = new T.Group();
    walls.add(side);
    side.rotation.y = (j * Math.PI) / 2;
    const stone = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      geo?: T.BufferGeometry,
    ) => add(side, "stone", x, y, z, w, h, d, geo);
    stone(0, 1, -14.54, 24, 2, 1);
    stone(0, 2, -14.43, 24, 0.22, 1.24);
    stone(12.48, 1, -12.48, 4.55, 2.14, 1).rotation.y = -Math.PI * 0.25;
    for (let i = 0; i < 6; i++) {
      const z = -14.95 - i * 0.66,
        y = 2.1 + i * 0.36;
      for (let j = -4; j <= 4; j++) {
        const block = stone(4 * j, y + rand() * 0.045, z, 3.98, 0.51, 0.77);
        block.rotation.z = (rand() - 0.5) * 0.012;
      }
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 3.55;
      stone(x, 5.33, -18.4, 1.02, 2.6, 1.56);
      stone(x, 6.48, -18.4, 1.28, 0.28, 1.8);
      stone(x, 4.33, -18.4, 1.34, 0.38, 1.86);
      if (i < 5)
        for (let k = 0; k < 12; k++)
          stone(x + 1.775, 6.55, -19.1, 1, 1, 1, arch).rotation.z =
            (k * Math.PI) / 12;
      if (i % 2 === 0) {
        add(side, "wood", x, 9.04, -17.18, 2.06, 0.09, 0.09);
        add(side, "cloth", x, 6.69, -17.16, 1.57, 4.67, 0.98, cloth);
      }
    }
    stone(0, 8.63, -18.45, 37, 1.09, 1.6);
    stone(0, 9.18, -18.45, 37, 0.29, 2.1);
    for (let i = -7; i <= 7; i++)
      stone(i * 2.36, 9.58, -18.55, 1.58, 0.59, 0.85);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = s * (2.59 + 4.34 * i),
          h = i === 0 ? 4.94 : i === 1 ? 3.11 : 2.5;
        stone(x, 0.31, -14, 0.98, 0.62, 1.14);
        stone(x, h * 0.5, -14, 0.94, h, 0.94, column);
        stone(x, h - 0.24, -14, 1.12, 0.19, 1.12, column);
        stone(x, h, -14, 1.31, 0.34, 1.31).rotation.z =
          (i === 1 ? 0.14 : 0) * s;
      }
      for (let i = 0; i < 21; i++)
        add(
          side,
          "iron",
          s * (i * 0.58 + 0.28),
          0.012,
          -13.66,
          0.535,
          0.025,
          0.19,
        );
      const barrel = add(
        side,
        "wood",
        s * 5.74,
        0.6,
        -13.87,
        0.91,
        1.2,
        0.91,
        column,
      );
      barrel.rotation.z = 0.04 * s;
      for (const h of [0.15, 0.88])
        add(side, "iron", s * 5.74, h, -13.87, 0.99, 0.082, 0.99, column);
    }
    const wheel = new T.Group();
    side.add(wheel);
    wheel.position.set(-4.7, 0.71, -13.53);
    wheel.rotation.x = -0.26;
    add(wheel, "wood", 0, 0, 0, 1.58, 1.58, 1.56, ring);
    for (let i = 0; i < 4; i++)
      add(wheel, "wood", 0, 0, 0, 1.38, 0.069, 0.076).rotation.z = i * 0.785;
    add(wheel, "iron", 0, 0, 0, 0.25, 0.25, 0.36);
    // Lean an iron-rimmed wooden shield against the weathered base.
    const shield = new T.Group();
    side.add(shield);
    shield.position.set(7.72, 0.58, -13.49);
    shield.rotation.set(-0.42, -0.21, 0.06);
    const disk = new T.CylinderGeometry(0.5, 0.5, 1, 20);
    add(shield, "iron", 0, 0, 0, 1.04, 0.076, 1.24, disk).rotation.x =
      Math.PI / 2;
    add(shield, "wood", 0, 0, 0.043, 0.974, 0.044, 1.16, disk).rotation.x =
      Math.PI / 2;
    add(shield, "iron", 0, 0, 0.08, 0.31, 0.135, 0.31, column).rotation.x =
      Math.PI / 2;
    stone(-8, 0.29, -13.54, 1.37, 0.6, 0.57, column).rotation.z = 1.52;
    const gate = new T.Group();
    world.add(gate);
    gate.rotation.y = side.rotation.y;
    const socket = new T.Group();
    socket.position.z = -13.98;
    gate.add(socket);
    for (let i = -6; i <= 6; i++) {
      add(socket, "wood", i * 0.31, 2.2, 0, 0.3, 4.4, 0.21);
      add(socket, "iron", i * 0.31, 2.21, 0.155, 0.072, 4.42, 0.11);
    }
    for (const y of [0.54, 2.28, 3.88])
      add(socket, "iron", 0, y, 0.16, 4.26, 0.15, 0.14);
    add(socket, "stone", 0, 4.49, 0, 4.73, 0.47, 1.15);
    gates.push(
      replaceMesh(socket, "arch").then((model) => {
        if (!model) walls.add(gate);
      }),
    );
    add(side, "iron", 11.8, 0.78, -11.8, 0.26, 1.56, 0.26, column);
    add(side, "iron", 11.8, 1.39, -11.8, 0.82, 0.42, 0.82, column).rotation.z =
      Math.PI;
    stone(11.8, 0.17, -11.8, 0.83, 0.34, 0.83);
  }
  await Promise.all(gates);
  walls.updateMatrixWorld(true);
  const parts = new Map<Kind, T.BufferGeometry[]>();
  const normal = new T.Vector3();
  walls.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    const kind = m.userData.kind as Kind;
    const geo = m.geometry.index
      ? m.geometry.toNonIndexed()
      : m.geometry.clone();
    geo.applyMatrix4(m.matrixWorld);
    geo.clearGroups();
    const { position: p, uv, normal: n } = geo.attributes;
    const colors = new Float32Array(p.count * 3);
    const tone = 0.78 + rand() * 0.33;

    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      normal.fromBufferAttribute(n, i);
      if (kind !== "cloth") {
        const top = Math.abs(normal.y) > 0.78;
        const u = top ? x : Math.abs(normal.x) > Math.abs(normal.z) ? z : x;
        const scale = kind === "stone" ? 3.48 : 1.44;
        uv.setXY(i, u / scale, (top ? z : y) / scale);
      }
      const damp = Math.min(1, Math.max(0, y / 1.23));
      const a = tone * (0.33 + damp * 0.67) * (normal.y < -0.5 ? 0.65 : 1);
      colors.set(
        [a * (0.84 + 0.16 * damp), a, a * (0.78 + 0.22 * damp)],
        i * 3,
      );
    }
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    if (!parts.has(kind)) parts.set(kind, []);
    parts.get(kind)!.push(geo);
  });
  for (const [kind, geos] of parts) {
    const mat = surface(kind).clone();
    mat.vertexColors = true;
    if (kind === "cloth") mat.side = T.DoubleSide;
    const mesh = new T.Mesh(mergeGeometries(geos), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    world.add(mesh);
    for (const geo of geos) geo.dispose();
  }
}
export function floor(world: T.Scene) {
  const ground = new T.Mesh(new T.PlaneGeometry(36, 36), surface("sand"));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);
  const stones = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshStandardMaterial({ roughness: 0.95 }),
    1150,
  );
  const dummy = new T.Object3D(),
    color = new T.Color();
  for (let i = 0; i < stones.count; i++) {
    const radius = 0.009 + rand() ** 4 * 0.074;
    dummy.position.set(rand() * 27 - 13.5, 0.003, rand() * 27 - 13.5);
    dummy.scale.set(radius, 0.37 * radius, radius * (0.57 + rand()));
    dummy.rotation.set(rand() * 0.45, rand() * 6, 0);
    dummy.updateMatrix();
    stones.setMatrixAt(i, dummy.matrix);
    stones.setColorAt(
      i,
      color.setHex(i % 3 ? 0x846449 : 0xb9986f).multiplyScalar(0.42 + rand()),
    );
  }
  stones.receiveShadow = true;
  world.add(stones);
}
