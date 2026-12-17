import { chromium } from "playwright";
import assert from "node:assert/strict";
// Create a small skinned GLB in memory. No user models are overwritten.
function fixture() {
  const bytes = Buffer.alloc(108);
  bytes.set(
    new Uint8Array(
      new Float32Array([-0.1, 0, 0, 0.1, 0, 0, 0, 1.78, 0]).buffer,
    ),
  );
  bytes.set(
    new Uint8Array(
      new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]).buffer,
    ),
    60,
  );
  const names = [
    "mixamorigHips",
    "mixamorigSpine1",
    "NECK",
    "mixamorigHead",
    "UpperArm.L",
    "mixamorigLeftForeArm",
    "LeftHand",
    "RightUpperArm",
    "Forearm_R",
    "Hand.R",
    "Thigh_L",
    "Shin_L",
    "mixamorigRightUpLeg",
    "mixamorigRightLeg",
  ];
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [
      { mesh: 0, skin: 0 },
      ...names.map((name, i) => ({
        name,
        ...(i === 0
          ? { children: names.slice(1).map((_, j) => j + 2) }
          : { translation: [i < 7 ? -0.1 : 0.1, 1.5, 0] }),
      })),
    ],
    skins: [{ joints: names.map((_, i) => i + 1), skeleton: 1 }],
    meshes: [
      {
        primitives: [
          { attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 } },
        ],
      },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [-0.1, 0, 0],
        max: [0.1, 1.78, 0],
      },
      { bufferView: 1, componentType: 5123, count: 3, type: "VEC4" },
      { bufferView: 2, componentType: 5126, count: 3, type: "VEC4" },
    ],
    bufferViews: [
      { buffer: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 24 },
      { buffer: 0, byteOffset: 60, byteLength: 48 },
    ],
    buffers: [{ byteLength: 108 }],
  };
  const str = JSON.stringify(json),
    meta = Buffer.from(str.padEnd(Math.ceil(str.length / 4) * 4));
  const ints = (...a) => Buffer.from(new Uint32Array(a).buffer);
  return Buffer.concat([
    ints(
      0x46546c67,
      2,
      28 + meta.length + bytes.length,
      meta.length,
      0x4e4f534a,
    ),
    meta,
    ints(bytes.length, 0x004e4942),
    bytes,
  ]);
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/models/characters/human.glb", (route) =>
    route.fulfill({ body: fixture(), contentType: "model/gltf-binary" }),
  );
  await p.route("**/models/characters/{blue,red}.glb", (route) =>
    route.fulfill({ body: "invalid" }),
  );
  await p.goto(process.env.URL_GAME || "http://localhost:5173");
  await p.locator("article").first().waitFor();
  const outcome = await p.evaluate(async () => {
    const { character } = await import("/src/game/assetLoader.ts");
    const { detectBones } = await import("/src/game/humanoidRig.ts");
    const one = await character("character_default"),
      two = await character("character_default");
    const a = detectBones(one),
      b = detectBones(two);
    a.get("head").rotation.z = 1;
    let meshA, meshB;
    one.traverse((o) => {
      if (o.isSkinnedMesh) meshA = o;
    });
    two.traverse((o) => {
      if (o.isSkinnedMesh) meshB = o;
    });
    return {
      joints: [...a.keys()],
      independent:
        meshA.skeleton !== meshB.skeleton &&
        b.get("head").rotation.z === 0 &&
        meshA.skeleton.bones.includes(a.get("head")),
    };
  });
  console.log(outcome);
  assert(outcome.independent && outcome.joints.length === 14);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
