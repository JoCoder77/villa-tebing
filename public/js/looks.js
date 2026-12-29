// What a character can look like. Shared by the client and the server's validation.
export const SKIN = ['#fbe3d0', '#f3cfb0', '#e5b48c', '#d19a6c', '#b57a4c', '#96603a', '#7a4a2c', '#5e3721', '#452818', '#2f1b11'];
export const HAIR_COLORS = ['#14100f', '#2e1c14', '#54331f', '#8a5a30', '#c08a45', '#e8cd8a', '#a8391f', '#8c9096', '#f2f0ea', '#e85a9b', '#3d8fd6', '#37b58a', '#7b52c7'];
export const CLOTHES = ['#fbf8f1', '#22262a', '#8a8f94', '#1f7a78', '#6db7d6', '#26385f', '#6b3a62', '#f2a0a8', '#ef6f53', '#c8372f', '#f7b733', '#93a583', '#2b6440', '#a5673a', '#e4d9c3'];
export const OPTIONS = {
  hair: { dreads: 'Long dreads', dreadsShort: 'Short dreads', dreadsBun: 'Dread bun', dreadsHalf: 'Half-up dreads', braids: 'Box braids', cornrows: 'Cornrows', afro: 'Afro', curly: 'Curly', fade: 'High top fade', buzz: 'Buzz cut', short: 'Short', swept: 'Side swept', mohawk: 'Mohawk', long: 'Long', ponytail: 'Ponytail', bun: 'Bun', bald: 'Bald' },
  beard: { none: 'None', stubble: 'Stubble', goatee: 'Goatee', full: 'Full beard', mustache: 'Mustache' },
  body: { slim: 'Slim', regular: 'Regular', broad: 'Broad', curvy: 'Curvy' },
  top: { tee: 'T-shirt', tank: 'Tank top', hoodie: 'Hoodie', aloha: 'Aloha shirt', crop: 'Crop top', none: 'Shirtless' },
  bottom: { shorts: 'Shorts', pants: 'Pants', sarong: 'Sarong', skirt: 'Skirt' },
  shoes: { sneakers: 'Sneakers', slides: 'Slides', barefoot: 'Barefoot' },
  eyewear: { none: 'None', shades: 'Shades', round: 'Round glasses' },
  hat: { none: 'None', cap: 'Cap', bucket: 'Bucket hat', beanie: 'Beanie', straw: 'Straw hat', flower: 'Frangipani', phones: 'Headphones' },
  chain: { none: 'None', gold: 'Gold chain', shell: 'Shell necklace' },
};
export const COLORS = { skin: SKIN, hairColor: HAIR_COLORS, topColor: CLOTHES, bottomColor: CLOTHES, shoeColor: CLOTHES, hatColor: CLOTHES };
export const DEFAULT_LOOK = {
  hair: 'dreads', beard: 'none', body: 'regular', top: 'aloha', bottom: 'shorts', shoes: 'slides', eyewear: 'none', hat: 'none', chain: 'none',
  skin: SKIN[5], hairColor: HAIR_COLORS[0], topColor: '#1f7a78', bottomColor: '#e4d9c3', shoeColor: '#fbf8f1', hatColor: '#ef6f53',
};

export function cleanLook(raw) {
  const out = { ...DEFAULT_LOOK };
  if (!raw || typeof raw !== 'object') return out;
  for (const k in OPTIONS) if (typeof raw[k] === 'string' && Object.hasOwn(OPTIONS[k], raw[k])) out[k] = raw[k];
  for (const k in COLORS) if (/^#[0-9a-f]{6}$/i.test(raw[k])) out[k] = raw[k];
  return out;
}

export function randomLook() {
  const pick = (a) => a[(Math.random() * a.length) | 0], out = {};
  for (const k in OPTIONS) out[k] = pick(Object.keys(OPTIONS[k]));
  for (const k in COLORS) out[k] = pick(COLORS[k]);
  for (const k of ['hat', 'eyewear', 'beard', 'chain']) if (Math.random() < 0.55) out[k] = 'none';
  return out;
}
