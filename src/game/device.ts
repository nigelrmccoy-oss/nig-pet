import type { Slot, PetState } from '../logic/types';
import { activePet, canPlay, cleanUp, feedMeal, feedSnack, giveMedicine, playResult, rand, scold, toggleLight, newPet } from '../logic/pet';
import { getSpecies, getVersion } from '../logic/versions';
import { Lcd, COLOUR, MONO } from '../render/lcd';
import { eggSprite, HEART, POOP, petSprite, type Mood } from '../render/sprites';
import type { Sound } from './sound';

export type Btn = 'A' | 'B' | 'C';
type Mode = 'main' | 'food' | 'stats' | 'game';
type AnimKind = 'eat' | 'snack' | 'no' | 'yes' | 'clean' | 'med' | 'scold' | 'evolve';
const ICON_NAMES = ['food', 'light', 'play', 'medicine', 'clean', 'scold', 'stats'] as const;
const ICON_POS: [number, number][] = [[2, 0], [14, 0], [26, 0], [38, 0], [2, 25], [14, 25], [26, 25], [38, 25]];

interface GameState { kind: 'guess' | 'timing'; round: number; wins: number; pick: 0 | 1; reveal: { until: number; win: boolean; hidden: 0 | 1 } | null; t0: number; done: { until: number; win: boolean } | null }

export class Device {
  mode: Mode = 'main'; sel = -1; foodSel = 0; statPage = 0;
  private anim: { kind: AnimKind; until: number } | null = null;
  private game: GameState | null = null;
  private px = 16; private dir = 1; private frame = 0; private lastFrame = 0; private lastWalk = 0; private lastBeep = 0;
  private seen = '';
  constructor(public slot: Slot, private sound: Sound, private changed: () => void) { this.seen = this.stageKey(); }
  get pet(): PetState { return activePet(this.slot); }
  private stageKey(): string { const p = this.pet; return `${this.slot.active}:${p.stage}:${p.speciesId}`; }
  private play(kind: AnimKind, ms = 1400): void { this.anim = { kind, until: performance.now() + ms }; }

  press(b: Btn): void {
    this.sound.press();
    const p = this.pet, now = performance.now();
    if (p.stage === 'dead') { if (b === 'B') { this.slot.pets[this.slot.active] = newPet(getVersion(this.slot.versionId), p.name); this.slot.log.push('A new egg appears.'); this.mode = 'main'; this.sel = -1; this.changed(); } return; }
    if (this.anim && this.anim.kind !== 'evolve') return;
    if (this.mode === 'game') { this.gamePress(b, now); return; }
    if (this.mode === 'food') {
      if (b === 'A') this.foodSel ^= 1;
      else if (b === 'C') this.mode = 'main';
      else { const r = this.foodSel === 0 ? feedMeal(p) : feedSnack(this.slot, p); this.mode = 'main'; this.sel = -1; if (r === 'ok') { this.play(this.foodSel === 0 ? 'eat' : 'snack'); this.sound.ok(); } else { this.play('no'); this.sound.no(); if (p.call === null && !p.asleep) { p.discipline = Math.max(0, p.discipline); } } this.changed(); }
      return;
    }
    if (this.mode === 'stats') { if (b === 'A') this.statPage = (this.statPage + 1) % 4; else this.mode = 'main'; return; }
    if (b === 'A') { this.sel = (this.sel + 1) % ICON_NAMES.length; return; }
    if (b === 'C') { if (this.sel >= 0) this.sel = -1; else if (this.slot.pets.length > 1) { this.slot.active = (this.slot.active + 1) % this.slot.pets.length; this.seen = this.stageKey(); this.changed(); } return; }
    if (this.sel < 0) return;
    switch (ICON_NAMES[this.sel]) {
      case 'food': this.mode = 'food'; this.foodSel = 0; break;
      case 'light': toggleLight(p); this.changed(); break;
      case 'play': if (canPlay(p)) { this.game = { kind: getVersion(this.slot.versionId).miniGame, round: 0, wins: 0, pick: 0, reveal: null, t0: now, done: null }; this.mode = 'game'; } else { this.play('no'); this.sound.no(); } break;
      case 'medicine': if (giveMedicine(p) === 'ok') { this.play('med'); this.sound.ok(); } else { this.play('no'); this.sound.no(); } this.changed(); break;
      case 'clean': if (cleanUp(p) === 'ok') { this.play('clean'); this.sound.ok(); this.changed(); } break;
      case 'scold': { const r = scold(p); this.play(r === 'ok' ? 'scold' : 'no'); r === 'ok' ? this.sound.ok() : this.sound.no(); this.changed(); break; }
      case 'stats': this.mode = 'stats'; this.statPage = 0; break;
    }
  }

  private gamePress(b: Btn, now: number): void {
    const g = this.game; if (!g || g.reveal || g.done) return;
    if (b === 'C') { this.mode = 'main'; this.game = null; return; }
    const rounds = g.kind === 'guess' ? 5 : 3, need = g.kind === 'guess' ? 3 : 2;
    let win: boolean, hidden: 0 | 1 = 0;
    if (g.kind === 'guess') { if (b === 'A') { g.pick = g.pick === 0 ? 1 : 0; return; } hidden = rand(this.slot) < 0.5 ? 0 : 1; win = hidden === g.pick; }
    else { if (b === 'A') return; win = Math.abs(this.markerPos(now) - 19.5) <= 4; }
    if (win) g.wins++;
    g.reveal = { until: now + 900, win, hidden };
    g.round++;
    if (g.round >= rounds) { const w = g.wins >= need; g.done = { until: now + 1800, win: w }; playResult(this.pet, w); this.changed(); }
  }
  private markerPos(now: number): number { const t = ((now - (this.game?.t0 ?? 0)) / 1000) * 34 + 7 * (this.game?.round ?? 0); const m = t % 78; return m < 39 ? m : 78 - m; }

  update(now: number): void {
    const p = this.pet;
    if (now - this.lastFrame > 600) { this.lastFrame = now; this.frame ^= 1; }
    if (now - this.lastWalk > 1500 && !p.asleep && p.stage !== 'egg' && p.stage !== 'dead') { this.lastWalk = now; const dx = [-2, 0, 2][Math.floor(Math.random() * 3)]!; if (dx) this.dir = dx; this.px = Math.max(0, Math.min(32, this.px + dx)); }
    if (this.anim && now > this.anim.until) this.anim = null;
    const g = this.game;
    if (g?.reveal && now > g.reveal.until) g.reveal = null;
    if (g?.done && now > g.done.until) { this.game = null; this.mode = 'main'; this.play(g.done.win ? 'yes' : 'no'); }
    const key = this.stageKey();
    if (key !== this.seen) { if (key.split(':')[0] === this.seen.split(':')[0] && p.stage !== 'egg') { this.play('evolve', 2600); this.sound.evolve(); } this.seen = key; }
    if (p.call && p.stage !== 'dead' && now - this.lastBeep > 4000) { this.lastBeep = now; this.sound.attention(); }
  }

  private mood(): Mood {
    const p = this.pet;
    if (this.anim?.kind === 'eat' || this.anim?.kind === 'snack') return 'eat';
    if (this.anim?.kind === 'yes' || this.anim?.kind === 'med') return 'happy';
    if (p.asleep) return 'sleep';
    if (p.sick) return 'sick';
    if (p.hunger === 0 || p.happy === 0) return 'sad';
    return p.happy >= 3 && this.frame ? 'happy' : 'normal';
  }

  render(lcd: Lcd, now: number): void {
    const v = getVersion(this.slot.versionId), p = this.pet;
    lcd.palette = v.colour ? COLOUR : MONO;
    lcd.hue = v.colour ? getSpecies(v, p.speciesId).look.hue : null;
    lcd.clear();
    if (this.mode === 'stats') { this.renderStats(lcd, p); lcd.flush(); return; }
    if (this.mode === 'food') { lcd.text('MEAL', 4, 4); lcd.text('SNACK', 4, 12); lcd.text('>', 0, this.foodSel === 0 ? 4 : 12); lcd.icon('food', 38, 4); lcd.text('A:PICK', 2, 24); lcd.flush(); return; }
    if (this.mode === 'game' && this.game) { this.renderGame(lcd, now); lcd.flush(); return; }
    ICON_NAMES.forEach((n, i) => { const [x, y] = ICON_POS[i]!; lcd.icon(n, x, y, this.sel === i); });
    const [ax, ay] = ICON_POS[7]!; if (p.call && Math.floor(now / 350) % 2 === 0) lcd.icon('attention', ax, ay, true); else if (!p.call) lcd.icon('attention', ax, ay);
    const spec = getSpecies(v, p.speciesId);
    if (this.anim?.kind === 'evolve' && Math.floor(now / 150) % 2 === 0) lcd.rect(8, 8, 32, 16, 1);
    else if (p.stage === 'egg') lcd.sprite(eggSprite(this.frame), 16, 8);
    else if (this.anim?.kind === 'no') lcd.sprite(petSprite(spec.look, p.stage, this.frame, 'sad'), 16 + (this.frame ? 2 : -2), 8);
    else lcd.sprite(petSprite(spec.look, p.stage, this.frame, this.mood()), this.px, 8, this.dir < 0);
    if (p.asleep) { lcd.text('Z', 34, 9); if (this.frame) lcd.text('Z', 38, 11); }
    for (let i = 0; i < p.poops; i++) lcd.bitmap(POOP, 42 - i * 6, 19, 1);
    if (p.sick) { lcd.rect(31, 10, 5, 1); lcd.rect(33, 8, 1, 5); }
    if (this.anim?.kind === 'eat') lcd.icon('food', 3, 12);
    if (this.anim?.kind === 'clean') lcd.rect(0, 20, ((now / 50) | 0) % 48, 3, 1);
    if (this.anim?.kind === 'scold') lcd.text('!', 4, 10);
    if (p.stage === 'dead') { lcd.text('R.I.P.', 2, 10); lcd.text('B: NEW EGG', 2, 18); }
    if (!p.lightOn || (p.asleep && !p.lightOn)) lcd.dim();
    lcd.flush();
  }

  private renderStats(lcd: Lcd, p: PetState): void {
    if (this.statPage === 0) { lcd.text(`AGE ${Math.floor(p.ageMin / 1440)}D`, 2, 6); lcd.text(`WT ${p.weight}`, 2, 14); lcd.text(p.stage.toUpperCase(), 2, 22); }
    else if (this.statPage === 1) { lcd.text('DISCIPLINE', 2, 6); lcd.rect(2, 16, 44, 5, 1); lcd.rect(3, 17, 42, 3, 0); lcd.rect(3, 17, Math.round(42 * p.discipline / 100), 3, 1); }
    else { lcd.text(this.statPage === 2 ? 'HUNGER' : 'HAPPY', 2, 6); for (let i = 0; i < 4; i++) { if (i < (this.statPage === 2 ? p.hunger : p.happy)) lcd.bitmap(HEART, 4 + i * 10, 16, 1); else { lcd.bitmap(HEART, 4 + i * 10, 16, 1); lcd.rect(5 + i * 10, 17, 3, 2, 0); } } }
  }

  private renderGame(lcd: Lcd, now: number): void {
    const g = this.game!, v = getVersion(this.slot.versionId), spec = getSpecies(v, this.pet.speciesId);
    lcd.text(g.kind === 'guess' ? 'L OR R?' : 'STOP B', 2, 2); lcd.text(`${g.round}:${g.wins}`, 38, 2);
    lcd.sprite(petSprite(spec.look, this.pet.stage, this.frame, g.reveal ? (g.reveal.win ? 'happy' : 'sad') : 'normal'), 0, 8);
    if (g.kind === 'guess') {
      const dirv = g.reveal ? g.reveal.hidden : g.pick;
      lcd.text(dirv === 0 ? '<<' : '>>', 24, 14); if (!g.reveal) lcd.text('A:SWAP B:GO', 2, 26);
    } else {
      lcd.rect(4, 22, 40, 1); lcd.rect(23 - 4, 20, 1, 5); lcd.rect(23 + 4, 20, 1, 5);
      const m = g.reveal || g.done ? 20 : this.markerPos(now); lcd.rect(4 + Math.round(m), 18, 2, 4, 1);
    }
    if (g.reveal) lcd.text(g.reveal.win ? 'WIN' : 'MISS', 24, 8);
    if (g.done) { lcd.rect(0, 0, 48, 32, 0); lcd.text(g.done.win ? 'YOU WIN!' : 'TRY AGAIN', 4, 13); }
  }
}
