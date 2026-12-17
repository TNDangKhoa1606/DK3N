import * as T from "three";
import { group, part } from "./arena";
import { form, skin, fabric, pants } from "./anatomy";
// Shared tapered, rounded phalanx mesh with its origin on the joint.
const model = form(
  new T.Group(),
  [
    [-0.23, 0, 0],
    [-0.12, 0.45, 0.43],
    [0.02, 0.51, 0.49],
    [0.36, 0.47, 0.46],
    [0.76, 0.46, 0.44],
    [0.94, 0.46, 0.43],
    [1.09, 0.34, 0.32],
    [1.19, 0, 0],
  ],
  skin,
  10,
);
const nailColor = "#d49e86";
export function hand(parent: T.Group, s: number) {
  const wrist = group(parent);
  form(
    wrist,
    [
      [-0.016, 0.025, 0.018],
      [0, 0.032, 0.021],
      [0.035, 0.043, 0.023],
      [0.065, 0.047, 0.019],
      [0.087, 0.044, 0.016],
      [0.096, 0.033, 0.01],
      [0.1, 0, 0],
    ],
    skin,
    18,
  );
  const digits: {
    base: T.Group;
    links: T.Group[];
    i: number;
    thumb: boolean;
  }[] = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4;
    const base = group(
      wrist,
      s * (thumb ? -0.029 : (i - 1.5) * 0.022),
      thumb ? 0.03 : 0.083 + (i === 1 ? 0.006 : i === 3 ? -0.009 : 0),
      thumb ? -0.004 : 0,
    );
    const length = [0.084, 0.092, 0.086, 0.07, 0.071][i],
      width = thumb ? 0.025 : i === 3 ? 0.017 : 0.021;
    let anchor = base;
    const links = [];
    for (let j = 0; j < 3; j++) {
      const len = length * [0.46, 0.3, 0.24][j];
      const bone = group(anchor);
      const seg = model.clone();
      seg.scale.set(width * (1 - j * 0.07), len, width * (1 - j * 0.09));
      seg.userData.primitive = true;
      bone.add(seg);
      if (j === 2)
        part(
          bone,
          nailColor,
          0,
          len * 0.55,
          width * 0.38,
          width * 0.59,
          len * 0.66,
          0.0024,
          1,
        );
      if (j === 0 && !thumb) {
        part(
          wrist,
          "#c48669",
          s * (i - 1.5) * 0.021,
          0.082 + (i === 1 ? 0.004 : 0),
          0.006,
          0.022,
          0.024,
          0.016,
          1,
        );
        const tendon = part(
          wrist,
          "#c58d72",
          s * (i - 1.5) * 0.016,
          0.054,
          0.017,
          0.006,
          0.065,
          0.0035,
          1,
        );
        tendon.rotation.z = -s * (i - 1.5) * 0.18;
      }
      links.push(bone);
      anchor = group(bone, 0, len, 0);
    }
    digits.push({ base, links, i, thumb });
  }
  return {
    wrist,
    curl(amount: number) {
      for (const { base, links, i, thumb } of digits) {
        base.rotation.z = thumb
          ? s * (0.89 - 1.84 * amount)
          : -s * (i - 1.5) * (0.19 - 0.16 * amount);
        base.rotation.y = thumb ? s * (0.25 + amount * 0.15) : 0;
        for (let j = 0; j < 3; j++)
          links[j].rotation.x = -(thumb
            ? 0.16 + amount * 0.36
            : 0.045 + amount * (j === 1 ? 1.72 : 1.3));
      }
    },
  };
}
export function forearm(parent: T.Group) {
  const arm = group(parent);
  form(
    arm,
    [
      [0, 0.039, 0.037],
      [0.1, 0.047, 0.043],
      [0.27, 0.052, 0.048],
      [0.52, 0.044, 0.038],
      [0.83, 0.032, 0.026],
      [0.95, 0.032, 0.023],
      [1, 0.031, 0.021],
    ],
    skin,
  );
  return arm;
}
const axis = new T.Vector3(0, 1, 0),
  delta = new T.Vector3();
export function connectArm(arm: T.Group, elbow: T.Vector3, wrist: T.Vector3) {
  delta.subVectors(wrist, elbow);
  arm.position.copy(elbow);
  arm.scale.y = delta.length();
  arm.quaternion.setFromUnitVectors(axis, delta.normalize());
}
export function shoe(parent: T.Group) {
  part(parent, "#2d211e", 0, -0.405, -0.057, 0.127, 0.123, 0.269, 1);
  part(parent, "#151724", 0, -0.449, -0.057, 0.13, 0.041, 0.272, 1);
  for (let i = 0; i < 3; i++)
    part(
      parent,
      "#baaa8e",
      0,
      -0.356 + i * 0.005,
      -0.119 + i * 0.023,
      0.078,
      0.009,
      0.012,
    );
}
export function viewmodel(parent: T.Group, t: number) {
  const root = group(parent),
    boot = group(root);
  form(
    boot,
    [
      [-0.4, 0.056, 0.057],
      [-0.32, 0.069, 0.066],
      [-0.16, 0.074, 0.082],
      [0, 0.078, 0.081],
    ],
    pants,
  );
  shoe(boot);
  const arms = [-1, 1].map((s) => {
    const palm = hand(root, s),
      arm = forearm(root),
      elbow = new T.Vector3();
    part(arm, fabric[t], 0, 0.105, 0, 0.116, 0.21, 0.116, 2);
    part(arm, t ? "#af3546" : "#f0e6d5", 0, 0.21, 0, 0.117, 0.036, 0.117, 2);
    return { s, palm, arm, elbow };
  });
  return {
    root,
    grip: arms[1].palm.wrist,
    pose(
      a: import("../../../shared/game").Body,
      time: number,
      wipe: number,
      sway: number,
      fall: number,
    ) {
      const kick = Math.sin(Math.min(1, a.kick / 24) * Math.PI);
      boot.visible = kick > 0.12;
      boot.position.set(0.155, -0.86 + kick * 0.51, -0.24);
      boot.rotation.x = kick * 1.98;
      for (const { s, palm, arm, elbow } of arms) {
        const fist = s < 0 ? a.left : a.right,
          loading = s < 0 ? a.l : a.r;
        const hit = Math.pow(Math.sin(Math.PI * Math.min(1, fist / 21)), 1.35);
        const hold = s === 1 && a.hold >= 0 && fall < 0.2,
          block = a.guard ? 1 : 0;
        const bob = a.moving
          ? Math.sin(time * 11) * s * 0.018
          : 0.006 * Math.sin(time * 2.35 + s * 0.38);
        const w = palm.wrist;
        const pull = Math.min(1, loading / 28);
        w.position.set(
          s * (0.239 - 0.14 * hit - 0.15 * block + 0.045 * fall) +
            a.ax * 0.12 +
            sway,
          -0.194 +
            bob +
            hit * 0.155 +
            block * 0.17 +
            a.ay * 0.08 +
            0.012 * pull +
            0.034 * fall,
          -0.355 - hit * 0.35 + pull * 0.028 - 0.1 * fall,
        );
        w.rotation.set(
          -0.74 - hit * 0.8 - 0.19 * pull,
          -s * 0.22,
          s * (0.23 + hit * 0.21 + fall * 2.76),
          "ZXY",
        );
        let curl = hold
          ? 0.73
          : Math.max(
              0.04,
              Math.min(1, fist * 0.56),
              Math.min(1, loading * 0.18),
            );
        if (hold) {
          w.position.set(0.172, -0.153, -0.398);
          w.rotation.set(-0.47, -0.32, -0.15);
        }
        if (wipe > 0 && s === 1) {
          w.position.set(
            0.26 * Math.cos(wipe * 6.28),
            -0.205 + 0.161 * Math.sin(wipe * Math.PI),
            -0.235,
          );
          w.rotation.set(-0.26, 0, 0.41 * Math.sin(wipe * 6.28));
          curl = 0;
        }
        if (fall > 0.4) {
          curl = 0;
          w.rotation.set(-1.23, Math.PI + s * 0.2, s * 0.15, "ZXY");
          w.position.set(s * 0.209, -0.083, -0.376);
        }
        palm.curl(curl);
        elbow.set(s * 0.369, -0.411 + fall * 0.285, -0.071);
        connectArm(arm, elbow, w.position);
      }
    },
  };
}
