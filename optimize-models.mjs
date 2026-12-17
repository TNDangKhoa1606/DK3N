import { BufferGeometry, BufferAttribute } from "three";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  flatten,
  prune,
  weld,
  simplifyPrimitive,
  metalRough,
} from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { stat } from "node:fs/promises";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
for (const team of ["blue", "red"]) {
  const src = "raw-models/" + team + "_team.glb",
    dst = "client/public/models/characters/" + team + ".glb";
  {
    const doc = await io.read(src),
      root = doc.getRoot();
    const joints = root
      .listSkins()[0]
      .listJoints()
      .map((n) => n.getName());
    if (team === "red") await doc.transform(metalRough());
    // Keep the iris and eyeballs, drop only the named accessory layers.
    for (const mesh of root.listMeshes()) {
      mesh.setWeights([]);
      for (const p of mesh.listPrimitives()) {
        const m = p.getMaterial();
        if (
          /Teeth|Tongue|Eye_?Occlusion|Tear_?Line|Cornea|Eyelash|Gums/i.test(
            m.getName(),
          )
        ) {
          p.dispose();
          continue;
        }
        for (const target of p.listTargets()) p.removeTarget(target);
        m.setNormalTexture(null)
          .setMetallicRoughnessTexture(null)
          .setOcclusionTexture(null)
          .setEmissiveTexture(null);
        for (const ext of m.listExtensions())
          m.setExtension(ext.extensionName, null);
        if (/^(T_shirt|Classic_Shorts)$/.test(m.getName()))
          m.setAlphaMode("OPAQUE");
      }
    }
    for (const ext of root.listExtensionsUsed()) ext.dispose();
    for (const node of root.listNodes()) node.setWeights([]);
    // Flat normals split each hair card into isolated triangles. Weld by UV and skin weights.
    for (const m of root.listMeshes())
      for (const p of m.listPrimitives()) {
        if (m.getName().startsWith("Haircut")) p.setAttribute("NORMAL", null);
      }
    await doc.transform(
      dedup(),
      flatten({ cleanup: false }),
      prune({ keepAttributes: false }),
      weld(),
    );
    for (const mesh of root.listMeshes())
      for (const p of mesh.listPrimitives()) {
        const m = p.getMaterial(),
          name = m.getName();
        const ratio =
          team === "blue"
            ? /Head/.test(name)
              ? 0.49
              : /shirt|Shorts/.test(name)
                ? 0.47
                : /Transparency/.test(name)
                  ? 0.185
                  : /Eye/.test(name)
                    ? 0.55
                    : 0.2
            : /texture_1$/.test(name)
              ? 0.6
              : /texture_2$/.test(name)
                ? 0.35
                : 0.255;
        simplifyPrimitive(p, {
          simplifier: MeshoptSimplifier,
          ratio,
          error: 0.055,
        });
        if (!p.getAttribute("NORMAL")) {
          const geo = new BufferGeometry();
          geo.setAttribute(
            "position",
            new BufferAttribute(p.getAttribute("POSITION").getArray(), 3),
          );
          geo.setIndex(new BufferAttribute(p.getIndices().getArray(), 1));
          geo.computeVertexNormals();
          p.setAttribute(
            "NORMAL",
            doc
              .createAccessor()
              .setType("VEC3")
              .setArray(geo.attributes.normal.array)
              .setBuffer(p.getIndices().getBuffer()),
          );
        }
        console.log(name, p.getIndices().getCount() / 3);
      }
    const faces = new Set(
      root
        .listMaterials()
        .filter((m) => /^(Std_Skin_Head|texture_1)$/.test(m.getName()))
        .map((m) => m.getBaseColorTexture()),
    );
    await doc.transform(prune(), dedup());
    for (const tex of root.listTextures()) {
      const edge = faces.has(tex) ? 1024 : 512;
      tex
        .setImage(
          await sharp(tex.getImage())
            .resize(edge, edge, { fit: "inside", withoutEnlargement: true })
            .webp({ quality: faces.has(tex) ? 88 : 80 })
            .toBuffer(),
        )
        .setMimeType("image/webp");
    }
    doc
      .createExtension(
        ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === "EXT_texture_webp"),
      )
      .setRequired(true);
    await doc.transform(dedup(), prune());
    if (
      JSON.stringify(joints) !==
      JSON.stringify(
        root
          .listSkins()[0]
          .listJoints()
          .map((n) => n.getName()),
      )
    )
      throw Error("Rig changed");
    await io.write(dst, doc);
    const bytes = (await stat(dst)).size;
    console.log(
      team,
      bytes,
      root.listMaterials().length,
      root.listTextures().length,
      root
        .listMeshes()
        .flatMap((m) => m.listPrimitives())
        .reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
    );
    if (bytes >= 5000000) throw Error("Model budget exceeded");
  }
}
