// The bones of shared/skeleton.js by name, as the builder wants them. That file is where they are defined: the game moves
// it, and street/shape.mjs draws everybody on it. All people have the same joints, because a fight has to be fair.
import { SKELETON } from '../../shared/skeleton.js';

/** The segments of an R15 character, in the order of the files. */
export const SEGMENTS = ['LowerTorso', 'UpperTorso', 'Head', 'RightUpperArm', 'RightLowerArm', 'RightHand', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand',
  'RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot'];

/** { name, parent, segment, part }: the bone it hangs on or null, the segment it belongs to, the physical part that moves it. */
export const BONES = SKELETON.map(({ name, parent, segment, part }) => ({ name, parent: SKELETON[parent]?.name ?? null, segment: SKELETON[segment].name, part }));
const INDEX = new Map(BONES.map((b, i) => [b.name, i]));
export const boneIndex = (name) => INDEX.get(name);
