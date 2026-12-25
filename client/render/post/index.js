// What happens to the finished picture on machines with power to spare: soft shade where things meet (ambient occlusion),
// a hint of light spilling from lamps, the curve of film, a little grain against banding. The scene is drawn once, into a
// target with real brightness and smoothed edges; everything else works on that picture, most of it at half size or less.
import * as THREE from '../../vendor/three.module.min.js';

const VERTEX = 'varying vec2 uv0; void main() { uv0 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = `
  uniform sampler2D depth; uniform mat4 unproject;
  vec3 place(vec2 uv) { vec4 p = unproject * vec4(vec3(uv, texture2D(depth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;

// For each point: how much of what is near stands in front of it? The surface itself is read back from the depth.
const SHADE = `
  varying vec2 uv0; uniform vec2 px; uniform float tall;
  ${DEPTH}
  void main() {
    vec3 p = place(uv0);
    if (p.z < -60.0) { gl_FragColor = vec4(1.0); return; }
    vec3 l = place(uv0 - vec2(px.x, 0.0)), r = place(uv0 + vec2(px.x, 0.0)), d = place(uv0 - vec2(0.0, px.y)), u = place(uv0 + vec2(0.0, px.y));
    vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(d.z - p.z) < abs(u.z - p.z) ? p - d : u - p;
    vec3 n = normalize(cross(dx, dy));
    float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float reach = clamp(RADIUS * tall / -p.z, 0.004, 0.16);
    float sum = 0.0;
    for (int i = 0; i < SAMPLES; i++) {
      float k = (float(i) + 0.5) / float(SAMPLES); float a = turn + float(i) * 2.39996;
      vec3 v = place(uv0 + vec2(cos(a) * px.x / px.y, sin(a)) * reach * sqrt(k)) - p;
      float near = dot(v, v);
      sum += max(0.0, dot(v, n) - 0.012 + 0.0025 * p.z) / (near + 0.012) * smoothstep(RADIUS * RADIUS * 1.6, 0.0, near);
    }
    gl_FragColor = vec4(vec3(max(0.0, 1.0 - sum * RADIUS * 1.9 / float(SAMPLES))), 1.0);
  }`;
const SOFTEN = `
  varying vec2 uv0; uniform sampler2D source; uniform vec2 px;
  ${DEPTH}
  void main() {
    float z = place(uv0).z; float sum = 0.0, all = 0.0;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
      vec2 at = uv0 + (vec2(float(x), float(y)) + 0.5) * px;
      float w = 1.0 / (0.04 + abs(place(at).z - z)); sum += texture2D(source, at).r * w; all += w;
    }
    gl_FragColor = vec4(vec3(sum / all), 1.0);
  }`;
const SMALLER = `
  varying vec2 uv0; uniform sampler2D source; uniform vec2 px; uniform float above;
  void main() {
    vec3 c = texture2D(source, uv0 + px * vec2(-0.5, -0.5)).rgb + texture2D(source, uv0 + px * vec2(0.5, -0.5)).rgb + texture2D(source, uv0 + px * vec2(-0.5, 0.5)).rgb + texture2D(source, uv0 + px * vec2(0.5, 0.5)).rgb;
    c = min(c * 0.25, vec3(12.0));
    float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(above, above * 2.0 + 0.001, l), 1.0);
  }`;
const BIGGER = `
  varying vec2 uv0; uniform sampler2D source; uniform vec2 px;
  void main() {
    vec3 c = texture2D(source, uv0).rgb * 0.25;
    for (int i = 0; i < 4; i++) { float s = i < 2 ? 1.0 : -1.0, t = i == 0 || i == 2 ? 1.0 : -1.0;
      c += texture2D(source, uv0 + px * vec2(s, t)).rgb * 0.0625 + texture2D(source, uv0 + px * (i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(-1.0, 0.0) : i == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0))).rgb * 0.125; }
    gl_FragColor = vec4(c, 1.0);
  }`;
const FINISH = `
  varying vec2 uv0; uniform sampler2D source, shade, spill; uniform float bloom, time;
  void main() {
    vec3 c = texture2D(source, uv0).rgb;
    float a = texture2D(shade, uv0).r;
    c *= mix(a, 1.0, smoothstep(0.7, 1.6, max(c.r, max(c.g, c.b)))); // what shines by itself has no shade on it
    c += texture2D(spill, uv0).rgb * bloom;
    vec2 q = uv0 - 0.5;
    c *= 1.0 - 0.34 * dot(q, q);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + time, vec2(0.06711056, 0.00583715)))) - 0.5) / 160.0;
  }`;

export class Post {
  constructor(renderer, { ao = 8, bloom = 0.05 } = {}) {
    this.renderer = renderer;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new THREE.Camera();
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.shade = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }));
    this.spill = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(4, 4, half));
    const depth = { value: this.main.depthTexture };
    const unproject = { value: new THREE.Matrix4() };
    const size = () => ({ value: new THREE.Vector2() });
    const pass = (fragmentShader, uniforms, more) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more });
    const source = (t) => ({ value: t.texture });
    this.unproject = unproject.value;
    this.passes = {
      shade: pass(SHADE, { depth, unproject, px: size(), tall: { value: 1 } }, { defines: { SAMPLES: ao, RADIUS: '0.42' } }),
      soften: pass(SOFTEN, { depth, unproject, px: size(), source: source(this.shade[0]) }),
      smaller: [this.main, this.spill[0], this.spill[1]].map((t, i) => pass(SMALLER, { px: size(), source: source(t), above: { value: i ? 0 : 1.1 } })),
      bigger: [this.spill[2], this.spill[1]].map((t) => pass(BIGGER, { px: size(), source: source(t) }, { blending: THREE.AdditiveBlending, transparent: true })),
      finish: pass(FINISH, { source: source(this.main), shade: source(this.shade[1]), spill: source(this.spill[0]), bloom: { value: bloom }, time: { value: 0 } }),
    };
    this.size = new THREE.Vector2();
  }

  #fit() {
    const { size, passes } = this;
    this.renderer.getDrawingBufferSize(size);
    if (this.main.width === size.x && this.main.height === size.y) return;
    const at = (k) => [Math.max(2, Math.ceil(size.x / k)), Math.max(2, Math.ceil(size.y / k))];
    this.main.setSize(size.x, size.y);
    for (const t of this.shade) t.setSize(...at(2));
    this.spill.forEach((t, i) => t.setSize(...at(4 << i)));
    const px = (m, [w, h]) => m.uniforms.px.value.set(1 / w, 1 / h);
    px(passes.shade, at(2));
    px(passes.soften, at(2));
    passes.smaller.forEach((m, i) => px(m, at(i ? 2 << i : 2)));
    passes.bigger.forEach((m, i) => px(m, at(16 >> i)));
  }

  #pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.flat);
  }

  render(scene, camera) {
    const { renderer, passes, main, shade, spill } = this;
    this.#fit();
    renderer.setRenderTarget(main);
    renderer.render(scene, camera);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    this.unproject.copy(camera.projectionMatrixInverse);
    passes.shade.uniforms.tall.value = 0.5 * camera.projectionMatrix.elements[5];
    this.#pass(passes.shade, shade[0]);
    this.#pass(passes.soften, shade[1]);
    passes.smaller.forEach((m, i) => this.#pass(m, spill[i]));
    passes.bigger.forEach((m, i) => this.#pass(m, spill[1 - i]));
    passes.finish.uniforms.time.value = (passes.finish.uniforms.time.value + 7.3) % 61;
    this.#pass(passes.finish, null);
    renderer.autoClear = auto;
  }

  dispose() {
    for (const t of [this.main, ...this.shade, ...this.spill]) t.dispose();
    for (const m of Object.values(this.passes).flat()) m.dispose();
  }
}
