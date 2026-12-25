// The parapets of Tower Bridge get out of the way: when the camera hangs over the river and looks in at the
// fight, whatever stands on its side of the road sinks into the kerb. It all happens in the vertex shaders,
// from the camera alone, so nothing has to be told and it costs no extra draw calls.
import { THREE } from '../kit.js';

// How far out the camera is when things start and finish sinking, and how squarely it must look inwards.
const OUT = [3.95, 4.45];
const SQUARE = [0.15, 0.32];

/** GLSL: how far the furniture at world depth z has sunk, from 0 (standing) to 1 (gone). */
export const SUNK = `
  float sunk(float z) {
    float s = sign(z);
    return smoothstep(${OUT[0].toFixed(2)}, ${OUT[1].toFixed(2)}, s * cameraPosition.z)
      * smoothstep(${SQUARE[0].toFixed(2)}, ${SQUARE[1].toFixed(2)}, s * viewMatrix[2][2]);
  }`;

/** Draws shapes that can sink. `lists` are whatever collects vertices: a Batch, its hull, a Sheet. */
export function sinking(lists, draw) {
  const from = lists.map((l) => l.pos.length / 3);
  draw();
  lists.forEach((l, i) => (l.sinks ||= []).push([from[i], l.pos.length / 3]));
}

/** Tells the geometry which of its vertices were drawn inside sinking(). */
export function markSinking(geometry, list) {
  const mark = new Float32Array(geometry.attributes.position.count);
  for (const [a, z] of list.sinks || []) mark.fill(1, a, z);
  geometry.setAttribute('sinks', new THREE.BufferAttribute(mark, 1));
}

const patch = (shader) => shader
  .replace('void main() {', `attribute float sinks;\n${SUNK}\nvoid main() {`)
  .replace('#include <project_vertex>', `
    vec4 stands = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      stands = instanceMatrix * stands;
    #endif
    float down = sinks > 0.5 ? sunk((modelMatrix * stands).z) : 0.0;
    transformed.y = mix(transformed.y, 0.1, down);
    #include <project_vertex>
    if (down > 0.999) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`);

/** A copy of one of the kit's materials that lets marked vertices sink. */
export function sinkable(kit, base) {
  const m = base.clone();
  if (m.isShaderMaterial) {
    m.uniforms.pixel = kit.pixel; // the stage keeps this one up to date, so it must stay shared
    m.vertexShader = patch(m.vertexShader);
    return m;
  }
  m.onBeforeCompile = (s, renderer) => {
    base.onBeforeCompile(s, renderer);
    s.vertexShader = patch(s.vertexShader);
  };
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()},sinks`;
  return m;
}

/** Makes a kit mesh and its outline sinkable. `b` is the Batch it was built from, or null for all of it. */
export function letSink(kit, mesh, b = null) {
  const all = (g) => ({ sinks: [[0, g.attributes.position.count]] });
  markSinking(mesh.geometry, b || all(mesh.geometry));
  mesh.material = sinkable(kit, mesh.material);
  for (const c of mesh.children) {
    if (c.name !== 'ink') continue;
    markSinking(c.geometry, b ? b.hull : all(c.geometry));
    c.material = sinkable(kit, c.material);
  }
  return mesh;
}
