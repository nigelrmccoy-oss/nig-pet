import type { Look, Stage } from '../logic/types';

export type Mood = 'normal' | 'happy' | 'sad' | 'sleep' | 'sick' | 'eat';
const SHAPES: Record<Look['shape'], { rx: number; ry: number }> = {
  blob: { rx: 5.2, ry: 4.6 }, tall: { rx: 4, ry: 6.2 }, wide: { rx: 6.6, ry: 4 }, ghost: { rx: 4.6, ry: 5.6 },
  spiky: { rx: 4.8, ry: 4.6 }, egg: { rx: 4, ry: 5.2 }, tadpole: { rx: 3.6, ry: 3.6 },
};
const SCALE: Record<Stage, number> = { egg: 0.8, baby: 0.62, child: 0.82, teen: 0.93, adult: 1, dead: 1 };

/** Procedural 16x16 pixel pet. 0 = off, 1 = body, 2 = accent (blush). Original art, generated from a Look. */
export function petSprite(look: Look, stage: Stage, frame: number, mood: Mood): Uint8Array {
  const g = new Uint8Array(256);
  const set = (x: number, y: number, v: number): void => { if (x >= 0 && x < 16 && y >= 0 && y < 16) g[y * 16 + x] = v; };
  const mir = (x: number, y: number, v: number): void => { set(x, y, v); set(15 - x, y, v); };
  const sh = SHAPES[stage === 'dead' ? 'ghost' : look.shape];
  const sc = SCALE[stage];
  const rx = Math.max(2, sh.rx * sc), ry = Math.max(2.2, sh.ry * sc);
  const cy = 14.5 - ry;
  const isGhost = stage === 'dead' || look.shape === 'ghost';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = (x - 7.5) / rx, dy = (y - cy) / ry;
    let inside = dx * dx + dy * dy <= 1;
    if (isGhost && y >= cy) inside = Math.abs(dx) <= 1 && y <= 14 - (x % 2 === 0 ? 0 : 1);
    if (look.shape === 'spiky' && !inside && dx * dx + dy * dy <= 1.45 && (x + y) % 3 === 0 && stage !== 'dead') inside = true;
    if (inside) set(x, y, 1);
  }
  const top = Math.ceil(cy - ry), off = Math.max(1, Math.round(rx * 0.4));
  const lx = 7 - off, ey = Math.round(cy - ry * 0.2), my = Math.round(cy + ry * 0.45);
  const eyes = stage === 'dead' || mood === 'sick' ? 'x' : mood === 'sleep' ? 'sleepy' : mood === 'happy' ? 'happy' : look.eyes;
  switch (eyes) {
    case 'dots': mir(lx, ey, 0); break;
    case 'big': mir(lx, ey, 0); mir(lx, ey + 1, 0); mir(lx + 1, ey, 0); mir(lx + 1, ey + 1, 0); break;
    case 'sleepy': mir(lx, ey, 0); mir(lx + 1, ey, 0); break;
    case 'angry': mir(lx, ey - 1, 0); mir(lx + 1, ey, 0); break;
    case 'happy': mir(lx, ey + 1, 0); mir(lx + 1, ey, 0); mir(lx + 2, ey + 1, 0); break;
    case 'x': mir(lx, ey - 1, 0); mir(lx + 2, ey - 1, 0); mir(lx + 1, ey, 0); mir(lx, ey + 1, 0); mir(lx + 2, ey + 1, 0); break;
  }
  if (ry >= 3 && stage !== 'dead') {
    if (mood === 'happy') { set(7, my, 0); set(8, my, 0); mir(6, my - 1, 0); }
    else if (mood === 'sad' || mood === 'sick') { set(7, my, 0); set(8, my, 0); mir(6, my + 1, 0); }
    else if (mood === 'eat') { const o = frame % 2; for (let i = 0; i <= o; i++) { set(7, my + i, 0); set(8, my + i, 0); } }
    else if (mood !== 'sleep') { set(7, my, 0); set(8, my, 0); }
  }
  if (stage !== 'baby' && stage !== 'egg' && stage !== 'dead') {
    const ex = Math.round(7.5 - rx * 0.7);
    if (look.ears === 'round') { mir(ex, top - 1, 1); mir(ex + 1, top - 1, 1); mir(ex, top - 2, 1); mir(ex + 1, top - 2, 1); }
    if (look.ears === 'point') { mir(ex, top - 1, 1); mir(ex, top - 2, 1); mir(ex + 1, top - 1, 1); }
    if (look.ears === 'antenna') { set(7, top - 1, 1); set(7, top - 2, 1); set(8, top - 3 + (frame % 2), 1); set(8, top - 2, 0); }
    if (look.extra === 'blush') { mir(lx - 1, ey + 2, 2); }
    if (look.extra === 'tuft') { set(7, top - 1, 1); set(8, top - 1, 1); set(8, top - 2, 1); }
    if (look.extra === 'tail') { const tx = Math.round(7.5 + rx); set(tx, Math.round(cy + ry) - 2, 1); set(tx + 1, Math.round(cy + ry) - 3 - (frame % 2), 1); }
    if (look.extra === 'bow') { set(10, top - 1, 1); set(12, top - 1, 1); set(11, top, 0); set(11, top - 1, 1); }
  }
  if (stage === 'dead') { for (let x = 5; x <= 10; x++) set(x, 0, 1); }
  if (frame % 2 === 1 && stage !== 'dead') { for (let y = 0; y < 15; y++) for (let x = 0; x < 16; x++) { g[y * 16 + x] = g[(y + 1) * 16 + x] ?? 0; } for (let x = 0; x < 16; x++) g[15 * 16 + x] = 0; }
  return g;
}

export function eggSprite(frame: number): Uint8Array {
  const g = new Uint8Array(256);
  const dx = frame % 2 === 1 ? 1 : 0;
  for (let y = 3; y < 15; y++) for (let x = 0; x < 16; x++) {
    const a = (x - 7.5) / 4.2, b = (y - 9) / 6;
    if (a * a + b * b <= 1) g[y * 16 + Math.min(15, x + dx)] = 1;
  }
  for (const [x, y] of [[6, 7], [9, 9], [7, 11], [10, 6]] as const) g[y * 16 + x + dx] = 0;
  return g;
}

/** 7x7 icon bitmaps (original line art). */
export const ICONS: Record<string, string[]> = {
  food: ['...#...', '..###..', '.#####.', '#######', '#######', '#######', '.#####.'],
  light: ['..###..', '.#####.', '.#####.', '.#####.', '..###..', '..###..', '...#...'],
  play: ['#######', '#.....#', '#.#.#.#', '#..#..#', '#.#.#.#', '#.....#', '#######'],
  medicine: ['..###..', '..#.#..', '###.###', '#.....#', '###.###', '..#.#..', '..###..'],
  clean: ['#.#.#.#', '.#.#.#.', '#######', '.#####.', '.#####.', '..###..', '...#...'],
  scold: ['..###..', '..###..', '..###..', '..###..', '.......', '..###..', '..###..'],
  stats: ['......#', '....#.#', '..#.#.#', '#.#.#.#', '#.#.#.#', '#.#.#.#', '#######'],
  attention: ['..###..', '.#####.', '.#####.', '.#####.', '#######', '.......', '...#...'],
};
export const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'];
export const POOP = ['..#..', '.###.', '#####', '#####'];
