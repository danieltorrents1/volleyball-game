// A plain floor for looking at characters, weapons and effects on the bench.
import { Batch } from '../kit.js';

export function build(kit) {
  const b = new Batch();
  b.box(60, 0.2, 60, '#b9b2a4', { p: [0, -0.1, 0], bevel: 0, ink: false });
  for (let i = -6; i <= 6; i++) {
    b.box(0.02, 0.004, 12, '#a49c8c', { p: [i, 0.002, 0], bevel: 0, ink: false });
    b.box(12, 0.004, 0.02, '#a49c8c', { p: [0, 0.002, i], bevel: 0, ink: false });
  }
  return {
    group: kit.mesh(b, { cast: false }),
    light: { sun: { color: '#fff3df', power: 2.5, from: [4, 9, 6] }, sky: { top: '#d5e2ff', ground: '#6b5b52', power: 1.7 }, fog: { color: '#c9c2b4', near: 25, far: 60 } },
  };
}
