// Makes the one texture that every surface in the game reads its fine structure from: a stack of tileable layers, one per
// material (table.js), drawn by the graphics card at the start from the recipes. Red = shade, green = roughness,
// blue and alpha = slope of the relief. One fetch gives a surface its colour, its gloss and its relief.
import * as THREE from '../../vendor/three.module.min.js';
import { MAKE } from './recipes.js';
import { MATERIALS } from './table.js';

const VERTEX = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
// First the picture and its height, in one flat target. The height takes two channels, or slopes would come in steps.
const PICTURE = `
  uniform int layer; uniform float px;
  ${MAKE}
  void main() {
    float s, r, h;
    make(layer, gl_FragCoord.xy / px, s, r, h);
    h = clamp(h, 0.0, 1.0) * 255.0;
    gl_FragColor = vec4(clamp(s, 0.0, 1.0), clamp(r, 0.04, 1.0), floor(h) / 255.0, fract(h));
  }`;
const SLOPE = `
  uniform sampler2D picture; uniform float px, steep;
  float at(ivec2 p) { vec4 t = texelFetch(picture, (p + ivec2(px)) % ivec2(px), 0); return t.b + t.a / 255.0; }
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    vec2 d = vec2(at(p - ivec2(1, 0)) - at(p + ivec2(1, 0)), at(p - ivec2(0, 1)) - at(p + ivec2(0, 1))) * steep;
    gl_FragColor = vec4(texelFetch(picture, p, 0).rg, normalize(vec3(d, 1.0)).xy * 0.5 + 0.5);
  }`;

/** Draws all layers at px x px. Leaves the renderer as it found it. */
export function bakeSurfaces(renderer, px = 512, anisotropy = 4) {
  const stack = new THREE.WebGLArrayRenderTarget(px, px, MATERIALS.length, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const { texture } = stack;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy());
  texture.name = 'surfaces';
  const flat = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const picture = pass(PICTURE, { layer: { value: 0 }, px: { value: px } });
  const slope = pass(SLOPE, { picture: { value: flat.texture }, px: { value: px }, steep: { value: 1 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), picture);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.Camera();
  const [target, auto, reset] = [renderer.getRenderTarget(), renderer.autoClear, renderer.shadowMap.autoUpdate];
  renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  MATERIALS.forEach((m, i) => {
    quad.material = picture;
    picture.uniforms.layer.value = i;
    renderer.setRenderTarget(flat);
    renderer.render(scene, camera);
    quad.material = slope;
    slope.uniforms.steep.value = (m.bump * 0.006 * px) / 1; // so that a finer texture does not look rougher
    // Mipmaps are made whenever a target is finished with; they are only needed after the last layer.
    texture.generateMipmaps = i === MATERIALS.length - 1;
    renderer.setRenderTarget(stack, i);
    renderer.render(scene, camera);
  });
  renderer.setRenderTarget(target);
  renderer.autoClear = auto;
  renderer.shadowMap.autoUpdate = reset;
  for (const o of [flat, picture, slope, quad.geometry]) o.dispose();
  return stack;
}

/** One layer as RGBA pixels, bottom row first. For the Roblox export, which turns them into textures of their own. */
export function readLayer(renderer, stack, i) {
  const out = new Uint8Array(stack.width * stack.height * 4);
  const gl = renderer.getContext();
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(stack, i);
  gl.readPixels(0, 0, stack.width, stack.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
  renderer.setRenderTarget(before);
  return out;
}
