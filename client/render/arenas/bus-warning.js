// Which roofs to get off, painted on the roofs themselves: arrows running the way the bridge will come.
import { THREE } from '../kit.js';
import { nextSign, signAt } from '../../../shared/maps.js';
import { HALF } from './bus-fleet.js';

const NOTICE = 2.7; // seconds of warning before the bridge reaches the front of the roofs
const LINGER = 0.35;

const VERTEX = `
  attribute float lane;
  uniform vec2 at[3];
  uniform vec3 alarm;
  varying vec2 vAt;
  varying float vAlarm;
  void main() {
    int i = int(lane);
    vAt = position.xz;
    vAlarm = i == 0 ? alarm.x : i == 1 ? alarm.y : alarm.z;
    gl_Position = projectionMatrix * viewMatrix * vec4(position.x + at[i].x, position.y, position.z + at[i].y, 1.0);
  }`;
const FRAGMENT = `
  uniform vec2 half_;
  uniform float run;
  uniform float beat;
  uniform vec3 hot;
  uniform vec3 dark;
  uniform vec3 safe;
  varying vec2 vAt;
  varying float vAlarm;
  void main() {
    float edge = min(half_.x - abs(vAt.x), half_.y - abs(vAt.y));
    if (vAlarm < 0.0) {
      // A quiet green rim: this one will do.
      if (edge > 0.17) discard;
      gl_FragColor = vec4(safe, -vAlarm);
    } else {
      float k = fract((vAt.x - abs(vAt.y) * 0.75 + run) / 1.9);
      float arrow = step(0.5, k);
      bool rim = edge < 0.2;
      if (!rim && arrow < 0.5) discard;
      vec3 color = rim ? mix(dark, hot, beat) : hot;
      gl_FragColor = vec4(color, vAlarm * (rim ? 1.0 : 0.5 + 0.26 * beat));
    }
    #ifndef TONE_MAPPING
      gl_FragColor.rgb = pow(max(gl_FragColor.rgb, 0.0), vec3(2.2)); // the picture is still to be developed: write light
    #endif
    #include <colorspace_fragment>
  }`;

export class Warning {
  constructor(roofs) {
    const pos = [];
    const lane = [];
    const idx = [];
    const [x, z] = HALF;
    for (let i = 0; i < 3; i++) {
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      for (const [a, c] of [[-x, z], [x, z], [x, -z], [-x, -z]]) {
        pos.push(a, 0.017, c);
        lane.push(i);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 1));
    g.setIndex(idx);
    const color = (hex) => ({ value: new THREE.Color(hex) });
    this.uniforms = {
      at: { value: roofs },
      alarm: { value: new THREE.Vector3() },
      half_: { value: new THREE.Vector2(x, z) },
      run: { value: 0 },
      beat: { value: 0 },
      hot: color('#ffc928'),
      dark: color('#e0261f'),
      safe: color('#4dffa0'),
    };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.roofs = roofs;
  }

  /** How alarmed roof i should be: 1 = get off it, below 0 = stay there, 0 = nothing coming. */
  #alarm(t, now, next, i) {
    if (now) {
      const past = this.roofs[i].x - HALF[0] - now.x;
      const fade = Math.min(1, Math.max(0, 1 - past / 17 / LINGER));
      if (fade > 0) return now.lanes.includes(i) ? fade : -fade;
    }
    if (next.in > NOTICE) return 0;
    const rise = Math.min(1, (NOTICE - next.in) / 0.25);
    return next.lanes.includes(i) ? rise : -rise;
  }

  update(t) {
    const now = signAt(t);
    const next = nextSign(t);
    const a = this.uniforms.alarm.value;
    a.set(this.#alarm(t, now, next, 0), this.#alarm(t, now, next, 1), this.#alarm(t, now, next, 2));
    this.mesh.visible = a.x !== 0 || a.y !== 0 || a.z !== 0;
    this.uniforms.run.value = (t * 5.7) % 1.9;
    this.uniforms.beat.value = (t * 4) % 1 < 0.5 ? 1 : 0;
  }
}
