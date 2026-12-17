import * as T from "three";
import { world } from "./arena";
// Keep the procedural hierarchy for animation. Submit one instance buffer
// per geometry and texture, with per-instance color for team/prop variants.
const plain = new T.MeshStandardMaterial();
const fixed = new Map<string, T.InstancedMesh>(),
  dynamic = new Map<string, T.InstancedMesh>();
function register(
  o: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
  stationary: boolean,
) {
  const map = stationary ? fixed : dynamic;
  const key = o.geometry.uuid + (o.material.map?.uuid ?? "");
  let batch = map.get(key);
  if (!batch) {
    batch = new T.InstancedMesh(
      o.geometry,
      o.material.map || o.material.vertexColors ? o.material : plain,
      stationary ? 512 : 768,
    );
    batch.count = 0;
    batch.frustumCulled = false;
    batch.castShadow = false;
    batch.receiveShadow = true;
    if (!stationary) batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    map.set(key, batch);
    world.add(batch);
  }
  o.layers.disableAll();
  o.userData.batch = batch;
  if (stationary) write(o, batch);
}
function write(
  o: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
  batch: T.InstancedMesh,
) {
  const n = batch.count++;
  batch.setMatrixAt(n, o.matrixWorld);
  batch.setColorAt(n, o.material.color);
}
export function batchGroup(node: T.Object3D, stationary = false) {
  node.updateWorldMatrix(true, true);
  node.traverse((o) => {
    if (o instanceof T.Mesh && o.userData.primitive) register(o, stationary);
  });
  if (stationary) for (const batch of fixed.values()) upload(batch);
}
function upload(batch: T.InstancedMesh) {
  batch.visible = batch.count > 0;
  if (!batch.visible) return;
  for (const attr of [batch.instanceMatrix, batch.instanceColor!]) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, batch.count * attr.itemSize);
    attr.needsUpdate = true;
  }
}
function append(o: T.Object3D) {
  if (o instanceof T.SkinnedMesh) return;
  o.updateWorldMatrix(false, false);
  if (o.userData.batch)
    write(
      o as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
      o.userData.batch,
    );
}
export function updateBatches(roots: T.Group[]) {
  for (const batch of dynamic.values()) batch.count = 0;
  for (const root of roots)
    if (root.visible) {
      root.parent?.updateWorldMatrix(true, false);
      root.traverseVisible(append);
    }
  for (const batch of dynamic.values()) upload(batch);
}
