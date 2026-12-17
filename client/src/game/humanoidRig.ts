import * as T from "three";
import { character } from "./assetLoader";
const aliases: Record<string, string[]> = {
  hips: ["hip", "hips", "pelvis"],
  spine: ["spine01", "spine1", "spine", "spine2", "chest"],
  neck: ["necktwist01", "neck", "neck1"],
  head: ["head", "head1"],
  jaw: ["jawroot", "jaw", "mandible"],
};
for (const side of ["left", "right"])
  for (const [joint, names] of Object.entries({
    arm: ["arm", "upperarm"],
    forearm: ["forearm", "lowerarm"],
    hand: ["hand", "wrist"],
    thigh: ["upleg", "thigh", "upperleg"],
    foot: ["foot"],
    shin: ["leg", "shin", "calf", "lowerleg"],
  })) {
    aliases[side + joint] = names.flatMap((n) => [
      side + n,
      n + side,
      side[0] + n,
      n + side[0],
    ]);
  }
export function detectBones(root: T.Object3D) {
  const names = new Map<string, T.Bone>();
  root.traverse((o) => {
    if (!(o instanceof T.Bone)) return;
    // Sketchfab appends a numeric node ID, separate from Spine01 / Head1 etc.
    let name = o.name
      .replace(/^(?:CC_Base_|ValveBiped_Bip01_)(.+)_\d+$/i, "$1")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace(/^.*mixamorig\d*|^bip\d*|^def/, "");
    if (/^(upperarm|arm|forearm|hand|thigh|shin|leg)$/.test(name)) {
      let owner = o.parent;
      while (owner && !/left|right/i.test(owner.name)) owner = owner.parent;
      if (owner) name = (/left/i.test(owner.name) ? "left" : "right") + name;
      else
        name =
          (o.getWorldPosition(new T.Vector3()).x < 0 ? "left" : "right") + name;
    }
    names.set(name, o);
  });
  const found = new Map<string, T.Bone>();
  for (const [key, opts] of Object.entries(aliases))
    for (const opt of opts) {
      const b = names.get(opt);
      if (b) {
        found.set(key, b);
        break;
      }
    }
  return found;
}
// Transfer local joint deltas in model space, preserving the source bind pose.
export async function loadRig(
  t: number,
  parent: T.Group,
  joints: Record<string, T.Group>,
  overlay: T.Group,
) {
  for (const key of [
    t ? "character_red" : "character_blue",
    "character_default",
  ]) {
    const asset = await character(key);
    if (!asset) continue;
    asset.updateMatrixWorld(true);
    const bones = detectBones(asset);
    if (!bones.has("head") || !bones.has("spine") || !bones.has("leftarm")) {
      if (!bones.size) {
        const pivot = new T.Group(),
          alignFace = new T.Group();
        alignFace.add(overlay);
        pivot.add(asset, alignFace);
        parent.add(pivot);
        alignFace.position.y = 1.65;
        return {
          asset,
          alignFace,
          apply(fall: number) {
            const step = Math.abs(
              joints.leftthigh.rotation.x - joints.rightthigh.rotation.x,
            );
            const reach = Math.max(
              joints.leftarm.rotation.x,
              joints.rightarm.rotation.x,
            );
            pivot.position.y = step * 0.042 + fall * 0.9;
            pivot.rotation.set(
              -fall * 1.53 +
                joints.spine.rotation.x +
                joints.neck.rotation.x * 0.24 -
                Math.max(0, reach - 0.87) * 0.2,
              joints.spine.rotation.y,
              joints.spine.rotation.z +
                joints.neck.rotation.z * 0.58 +
                joints.hips.rotation.z,
            );
          },
        };
      }
      continue;
    }
    const bindings: {
      b: T.Bone;
      driver: T.Group;
      basis: T.Quaternion;
      inverse: T.Quaternion;
      rest: T.Quaternion;
      align: T.Quaternion;
      parentInv: T.Quaternion;
    }[] = [];
    const alignments = new Map<string, T.Quaternion>();
    for (const [name, b] of bones) {
      const driver = joints[name];
      if (!driver) continue;
      const basis = b.getWorldQuaternion(new T.Quaternion());
      const inverse = basis.clone().invert();
      const rest = b.quaternion.clone();
      const align = new T.Quaternion();
      const child = name.endsWith("forearm")
        ? name.replace("forearm", "hand")
        : name.endsWith("arm")
          ? name.replace("arm", "forearm")
          : "";
      const end = bones.get(child);
      if (end) {
        const direction = end
          .getWorldPosition(new T.Vector3())
          .sub(b.getWorldPosition(new T.Vector3()))
          .normalize();
        align.setFromUnitVectors(direction, new T.Vector3(0, -1, 0));
      }
      const parentInv = new T.Quaternion();
      if (name.endsWith("forearm"))
        parentInv
          .copy(
            alignments.get(name.replace("forearm", "arm")) ??
              new T.Quaternion(),
          )
          .invert();
      alignments.set(name, align);
      bindings.push({ b, driver, basis, inverse, rest, align, parentInv });
    }
    const q = new T.Quaternion(),
      local = new T.Quaternion(),
      axis = new T.Vector3(1, 0, 0);
    const baseHeight = asset.position.y;
    const head = bones.get("head")!;
    const offset = head.getWorldPosition(new T.Vector3());
    const alignFace = new T.Group();
    const cc = head.name.startsWith("CC_Base");
    alignFace.position
      .set(0, cc ? 1.64 : 1.645, cc ? 0.023 : -0.03)
      .sub(offset);
    const restHead = head.getWorldQuaternion(new T.Quaternion()).invert();
    alignFace.position.applyQuaternion(restHead);
    const scale = head.getWorldScale(new T.Vector3());
    alignFace.position.divide(scale);
    alignFace.scale.set(1, 1, 1).divide(scale);
    alignFace.quaternion.copy(restHead);
    head.add(alignFace);
    const oldScales = scale.copy(head.scale);

    // Cache the sole vertices once. Only sample this band for ground contact.
    const sample = new T.Vector3();
    const soles: { mesh: T.SkinnedMesh; i: number }[] = [];
    let painted = false;
    asset.traverse((mesh) => {
      if (!(mesh instanceof T.SkinnedMesh)) return;
      const count = mesh.geometry.attributes.position.count;
      const facial = /^(Std_Skin_Head|texture_1)$/.test(mesh.material.name);
      const uv = facial ? new Float32Array(count * 2) : null;
      for (let i = 0; i < count; i++) {
        mesh.getVertexPosition(i, sample).applyMatrix4(mesh.matrixWorld);
        if (uv && sample.z < 0.006 && sample.y > 1.5) {
          uv[2 * i] = 0.5 - sample.x / 0.44;
          uv[2 * i + 1] = 0.46 + (sample.y - (cc ? 1.635 : 1.626)) / 0.243;
        }
        if (sample.y < 0.055) soles.push({ mesh, i });
      }
      if (uv) {
        painted = true;
        // Attach marks to bind-space UVs so they deform with the skin.
        mesh.geometry.setAttribute("faceUV", new T.BufferAttribute(uv, 2));
        const marks = (
          overlay.children[0] as T.Mesh<
            T.BufferGeometry,
            T.MeshStandardMaterial
          >
        ).material.map;
        const material: T.MeshLambertMaterial = mesh.material.clone();
        mesh.material = material;
        material.onBeforeCompile = (shader) => {
          shader.uniforms.marks = { value: marks };
          shader.vertexShader =
            "attribute vec2 faceUV; varying vec2 vFaceUV;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nvFaceUV=faceUV;",
            );
          shader.fragmentShader =
            "uniform sampler2D marks; varying vec2 vFaceUV;\n" +
            shader.fragmentShader.replace(
              "#include <map_fragment>",
              "#include <map_fragment>\nvec4 stain=texture2D(marks,vFaceUV);diffuseColor.rgb=mix(diffuseColor.rgb,stain.rgb,stain.a);",
            );
        };
      }
    });
    if (!painted) alignFace.add(overlay);
    asset.userData.joints = Array.from(bones.keys());
    parent.add(asset);
    return {
      asset,
      alignFace,
      apply(fall: number) {
        asset.position.y = baseHeight;
        for (const {
          b,
          driver,
          basis,
          inverse,
          rest,
          align,
          parentInv,
        } of bindings) {
          local.copy(driver.quaternion);
          if (driver === joints.lefthand || driver === joints.righthand)
            local.setFromAxisAngle(axis, driver.rotation.x - Math.PI);
          q.copy(inverse)
            .multiply(parentInv)
            .multiply(local)
            .multiply(align)
            .multiply(basis);
          b.quaternion.copy(rest).multiply(q);
          if (driver === joints.head)
            b.scale.copy(oldScales).multiply(driver.scale);
        }
        if (soles.length && fall < 0.99) {
          parent.updateWorldMatrix(true, false);
          asset.updateMatrixWorld(true);
          let min = Infinity;
          for (const { mesh, i } of soles) {
            mesh.getVertexPosition(i, sample).applyMatrix4(mesh.matrixWorld);
            min = Math.min(min, sample.y);
          }
          asset.position.y += (parent.parent!.position.y - min) * (1 - fall);
        }
      },
    };
  }
  return null;
}
export class Spring {
  angle = 0;
  velocity = 0;
  constructor(
    public stiffness = 330,
    public damping = 6,
  ) {}
  step(dt: number, target = 0) {
    while (dt > 0) {
      const h = Math.min(dt, 1 / 120);
      this.velocity +=
        ((target - this.angle) * this.stiffness -
          this.damping * this.velocity) *
        h;
      this.angle += this.velocity * h;
      dt -= h;
    }
    return this.angle;
  }
  clear() {
    this.angle = this.velocity = 0;
  }
}
