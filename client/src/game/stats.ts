import type { WebGLRenderer } from "three";
const panel = document.createElement("pre");
panel.id = "perf";
panel.hidden = !(import.meta as ImportMeta & { env: { DEV: boolean } }).env.DEV;
document.body.append(panel);
export const counters = { ping: 0, input: 0, snap: 0 };
let gpu = "",
  cpu = 0;
const info = document.createTextNode(""),
  warning = document.createElement("strong");
panel.append(info, warning);
export function diagnose(renderer: WebGLRenderer) {
  const gl = renderer.getContext(),
    ext = gl.getExtension("WEBGL_debug_renderer_info");
  gpu = ext
    ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
    : gl.getParameter(gl.RENDERER);
  if (/swiftshader|software|llvmpipe|softpipe|basic render/i.test(gpu)) {
    warning.textContent = "Bật tăng tốc phần cứng trong trình duyệt!";
    warning.style.cssText =
      "display:block;background:#961d22;color:white;padding:4px";
  }
}
let start = performance.now(),
  frames = 0;
export function sample(renderer: WebGLRenderer, begin: number) {
  frames++;
  cpu += performance.now() - begin;
  const now = performance.now(),
    ms = now - start;
  if (ms < 1000) return;
  if (!panel.hidden) {
    const { calls, triangles } = renderer.info.render;
    const rate = (n: number) => Math.round((n * 1000) / ms);
    const text =
      rate(frames) +
      " FPS   " +
      (ms / frames).toFixed(1) +
      " ms  CPU " +
      (cpu / frames).toFixed(2) +
      " ms\n" +
      calls +
      " calls   " +
      triangles +
      " tris\nWS " +
      counters.ping +
      " ms   ↑ " +
      rate(counters.input) +
      " input/s   ↓ " +
      rate(counters.snap) +
      " snap/s\n" +
      renderer.domElement.width +
      " × " +
      renderer.domElement.height +
      "  DPR " +
      renderer.getPixelRatio().toFixed(2) +
      "\n" +
      renderer.info.programs?.length +
      " programs  " +
      renderer.info.memory.textures +
      " textures\n" +
      gpu;
    if (info.data !== text) info.data = text;
  }
  cpu = 0;
  start = now;
  frames = counters.input = counters.snap = 0;
}
window.addEventListener("keydown", (e) => {
  if (e.code === "F3") {
    e.preventDefault();
    if (!e.repeat) panel.hidden = !panel.hidden;
  }
});
