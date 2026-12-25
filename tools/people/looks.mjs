// The eighteen people: body, face, skin, hair and what they wear. Shapes are names from the source (see Source.person):
// a plain name is one of its general bodies, `folder/name` a detail; details run from 0 to 1.
//   head     size of the head compared with the body         skin   photograph of skin that is the pattern for this one
//   brows    drawn on the skin   hair  { name, color, clip }   beard  { long, color, low }  a beard cut out of the face itself
//   wear     pieces from the source kit   garments come from clothes/index.mjs where it has something for the look
const man = (race, build = 'averagemuscle-averageweight', age = 'young') => ({ ...race, [`universal-male-${age}-${build}`]: 1 });
const woman = (race, build = 'averagemuscle-averageweight', age = 'young') => ({ ...race, [`universal-female-${age}-${build}`]: 1 });
const R = (kind, a) => Object.fromEntries(Object.entries(a).map(([r, w]) => [`${r}-${kind}`, w]));
const BLACK = '#241b15';

export const LOOKS = {
  bally: { mix: man(R('male-young', { african: 0.5, caucasian: 0.5 }), 'maxmuscle-averageweight'), skin: 'young_african_male', wear: ['outfit_male_casualsuit04', 'shoes_shoes04'] },
  hood: { mix: { ...man(R('male-young', { african: 0.9, caucasian: 0.1 }), 'averagemuscle-minweight'), 'head/head-oval': 0.6 }, skin: 'young_african_male', brows: 1, wear: ['outfit_male_casualsuit02', 'shoes_shoes02'] },
  cap: { mix: { ...man(R('male-young', { caucasian: 0.8, asian: 0.2 })), 'nose/nose-hump-incr': 0.4, 'head/head-rectangular': 0.5 }, skin: 'young_caucasian_male', brows: 4, hair: { name: 'hair_short04', color: '#3a2a1c' }, wear: ['outfit_male_casualsuit05', 'shoes_shoes05'] },
  beanie: { mix: { ...man(R('male-young', { caucasian: 1 }), 'averagemuscle-maxweight'), 'head/head-round': 0.7, 'nose/nose-volume-incr': 0.5 }, skin: 'middleage_caucasian_male', brows: 6, beard: { long: 0.004, color: '#5a3a22' }, wear: ['outfit_male_casualsuit03', 'shoes_shoes06'] },
  bucket: { mix: { ...man(R('male-young', { asian: 1 }), 'minmuscle-averageweight'), 'cheek/l-cheek-bones-incr': 0.5 }, skin: 'young_asian_male', brows: 2, hair: { name: 'hair_short03', color: BLACK }, wear: ['outfit_male_casualsuit06', 'shoes_shoes03'] },
  parka: { mix: { ...man(R('male-young', { african: 0.45, asian: 0.55 }), 'minmuscle-averageweight'), 'chin/chin-prominent-incr': 0.4 }, skin: 'young_asian_male', brows: 3, wear: ['outfit_male_casualsuit05', 'shoes_shoes04'] },
  trim: { mix: { ...man(R('male-young', { african: 1 }), 'maxmuscle-averageweight'), 'chin/chin-width-incr': 0.4 }, skin: 'young_african_male', brows: 1, beard: { long: 0.0025, color: BLACK }, wear: ['outfit_male_casualsuit06', 'shoes_shoes02'] },
  hoops: { mix: { ...woman(R('female-young', { african: 0.4, caucasian: 0.6 })), 'mouth/mouth-lowerlip-volume-incr': 0.4 }, skin: 'young_african_female', brows: 9, hair: { name: 'hair_rehmanpolanski_hair_bun_brown', color: '#1d1410' }, wear: ['outfit_female_casualsuit01', 'shoes_shoes04'] },
  helmet: { mix: man(R('male-young', { caucasian: 0.7, african: 0.3 }), 'maxmuscle-averageweight'), skin: 'young_caucasian_male2', brows: 5, wear: ['outfit_male_casualsuit05', 'shoes_shoes06'] },
  pigeon: { mix: man(R('male-young', { caucasian: 0.5, asian: 0.5 }), 'minmuscle-minweight'), skin: 'young_caucasian_male', wear: ['outfit_male_casualsuit03', 'shoes_shoes05'] },
  nan: { mix: { ...woman(R('female-old', { caucasian: 1 }), 'minmuscle-maxweight', 'old'), 'head/head-round': 0.4 }, head: 0.98, skin: 'old_caucasian_female', brows: 8, hair: { name: 'hair_toigo_curled_under_bob_with_bangs', color: '#cfcac2' }, wear: ['outfit_female_casualsuit02', 'shoes_shoes05'] },
  gaffer: { mix: { ...man(R('male-old', { caucasian: 0.7 }), 'averagemuscle-maxweight', 'old'), 'caucasian-male-young': 0.3, 'nose/nose-volume-incr': 0.6, 'head/head-square': 0.6 }, skin: 'old_caucasian_male', brows: 11, hair: { name: 'hair_short02', color: '#8d8a86' }, wear: ['outfit_male_casualsuit01', 'shoes_shoes01'] },
  turban: { mix: { ...man(R('male-young', { caucasian: 0.62, african: 0.22, asian: 0.16 }), 'maxmuscle-averageweight'), 'nose/nose-hump-incr': 0.35, 'nose/nose-scale-vert-incr': 0.3, 'eyebrows/eyebrows-trans-down': 0.3 }, skin: 'young_caucasian_male2', brows: 6, beard: { long: 0.017, color: BLACK, low: 0.03 }, wear: ['outfit_male_casualsuit05', 'shoes_shoes04'] },
  kurta: { mix: { ...man(R('male-young', { caucasian: 0.55, african: 0.25, asian: 0.2 })), 'head/head-oval': 0.5, 'mouth/mouth-lowerlip-volume-incr': 0.4 }, skin: 'young_asian_male', brows: 4, hair: { name: 'hair_short02', color: BLACK }, beard: { long: 0.0018, color: BLACK }, wear: ['outfit_male_casualsuit04', 'shoes_shoes02'] },
  thobe: { mix: { ...man(R('male-young', { caucasian: 0.7, african: 0.3 }), 'averagemuscle-minweight'), 'nose/nose-hump-incr': 0.5, 'head/head-rectangular': 0.4 }, skin: 'young_caucasian_male', brows: 3, beard: { long: 0.007, color: BLACK }, wear: ['outfit_male_casualsuit05', 'shoes_shoes06'] },
  hijab: { mix: { ...woman(R('female-young', { african: 0.75, caucasian: 0.25 }), 'maxmuscle-minweight'), 'head/head-oval': 0.7, 'forehead/forehead-nubian-incr': 0.2, 'nose/nose-width2-decr': 0.6 }, skin: 'young_african_female', brows: 9, wear: ['outfit_female_casualsuit01', 'shoes_shoes04'] },
  auntie: { mix: { ...woman(R('female-old', { caucasian: 0.45, african: 0.2, asian: 0.05 }), 'averagemuscle-maxweight', 'old'), 'caucasian-female-young': 0.3, 'head/head-round': 0.5 }, skin: 'middleage_asian_female', brows: 10, hair: { name: 'hair_braid01', color: '#4a4642' }, wear: ['outfit_female_casualsuit02', 'shoes_shoes05'] },
  adeer: { mix: { ...man(R('male-old', { african: 0.75, caucasian: 0.1 }), 'averagemuscle-minweight', 'old'), 'african-male-young': 0.15, 'head/head-oval': 0.5, 'nose/nose-width2-decr': 0.4 }, skin: 'old_african_male', brows: 5, beard: { long: 0.011, color: '#a8481c' }, wear: ['outfit_male_casualsuit01', 'shoes_shoes03'] },
};
