// What things can be made of. One table for the web page and for Roblox: the order of the rows is the order of the
// layers in the texture made by bake.js, and the last columns say what each becomes in Roblox Studio.
//
//   size    metres covered by one tile of the texture       bump   strength of the relief
//   metal   0 = paint, stone, cloth; 1 = bare metal         grain  true: the pattern runs along the length of a shape
//   colour  the average colour of the real thing, for shapes that give none
//   roblox  Enum.Material, the BaseMaterial of the MaterialVariant that carries the baked textures; studs = StudsPerTile (0.28 m to a stud)
const row = (key, size, bump, metal, colour, roblox, more) => ({ key, size, bump, metal, colour, roblox, studs: +(size / 0.28).toFixed(2), grain: false, ...more });

export const MATERIALS = [
  row('plain', 1, 0, 0, '#808080', 'SmoothPlastic'),
  row('brick', 0.9, 1, 0, '#8a5a44', 'Brick'),
  row('concrete', 2, 0.7, 0, '#8d8b86', 'Concrete'),
  row('asphalt', 1.2, 0.8, 0, '#3d3e40', 'Asphalt'),
  row('plaster', 1.6, 0.6, 0, '#cfc8ba', 'Plaster'),
  row('metal', 0.5, 0.35, 1, '#b9bcc0', 'Metal', { grain: true }),
  row('paint', 1.1, 0.5, 0, '#4b5b57', 'Metal'),
  row('rust', 0.8, 0.9, 0.25, '#6b3f28', 'CorrodedMetal'),
  row('wood', 0.7, 0.7, 0, '#7d5638', 'Wood', { grain: true }),
  row('glass', 1.5, 0.05, 0, '#9fb4b8', 'Glass'),
  row('plastic', 0.4, 0.25, 0, '#777777', 'Plastic'),
  row('rubber', 0.3, 0.6, 0, '#222222', 'Rubber'),
  row('cloth', 0.03, 0.4, 0, '#555a66', 'Fabric'),
  row('nylon', 0.08, 0.35, 0, '#444a55', 'Fabric'),
  row('leather', 0.18, 0.9, 0, '#4a3426', 'Leather'),
  row('skin', 0.05, 0.45, 0, '#a5765a', 'SmoothPlastic'),
  row('tile', 1.2, 0.8, 0, '#d8d6cf', 'CeramicTiles'),
  row('foliage', 0.9, 1, 0, '#3d5230', 'LeafyGrass'),
  row('water', 2.4, 0.12, 0, '#26302f', 'Glass'),
  row('light', 1, 0, 0, '#ffffff', 'Neon'),
];

export const LAYER = Object.fromEntries(MATERIALS.map((m, i) => [m.key, i]));

/** Number of a material for the vertex data; along = 0, 1, 2 for a shape whose length runs along x, y or z. */
export function code(key, along = 0) {
  const i = LAYER[key];
  if (i === undefined) throw new Error(`No material called ${key}`);
  return i + (MATERIALS[i].grain ? along * 32 : 0);
}
