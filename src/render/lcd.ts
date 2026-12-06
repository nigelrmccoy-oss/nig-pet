import { ICONS } from './sprites';

export const LW = 48, LH = 32, CELL = 8;
const FONT_SRC: Record<string, string> = {
  A: '###/#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '.##/#../#../#../.##', D: '##./#.#/#.#/#.#/##.', E: '###/#../##./#../###',
  F: '###/#../##./#../#..', G: '.##/#../#.#/#.#/.##', H: '#.#/#.#/###/#.#/#.#', I: '###/.#./.#./.#./###', J: '..#/..#/..#/#.#/.#.',
  K: '#.#/#.#/##./#.#/#.#', L: '#../#../#../#../###', M: '#.#/###/###/#.#/#.#', N: '##./#.#/#.#/#.#/#.#', O: '.#./#.#/#.#/#.#/.#.',
  P: '##./#.#/##./#../#..', Q: '.#./#.#/#.#/##./.##', R: '##./#.#/##./#.#/#.#', S: '.##/#../.#./..#/##.', T: '###/.#./.#./.#./.#.',
  U: '#.#/#.#/#.#/#.#/###', V: '#.#/#.#/#.#/#.#/.#.', W: '#.#/#.#/###/###/#.#', X: '#.#/#.#/.#./#.#/#.#', Y: '#.#/#.#/.#./.#./.#.',
  Z: '###/..#/.#./#../###', '0': '###/#.#/#.#/#.#/###', '1': '.#./##./.#./.#./###', '2': '##./..#/.#./#../###', '3': '##./..#/.##/..#/##.',
  '4': '#.#/#.#/###/..#/..#', '5': '###/#../##./..#/##.', '6': '.##/#../###/#.#/###', '7': '###/..#/.#./.#./.#.', '8': '###/#.#/###/#.#/###',
  '9': '###/#.#/###/..#/##.', '.': '.../.../.../.../.#.', '!': '.#./.#./.#./.../.#.', '-': '.../.../###/.../...', '?': '##./..#/.#./.../.#.',
  ':': '.../.#./.../.#./...', '/': '..#/..#/.#./#../#..', '<': '..#/.#./#../.#./..#', '>': '#../.#./..#/.#./#..', ' ': '.../.../.../.../...',
};
const FONT = new Map(Object.entries(FONT_SRC).map(([k, v]) => [k, v.split('/')]));

export interface Palette { bg: string; ghost: string; ink: string; accent: string }
export const MONO: Palette = { bg: '#b2c29a', ghost: '#a7b78f', ink: '#27301f', accent: '#27301f' };
export const COLOUR: Palette = { bg: '#eaf6ff', ghost: '#d9e9f6', ink: '#223a63', accent: '#ff7aa8' };

/** 48x32 pixel LCD drawn into a canvas; used as the 3D screen's texture. */
export class Lcd {
  readonly canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  readonly buf = new Uint8Array(LW * LH);
  palette: Palette = MONO;
  hue: string | null = null;
  constructor() { this.canvas.width = LW * CELL; this.canvas.height = LH * CELL; this.ctx = this.canvas.getContext('2d')!; }
  clear(): void { this.buf.fill(0); }
  px(x: number, y: number, v = 1): void { if (x >= 0 && y >= 0 && x < LW && y < LH) this.buf[y * LW + x] = v; }
  rect(x: number, y: number, w: number, h: number, v = 1): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, v); }
  bitmap(rows: string[], x: number, y: number, v = 1, invert = false): void {
    if (invert) this.rect(x - 1, y - 1, rows[0]!.length + 2, rows.length + 2, 1);
    rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') this.px(x + i, y + j, invert ? 0 : v); }));
  }
  icon(name: string, x: number, y: number, invert = false): void { this.bitmap(ICONS[name]!, x, y, 1, invert); }
  sprite(s: Uint8Array, x: number, y: number, flip = false): void {
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = s[j * 16 + (flip ? 15 - i : i)]!; if (v) this.px(x + i, y + j, v); }
  }
  text(str: string, x: number, y: number, v = 1): void {
    let cx = x;
    for (const ch of str.toUpperCase()) { const g = FONT.get(ch) ?? FONT.get('?')!; g.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') this.px(cx + i, y + j, v); })); cx += 4; }
  }
  textW(str: string): number { return str.length * 4 - 1; }
  dim(): void { for (let y = 8; y < 24; y++) for (let x = 0; x < LW; x++) if ((x + y) % 2 === 0) this.px(x, y, 1); }
  flush(): void {
    const c = this.ctx, p = this.palette, colour = p === COLOUR;
    c.fillStyle = p.bg; c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
      const v = this.buf[y * LW + x]!;
      if (v === 0 || (v === 2 && !colour)) { c.fillStyle = p.ghost; c.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2); continue; }
      c.fillStyle = v === 2 ? p.accent : colour && this.hue && y >= 8 && y < 24 ? this.hue : p.ink;
      c.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
    }
  }
}
