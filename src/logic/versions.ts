import type { Look, Species, Version, EvoRule, Stage } from './types';

const sp = (id: string, name: string, stage: Stage, shape: Look['shape'], ears: Look['ears'], eyes: Look['eyes'], extra: Look['extra'], hue: string, note: string): Species =>
  ({ id, name, stage, look: { shape, ears, eyes, extra, hue }, note });

const adultsFrom = (a: string, b: string, c: string, d: string): EvoRule[] => [
  { to: a, when: { careMax: 2, discMax: 1 } },
  { to: b, when: { careMax: 2, discMin: 2 } },
  { to: c, when: { careMin: 3, discMax: 1 } },
  { to: d, when: {} },
];

const gen1: Version = {
  id: 'gen1', name: 'Gen 1 · Classic', tagline: 'Monochrome LCD. One pet. Meals, snacks, play and a strict bedtime.',
  shell: '#ffd23f', colour: false, pets: 1, miniGame: 'guess', capMinutes: 720, lifespanDays: 12, first: 'pip',
  species: [
    sp('pip', 'Pip', 'baby', 'egg', 'none', 'dots', 'none', '#222', 'Just hatched.'),
    sp('bloop', 'Bloop', 'child', 'blob', 'none', 'dots', 'none', '#222', 'Round and curious.'),
    sp('dotty', 'Dotty', 'teen', 'blob', 'round', 'happy', 'blush', '#222', 'Well cared for teen.'),
    sp('smudge', 'Smudge', 'teen', 'wide', 'none', 'sleepy', 'none', '#222', 'Neglected teen.'),
    sp('gumdrop', 'Gumdrop', 'adult', 'tall', 'round', 'happy', 'bow', '#222', 'Best-cared adult.'),
    sp('plumpkin', 'Plumpkin', 'adult', 'wide', 'round', 'big', 'tuft', '#222', 'Happy but cheeky.'),
    sp('grumble', 'Grumble', 'adult', 'spiky', 'point', 'angry', 'none', '#222', 'Well behaved but under-loved.'),
    sp('scruff', 'Scruff', 'adult', 'spiky', 'none', 'sleepy', 'tail', '#222', 'Scruffy and wild.'),
  ],
  evo: {
    pip: [{ to: 'bloop', when: {} }],
    bloop: [{ to: 'dotty', when: { careMax: 2 } }, { to: 'smudge', when: {} }],
    dotty: adultsFrom('gumdrop', 'plumpkin', 'grumble', 'scruff'),
    smudge: [{ to: 'grumble', when: { discMax: 1 } }, { to: 'scruff', when: {} }],
  },
};

const gen2: Version = {
  id: 'gen2', name: 'Gen 2 · Twin Nest', tagline: 'Two pets in one egg. Press C on the main screen to swap who you are looking after.',
  shell: '#8fd6c4', colour: false, pets: 2, miniGame: 'guess', capMinutes: 720, lifespanDays: 14, first: 'nubbin',
  species: [
    sp('nubbin', 'Nubbin', 'baby', 'egg', 'antenna', 'dots', 'none', '#222', 'A sprout-eared hatchling.'),
    sp('pebble', 'Pebble', 'child', 'blob', 'antenna', 'big', 'none', '#222', 'Rolls everywhere.'),
    sp('sprig', 'Sprig', 'teen', 'tall', 'antenna', 'happy', 'tuft', '#222', 'Perky teen.'),
    sp('moss', 'Moss', 'teen', 'wide', 'none', 'sleepy', 'tuft', '#222', 'Droopy teen.'),
    sp('fernling', 'Fernling', 'adult', 'tall', 'antenna', 'happy', 'blush', '#222', 'Graceful adult.'),
    sp('bramble', 'Bramble', 'adult', 'spiky', 'antenna', 'angry', 'none', '#222', 'Prickly adult.'),
    sp('thistle', 'Thistle', 'adult', 'spiky', 'round', 'big', 'tail', '#222', 'Stubborn but loyal.'),
    sp('lichen', 'Lichen', 'adult', 'wide', 'none', 'sleepy', 'none', '#222', 'Slow and sleepy.'),
    sp('sage', 'Sage', 'adult', 'ghost', 'antenna', 'happy', 'bow', '#222', 'Secret: perfect care and discipline.'),
  ],
  evo: {
    nubbin: [{ to: 'pebble', when: {} }],
    pebble: [{ to: 'sprig', when: { careMax: 2 } }, { to: 'moss', when: {} }],
    sprig: [{ to: 'sage', when: { careMax: 0, discMax: 0 } }, ...adultsFrom('fernling', 'thistle', 'bramble', 'lichen')],
    moss: [{ to: 'bramble', when: { discMax: 1 } }, { to: 'lichen', when: {} }],
  },
};

const gen3: Version = {
  id: 'gen3', name: 'Gen 3 · Colour Pop', tagline: 'Colour LCD and a timing mini game. Win games to unlock the champion form.',
  shell: '#ff7eb6', colour: true, pets: 1, miniGame: 'timing', capMinutes: 720, lifespanDays: 10, first: 'fizz',
  species: [
    sp('fizz', 'Fizz', 'baby', 'egg', 'none', 'big', 'blush', '#6cf', 'Bubbly baby.'),
    sp('spark', 'Spark', 'child', 'blob', 'point', 'big', 'none', '#fc4', 'Full of beans.'),
    sp('glimmer', 'Glimmer', 'teen', 'tall', 'point', 'happy', 'bow', '#f8c', 'Shiny teen.'),
    sp('static', 'Static', 'teen', 'spiky', 'point', 'angry', 'none', '#8d8', 'Fizzy, grumpy teen.'),
    sp('prism', 'Prism', 'adult', 'tall', 'round', 'happy', 'blush', '#a8f', 'Rainbow adult.'),
    sp('nova', 'Nova', 'adult', 'spiky', 'point', 'big', 'tuft', '#fa4', 'Explosive adult.'),
    sp('gloom', 'Gloom', 'adult', 'ghost', 'none', 'sleepy', 'none', '#678', 'Moody adult.'),
    sp('rumble', 'Rumble', 'adult', 'wide', 'round', 'angry', 'tail', '#c66', 'Big and loud.'),
    sp('champ', 'Champ', 'adult', 'tall', 'point', 'happy', 'bow', '#fd2', 'Secret: 8+ mini game wins.'),
  ],
  evo: {
    fizz: [{ to: 'spark', when: {} }],
    spark: [{ to: 'glimmer', when: { careMax: 2 } }, { to: 'static', when: {} }],
    glimmer: [{ to: 'champ', when: { winsMin: 8, careMax: 2 } }, ...adultsFrom('prism', 'nova', 'gloom', 'rumble')],
    static: [{ to: 'nova', when: { discMax: 1 } }, { to: 'rumble', when: {} }],
  },
};

export const VERSIONS: Version[] = [gen1, gen2, gen3];
export const getVersion = (id: string): Version => {
  const v = VERSIONS.find((x) => x.id === id);
  if (!v) throw new Error(`unknown version ${id}`);
  return v;
};
export const getSpecies = (v: Version, id: string): Species => {
  const s = v.species.find((x) => x.id === id);
  if (!s) throw new Error(`unknown species ${id}`);
  return s;
};
export const SHELL_COLOURS = ['#ffd23f', '#8fd6c4', '#ff7eb6', '#7aa8ff', '#c9a0ff', '#ff9a52', '#f2f2f2'];
