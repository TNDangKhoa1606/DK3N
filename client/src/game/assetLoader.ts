import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
type Slot = {
  path: string;
  targetSize: number;
  pivot: "bottom" | "center";
  rotationOffset: [number, number, number];
  type: string;
};
const manifest: Promise<Record<string, Slot>> = fetch("/models/assets.json")
  .then((r) => r.json())
  .catch(() => ({}));
const cache = new Map<string, Promise<T.Group | null>>();
async function load(key: string) {
  try {
    const s = (await manifest)[key];
    if (!s || !(s.targetSize > 0)) return null;
    const response = await fetch(s.path);
    if (!response.ok) return null;
    const data = await response.arrayBuffer();
    if (new DataView(data).getUint32(0, true) !== 0x46546c67) return null;
    const loader = new GLTFLoader();
    // Legacy Sketchfab exports may store the entire diffuse map in spec/gloss.
    loader.register((parser) => ({
      name: "KHR_materials_pbrSpecularGlossiness",
      beforeRoot() {
        for (const m of parser.json.materials ?? []) {
          const old = m.extensions?.KHR_materials_pbrSpecularGlossiness;
          if (old && !m.pbrMetallicRoughness)
            m.pbrMetallicRoughness = {
              baseColorTexture: old.diffuseTexture,
              baseColorFactor: old.diffuseFactor,
              metallicFactor: 0,
              roughnessFactor: 0.75,
            };
        }
        return null;
      },
    }));
    const model = (
      await loader.parseAsync(
        data,
        s.path.slice(0, s.path.lastIndexOf("/") + 1),
      )
    ).scene;
    const root = new T.Group();
    root.add(model);
    root.rotation.set(...s.rotationOffset);
    root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(root, true),
      size = box.getSize(new T.Vector3());
    const scale =
      s.targetSize /
      (s.type === "character" ? size.y : Math.max(size.x, size.y, size.z));
    if (!Number.isFinite(scale) || scale <= 0) return null;
    const center = box.getCenter(new T.Vector3());
    if (s.pivot === "bottom") center.y = box.min.y;
    root.name = key;
    root.userData.height = size.y * scale;
    root.scale.setScalar(scale);
    root.position.copy(center.multiplyScalar(-scale));
    root.traverse((o) => {
      o.castShadow = key === "arch";
      o.receiveShadow = true;
      if (s.type === "character" && o instanceof T.Mesh) {
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = false;
        const old = o.material;
        if (
          /teeth|tongue|eye_?occlusion|tear_?line|cornea|eyelash|gums/i.test(
            old.name + " " + o.name,
          )
        )
          o.visible = false;
        o.geometry.morphAttributes = {};
        delete o.morphTargetInfluences;
        delete o.morphTargetDictionary;
        const m = new T.MeshLambertMaterial({
          name: old.name,
          color: old.color,
          map: old.map,
          side: old.side,
          transparent: old.transparent,
          alphaTest: old.alphaTest,
          opacity: old.opacity,
          vertexColors: old.vertexColors,
        });
        m.forceSinglePass = true;
        o.material = m;
      }
    });
    return root;
  } catch {
    return null;
  }
}
export async function replaceMesh(node: T.Group, ...keys: string[]) {
  const original = node.children.slice();
  for (const key of keys) {
    if (!cache.has(key)) cache.set(key, load(key));
    const model = await cache.get(key);
    if (model) {
      node.remove(...original);
      const instance = clone(model);
      node.add(instance);
      return instance;
    }
  }
}
export async function character(key: string) {
  if (!cache.has(key)) cache.set(key, load(key));
  const template = await cache.get(key);
  return template ? clone(template) : null;
}
