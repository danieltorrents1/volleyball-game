// Pictures of the armour for cards and lists, to go with the ones of the weapons: the real pieces, photographed once.
import { GEAR, SLOTS } from '../shared/gear.js';
import { suit, takeOff } from './render/armour.js';
import { THREE } from './render/kit.js';

const FINER = 2; // drawn this many times larger, then shrunk, which smooths the edges
const EDGE = 0.06; // free space round the piece, as a share of the picture

/** From three quarters in front, by daylight from the left, whatever the light in the game is like. */
const paint = () => new THREE.ShaderMaterial({
  vertexShader: `
    attribute vec3 color;
    varying vec3 tint, facing;
    void main() {
      tint = color;
      facing = normalMatrix * normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec3 tint, facing;
    void main() {
      vec3 n = normalize(facing);
      float light = 0.5 + 0.8 * max(0.0, dot(n, normalize(vec3(-0.45, 0.7, 0.6))));
      vec3 c = tint * light + 0.16 * pow(max(0.0, dot(n, normalize(vec3(-0.3, 0.5, 0.9)))), 16.0);
      gl_FragColor = vec4(pow(min(c, 1.0), vec3(1.0 / 2.2)), 1.0);
    }`,
  side: THREE.DoubleSide,
});

/** One sleeve or glove says it all, and fills the picture better than a pair hanging at arm's length. */
function oneSide(g) {
  const p = g.attributes.position;
  const keep = [];
  for (let i = 0; i < g.index.count; i += 3) if (p.getX(g.index.getX(i)) > 0) keep.push(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) out.setAttribute(name, g.attributes[name]);
  out.setIndex(keep);
  return out;
}

/** The piece of armour called `key` on a clear background, px pixels square, or null if there is none of that name. */
export function armourShot(kit, renderer, key, px) {
  const slot = SLOTS.findIndex((s) => GEAR[s].some((g) => g.weight > 0 && g.key === key));
  if (slot < 0) return null;
  const worn = [0, 0, 0, 0];
  worn[slot] = GEAR[SLOTS[slot]].findIndex((g) => g.key === key);
  const made = suit({ color: 0, hat: 0, skin: 0, team: -1 }, worn, [0, 0, 0, 0], 'high');
  const geometry = slot === 2 ? oneSide(made.body) : made.body;
  const mesh = new THREE.Mesh(geometry, paint());
  mesh.rotation.y = slot === 2 ? -0.9 : 0.45;
  mesh.frustumCulled = false;
  mesh.updateMatrixWorld();

  // How large it is, seen from the front.
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const i of new Set(geometry.index.array)) box.expandByPoint(v.fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(mesh.matrixWorld));
  const middle = box.getCenter(new THREE.Vector3());
  const half = (Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2) * (1 + EDGE * 2);
  const camera = new THREE.OrthographicCamera(middle.x - half, middle.x + half, middle.y + half, middle.y - half, 0.1, 20);
  camera.position.z = 10;
  const scene = new THREE.Scene();
  scene.add(mesh);

  const size = Math.round(px * FINER);
  const target = new THREE.WebGLRenderTarget(size, size);
  const before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear };
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;
  renderer.render(scene, camera);
  const pixels = new Uint8ClampedArray(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, new Uint8Array(pixels.buffer));
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  renderer.autoClear = before.auto;
  target.dispose();
  mesh.material.dispose();
  if (geometry !== made.body) geometry.dispose();
  takeOff(made);

  const large = blank(size);
  large.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0);
  const out = blank(px);
  const c = out.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.scale(1, -1); // it comes out of the graphics card upside down
  c.drawImage(large, 0, -px, px, px);
  return out;
}

function blank(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
