// STUB: a plain disc per weapon pad. To be replaced.
import { Batch } from './kit.js';

export class Pads {
  constructor({ kit, scene }) {
    Object.assign(this, { kit, scene });
    this.discs = [];
  }

  update(view) {
    while (this.discs.length < view.pads.length) {
      const b = new Batch();
      b.cyl(0.45, 0.5, 0.05, '#d9a441');
      const m = this.kit.mesh(b);
      this.discs.push(m);
      this.scene.add(m);
    }
    this.discs.forEach((m, i) => {
      m.visible = i < view.pads.length;
      if (m.visible) m.position.set(...view.pads[i].p);
    });
  }
}
