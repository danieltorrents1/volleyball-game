// Head-and-shoulders pictures of the characters for menus and score boards.
import { PARTS, PART_COUNT } from '../../shared/constants.js';
import { NO_KIT } from '../../shared/gear.js';
import { THREE } from './kit.js';
import { PersonView } from './people.js';
import { loadLook, lookNow } from './people/load.js';

/** Where the camera stands (radians round the sitter, metres above the middle), and the lowest thing in the picture. */
const SITTING = { turn: 0.5, up: 0.12, away: 3, chest: 1.36, room: 0.05 };
/** Drawn this many times larger, then shrunk, which smooths the edges. */
const FINER = 2;

const studio = new WeakMap(); // renderer -> scene

/** The same kinds of light as in a match, so that the graphics card can use the programs it already has. */
function makeStudio(renderer) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ffffff', 900, 1000);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.5);
  sun.position.set(-1.2, 3.4, 4);
  sun.castShadow = renderer.shadowMap.enabled;
  sun.shadow.mapSize.set(16, 16);
  scene.add(sun, new THREE.HemisphereLight('#e4ecff', '#6a5a70', 1.7), new THREE.PointLight('#ffffff', 0));
  return { scene, camera: new THREE.PerspectiveCamera(20, 1, 0.5, 20) };
}

/** Somebody standing still in the bind pose. */
function sitter({ color = 0, hat = 0, skin = 0, team = -1, kit = NO_KIT }) {
  const pos = new Float32Array(PART_COUNT * 3);
  const rot = new Float32Array(PART_COUNT * 4);
  PARTS.forEach((p, i) => {
    pos.set(p.pos, i * 3);
    rot[i * 4 + 3] = 1;
  });
  return {
    id: 0, color, hat, skin, team, kit, worn: NO_KIT, hyped: 0, wounds: 0, mended: 0, gush: 0, pos, rot, off: 0, hurt: new Float32Array(PART_COUNT), blood: 100, stamina: 100, charge: 0, w: 0, wp: [0, 0, 0], wq: [0, 0, 0, 1], slide: 0, hand: 1,
    alive: true, down: false, stun: false, guard: 0, strike: false, dash: false, protect: false, happy: true, dead: 0,
    look: [Math.sin(SITTING.turn) * 3, 1.75, Math.cos(SITTING.turn) * 3],
  };
}

/**
 * Head and shoulders of a character on a transparent background, px pixels square.
 * look = { color, hat, skin, team?, kit? } as in the view. The renderer is left as it was. Keep the result: it is
 * drawn afresh on every call. The first time somebody wears a look its files are still on their way: then the canvas
 * comes back empty and `canvas.pending` is a promise that keeps when the picture is on it.
 */
export function portrait(kit, renderer, look, px) {
  const out = blank(px);
  const small = kit.level?.plain;
  if (!lookNow(look.hat ?? 0, small)) out.pending = loadLook(look.hat ?? 0, small).then(() => { shoot(kit, renderer, look, px, out); out.pending = null; });
  else shoot(kit, renderer, look, px, out);
  return out;
}

function shoot(kit, renderer, look, px, out) {
  let room = studio.get(renderer);
  if (!room) studio.set(renderer, (room = makeStudio(renderer)));
  const { scene, camera } = room;
  const f = sitter(look);
  const view = new PersonView(kit, f, { quality: kit.level?.plain ? 'low' : 'medium' });
  const moment = { dt: 0.05, time: 1, ground: null };
  for (let i = 0; i < 8; i++) view.update(f, moment);
  view.body.receiveShadow = view.body.castShadow = false;
  if (view.hair) view.hair.castShadow = false;
  scene.add(view.group);

  const top = view.top + SITTING.room;
  const tall = top - SITTING.chest;
  const middle = (top + SITTING.chest) / 2;
  camera.position.set(Math.sin(SITTING.turn) * SITTING.away, middle + SITTING.up, Math.cos(SITTING.turn) * SITTING.away);
  camera.fov = (Math.atan(tall / 2 / SITTING.away) * 360) / Math.PI;
  camera.lookAt(0, middle, 0);
  camera.updateProjectionMatrix();

  const size = Math.round(px * FINER);
  const target = new THREE.WebGLRenderTarget(size, size);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const before = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), auto: renderer.autoClear, pixel: kit.pixel.value };
  kit.pixel.value = tall / SITTING.away / px;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = true;
  renderer.render(scene, camera);
  const pixels = new Uint8ClampedArray(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, new Uint8Array(pixels.buffer));
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  renderer.autoClear = before.auto;
  kit.pixel.value = before.pixel;
  target.dispose();
  scene.remove(view.group);
  view.dispose();

  const large = blank(size);
  large.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0);
  const g = out.getContext('2d');
  g.imageSmoothingQuality = 'high';
  // The picture comes out of the graphics card upside down.
  g.scale(1, -1);
  g.drawImage(large, 0, -px, px, px);
}

function blank(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
