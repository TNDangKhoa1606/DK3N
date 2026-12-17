import * as T from "three";
import { group, part, world } from "./arena";
import { form, face, shirt, skin, pants, fabric } from "./anatomy";
import { hand, forearm, shoe, viewmodel } from "./hands";
import { loadRig, Spring } from "./humanoidRig";
import { angle, clamp, type Body, type Effect } from "../../../shared/game";
import { sound } from "./audio";
export const actorsRoots: T.Group[] = [];
export function fighter(t: number, prepare: (asset: T.Object3D) => void) {
  const root = group(world),
    remote = group(root),
    model = group(remote),
    hips = group(model, 0, 0.944),
    spine = group(hips),
    neck = group(spine, 0, 0.528),
    head = group(neck, 0, 0.178);
  const portrait = face(head, t),
    shirtMat = shirt(spine, t);
  const view = viewmodel(root, t);
  actorsRoots.push(root);
  const joints: Record<string, T.Group> = {
    hips,
    spine,
    neck,
    head,
    jaw: portrait.jaw,
  };
  form(
    neck,
    [
      [0, 0.072, 0.065],
      [0.035, 0.064, 0.064],
      [0.112, 0.057, 0.058],
      [0.151, 0.069, 0.069],
    ],
    skin,
  );
  part(hips, pants, 0, -0.025, 0, 0.354, 0.224, 0.245, 1);
  part(hips, "#241913", 0, -0.012, 0, 0.363, 0.044, 0.256, 2);
  for (const [name, j] of Object.entries(joints)) j.name = name;
  const limbs = [-1, 1].map((s) => {
    const prefix = s < 0 ? "left" : "right";
    const upper = group(spine, s * 0.202, 0.44),
      elbow = group(upper, 0, -0.291),
      lower = forearm(elbow);
    lower.rotation.x = Math.PI;
    lower.scale.y = 0.254;
    const palm = hand(elbow, s);
    palm.wrist.position.y = -0.251;
    const thigh = group(hips, s * 0.093, -0.033),
      shin = group(thigh, 0, -0.433);
    joints[prefix + "arm"] = upper;
    joints[prefix + "forearm"] = elbow;
    joints[prefix + "hand"] = palm.wrist;
    joints[prefix + "thigh"] = thigh;
    joints[prefix + "shin"] = shin;
    form(
      upper,
      [
        [-0.307, 0.044, 0.044],
        [-0.22, 0.056, 0.058],
        [-0.125, 0.064, 0.068],
        [-0.032, 0.07, 0.078],
        [0.03, 0.065, 0.075],
        [0.061, 0.035, 0.053],
        [0.069, 0.001, 0.001],
      ],
      skin,
    );
    const hem = t ? -0.214 : -0.136;
    form(
      upper,
      [
        [hem, 0.072, 0.077],
        [hem + 0.013, 0.077, 0.082],
        [hem + 0.028, 0.072, 0.077],
        [-0.04, 0.081, 0.092],
        [0.022, 0.074, 0.083],
        [0.059, 0.055, 0.063],
        [0.075, 0.001, 0.001],
      ],
      shirtMat,
    );
    part(upper, fabric[t], 0, hem, 0, 0.15, 0.026, 0.162, 2);
    part(elbow, skin, 0, 0, 0, 0.096, 0.105, 0.096, 1);
    form(
      thigh,
      [
        [-0.446, 0.068, 0.071],
        [-0.411, 0.074, 0.083],
        [-0.354, 0.073, 0.072],
        [-0.2, 0.085, 0.094],
        [-0.092, 0.094, 0.114],
        [0.03, 0.091, 0.108],
      ],
      pants,
    );
    form(
      shin,
      [
        [-0.39, 0.06, 0.059],
        [-0.376, 0.068, 0.07],
        [-0.347, 0.062, 0.062],
        [-0.19, 0.069, 0.077, 0.012],
        [-0.111, 0.076, 0.084, 0.014],
        [0, 0.073, 0.076],
        [0.032, 0.057, 0.064],
      ],
      pants,
    );
    shoe(shin);
    return { s, upper, elbow, palm, thigh, shin, spring: new Spring(155, 6) };
  });
  let rig: Awaited<ReturnType<typeof loadRig>> = null;
  void loadRig(t, remote, joints, portrait.overlay).then((r) => {
    rig = r;
    if (r) prepare(r.asset);
  });
  const orbit = group(remote, 0, 1.9);
  orbit.name = "stars";
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257,
      node = group(orbit, 0.19 * Math.sin(a), 0, 0.19 * Math.cos(a));
    for (let j = 0; j < 3; j++)
      part(node, "#ffbf12", 0, 0, 0, 0.068, 0.019, 0.015).rotation.z =
        (j * Math.PI) / 3;
  }
  const teeth = [0, 1, 2].map((i) => {
    const o = part(root, "#fffdf0", 0, 0, 0, 0.009, 0.016, 0.01);
    o.name = "tooth" + i;
    return o;
  });
  const roll = new Spring(),
    tilt = new Spring(295, 6),
    bend = new Spring(180, 6),
    jaw = new Spring(156, 6),
    swing = new Spring(95, 10);
  const springs = [roll, tilt, bend, jaw, swing, ...limbs.map((l) => l.spring)];
  let last = 0,
    lastYaw = 0,
    hit = -9,
    hard = -9,
    spit = -9,
    wipe = -9,
    side = 0,
    fall = 0,
    phase = 0;
  function reset() {
    for (const s of springs) s.clear();
    last = fall = side = 0;
    hit = hard = spit = wipe = -9;
    portrait.update(0, false, false);
  }
  function event(e: Effect, a: Body) {
    const now = performance.now() / 1000;
    if (e.s === "wipe") wipe = now;
    if (e.s === "spit") spit = now;
    if (e.s !== "hit" || !e.force) return;
    const [x, y, z] = e.force;
    const lateral = x * Math.cos(a.yaw) - z * Math.sin(a.yaw);
    const back = x * Math.sin(a.yaw) + z * Math.cos(a.yaw);
    side = lateral > 0 ? -1 : 1;
    hit = now;
    if (e.heavy) {
      hard = now;
      sound("boing");
    }
    roll.velocity += side * (e.heavy ? 19 : 10) + lateral * 2;
    tilt.velocity += clamp(back * 10 + y * 3, 17);
    bend.velocity += side * (e.heavy ? 5 : 2);
    jaw.velocity = 6;
    for (const l of limbs) l.spring.velocity += l.s * (e.heavy ? 10 : 3);
  }
  const grip = new T.Vector3();
  let rest = 1;
  function pose(a: Body, self: boolean, time: number, camera: T.Camera) {
    const dt = last ? Math.min(0.06, time - last) : 0;
    if (last) swing.velocity += clamp(angle(a.yaw - lastYaw) * 3, 1);
    last = time;
    lastYaw = a.yaw;
    phase += dt * (a.dash ? 18 : 10);
    fall += ((a.down ? 1 : 0) - fall) * (1 - Math.exp(-dt * 13));
    const wave = a.moving ? Math.sin(phase) : 0;
    const twist = angle(a.yaw - a.dir);
    const charge = Math.min(1, a.charge / 50),
      recoil = Math.max(0, 1 - (time - spit) * 5);
    const age = time - hit,
      limp = time - hard < 0.85;
    const r = clamp(roll.step(dt, limp ? side * 1.32 : 0), 1.47),
      p = clamp(tilt.step(dt), 0.8);
    const sway = clamp(swing.step(dt), 0.12),
      wipePhase = Math.min(1, (time - wipe) / 0.72);
    root.position.set(a.x, a.y, a.z);
    remote.visible = !self;
    view.root.visible = self;
    view.root.quaternion.copy(camera.quaternion);
    view.root.position.set(0, camera.position.y - a.y, 0);
    if (self) view.pose(a, time, wipePhase < 1 ? wipePhase : 0, sway, fall);
    remote.rotation.y = a.dir;
    remote.position.y = -0.773 * fall;
    hips.rotation.set(-1.52 * fall, 0, wave * 0.055);
    rest +=
      ((a.moving || a.down || a.y > 0 ? 0 : 1) - rest) *
      (1 - Math.exp(-dt * 10));
    const breath = Math.sin(time * 2.35 + t) * rest;
    const bendKnee = 0.21 * rest + 0.026 * breath;
    hips.position.y =
      0.944 + Math.abs(wave) * 0.024 - 0.9 * (1 - Math.cos(bendKnee));
    spine.position.y = 0.006 * breath;
    spine.rotation.set(
      -0.036 + 0.1 * recoil - 0.05 * rest + 0.012 * breath,
      0.33 * twist,
      clamp(bend.step(dt, limp ? side * 0.33 : 0), 0.47) + wave * 0.063,
      "YXZ",
    );
    neck.rotation.set(
      -0.46 * charge + 0.5 * recoil + p * 0.37,
      0.25 * twist,
      r * 0.48,
      "YXZ",
    );
    head.rotation.set(
      a.pitch + 0.65 * charge - 0.13 * recoil + p * 0.63,
      0.42 * twist,
      r * 0.52 + (a.dodge ? 0.68 : 0),
      "YXZ",
    );
    const squash = age < 0.2 ? Math.sin(age * 31.416) * 0.21 : 0;
    head.scale.set(1 + squash, 1 - squash, 1 + squash * 0.32);
    portrait.jaw.rotation.x = -Math.abs(jaw.step(dt)) - 0.16 * charge;
    if (!self) portrait.update(side, a.blind > 0, a.hp < 40);
    for (const { s, upper, elbow, palm, thigh, shin, spring } of limbs) {
      const kick = s === 1 ? Math.sin((Math.PI * a.kick) / 24) : 0;
      thigh.rotation.x = wave * s * 0.56 + kick * 1.9 + bendKnee;
      thigh.rotation.z = s * 0.082;
      shin.rotation.x =
        -Math.max(0, -wave * s) * 0.64 - 0.34 * kick - 2 * bendKnee;
      const f = s < 0 ? a.left : a.right,
        extend = Math.sin(Math.PI * Math.min(1, f / 21));
      const cover = a.guard ? 1 : 0;
      const ready =
        limp || cover || (s === 1 && (a.hold >= 0 || wipePhase < 1))
          ? 0
          : rest * (1 - extend);
      const wiping =
        s === 1 && wipePhase < 1 ? Math.sin(wipePhase * Math.PI) : 0;
      upper.rotation.set(
        0.39 +
          ready * (0.38 + 0.065 * s + 0.05 * breath) +
          extend * 1.13 +
          s * wave * 0.36 +
          a.ay * 0.39 +
          cover * 0.7 +
          sway +
          wiping * 0.69,
        0.45 * twist - a.ax * 0.51 + wiping * 0.8 + ready * s * 0.24,
        s * 0.24 + clamp(spring.step(dt, limp ? s * 1.12 : 0), 1.47) + sway,
        "YXZ",
      );
      elbow.rotation.x =
        (1 - extend) *
          (0.97 +
            cover * 0.98 +
            wiping * 1.01 +
            Math.min(40, s < 0 ? a.l : a.r) * 0.008) +
        ready * (1.03 + 0.045 * breath);
      palm.wrist.rotation.set(Math.PI - 0.29, 0, s * 0.21);
      palm.curl(
        wiping ? 0 : f || (s === 1 && a.hold >= 0) ? 1 : 0.16 + ready * 0.19,
      );
    }
    model.visible = !rig;
    if (rig && !self) {
      rig.apply(fall);
    }
    orbit.visible = !!a.down || !!a.stun || limp;
    orbit.rotation.y = time * 4;
    if (orbit.visible) {
      (rig?.alignFace ?? head).getWorldPosition(orbit.position);
      remote.worldToLocal(orbit.position);
      orbit.position.y += 0.219;
      for (const star of orbit.children) star.rotation.y = -time * 4;
    }
    for (let i = 0; i < 3; i++) {
      const tooth = teeth[i];
      tooth.visible = !self && age < 0.67;
      if (tooth.visible) {
        const d = 0.1 + age * (0.55 + i * 0.14),
          x = (i - 1) * age * 0.44;
        tooth.position.set(
          x * Math.cos(a.yaw) - d * Math.sin(a.yaw),
          1.585 + age * (1.4 + i * 0.36) - 4.9 * age * age,
          -x * Math.sin(a.yaw) - d * Math.cos(a.yaw),
        );
        tooth.rotation.set(age * 23, i, age * 16);
      }
    }
    if (a.hold >= 0) {
      const palm = self ? view.grip : limbs[1].palm.wrist;
      if (a.hold === 0) grip.set(0.091, 0.115, -0.146);
      else if (a.hold === 1) grip.set(0.13, 0.081, -0.063);
      else grip.set(0, 0.085, -0.064);
      palm.localToWorld(grip);
    }
  }
  return { pose, event, reset, grip };
}
