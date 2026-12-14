import type { CallKind, PetState, Slot, Stage, Version, EvoRule } from './types';
import { getSpecies, getVersion } from './versions';

export const CALL_WINDOW = 15; // minutes before an unanswered call becomes a mistake
export const MAX_HEARTS = 4;

/** Deterministic PRNG (mulberry32) whose state lives in the slot so saves replay the same way. */
export function rand(slot: Slot): number {
  slot.seed = (slot.seed + 0x6d2b79f5) >>> 0;
  let t = slot.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

interface StageSpec { minutes: number; hungerEvery: number; happyEvery: number; poopEvery: number; sleep: [number, number]; baseWeight: number }
export function stageSpec(v: Version, stage: Stage): StageSpec {
  const day = 1440;
  switch (stage) {
    case 'egg': return { minutes: 5, hungerEvery: 9999, happyEvery: 9999, poopEvery: 9999, sleep: [0, 0], baseWeight: 1 };
    case 'baby': return { minutes: 60, hungerEvery: 20, happyEvery: 25, poopEvery: 90, sleep: [21, 7], baseWeight: 5 };
    case 'child': return { minutes: day, hungerEvery: 40, happyEvery: 50, poopEvery: 150, sleep: [22, 8], baseWeight: 10 };
    case 'teen': return { minutes: 2 * day, hungerEvery: 60, happyEvery: 70, poopEvery: 200, sleep: [22, 8], baseWeight: 20 };
    case 'adult': return { minutes: v.lifespanDays * day, hungerEvery: 75, happyEvery: 85, poopEvery: 240, sleep: [23, 8], baseWeight: 30 };
    default: return { minutes: Infinity, hungerEvery: 9999, happyEvery: 9999, poopEvery: 9999, sleep: [0, 0], baseWeight: 0 };
  }
}

export function newPet(v: Version, name: string): PetState {
  return {
    speciesId: v.first, name, stage: 'egg', ageMin: 0, stageMin: 0, hunger: 3, happy: 3, discipline: 0, weight: 1,
    care: 0, disc: 0, wins: 0, snacks: 0, sick: false, meds: 0, poops: 0, asleep: false, lightOn: true,
    call: null, cooldown: 0, hungerT: 0, happyT: 0, poopT: 0, zeroT: 0, sickT: 0, cause: '', lightMiss: false, evolvedFrom: [],
  };
}

export function newSlot(versionId: string, slotNo: number, name: string, now: number, seed = (now ^ 0x9e3779b9) >>> 0): Slot {
  const v = getVersion(versionId);
  const d = new Date(now);
  const pets = Array.from({ length: v.pets }, (_, i) => newPet(v, v.pets > 1 ? `${name}${i + 1}` : name));
  return {
    v: 1, versionId, slotNo, name, createdAt: now, lastTick: now, paused: false, fast: false, shell: v.shell,
    clock: d.getHours() * 60 + d.getMinutes(), seed, pets, active: 0, log: ['Egg laid. Keep it warm!'],
  };
}

export const hourOf = (clock: number): number => Math.floor(clock / 60) % 24;
export function inSleepWindow(hour: number, [from, to]: [number, number]): boolean {
  if (from === to) return false;
  return from > to ? hour >= from || hour < to : hour >= from && hour < to;
}

function logEvent(slot: Slot, msg: string): void {
  slot.log.push(msg);
  if (slot.log.length > 40) slot.log.splice(0, slot.log.length - 40);
}

export function matchesRule(rule: EvoRule, p: PetState, v: Version): boolean {
  const w = rule.when;
  const effDisc = Math.max(0, p.disc - Math.floor(p.discipline / 50));
  const effCare = p.weight >= 2 * stageSpec(v, p.stage).baseWeight ? p.care + 1 : p.care;
  return (w.careMax === undefined || effCare <= w.careMax) && (w.careMin === undefined || effCare >= w.careMin)
    && (w.discMax === undefined || effDisc <= w.discMax) && (w.discMin === undefined || effDisc >= w.discMin)
    && (w.winsMin === undefined || p.wins >= w.winsMin);
}
export function nextSpecies(v: Version, p: PetState): string | null {
  const rules = v.evo[p.speciesId];
  if (!rules) return null;
  return rules.find((r) => matchesRule(r, p, v))?.to ?? null;
}
const NEXT_STAGE: Record<Stage, Stage> = { egg: 'baby', baby: 'child', child: 'teen', teen: 'adult', adult: 'dead', dead: 'dead' };

function evolve(slot: Slot, p: PetState, v: Version, away: boolean = false): void {
  if (p.stage === 'egg') {
    p.stage = 'baby'; p.stageMin = 0; p.weight = stageSpec(v, 'baby').baseWeight;
    logEvent(slot, `${p.name} hatched!`); return;
  }
  if (p.stage === 'adult') { die(slot, p, 'old age'); return; }
  const to = nextSpecies(v, p);
  if (!to || away) return;
  p.evolvedFrom.push(p.speciesId);
  p.speciesId = to; p.stage = NEXT_STAGE[p.stage]; p.stageMin = 0;
  p.weight = Math.max(p.weight, stageSpec(v, p.stage).baseWeight);
  if (p.stage === 'child' || p.stage === 'adult') { p.care = 0; p.disc = 0; }
  logEvent(slot, `${p.name} evolved into ${getSpecies(v, to).name}!`);
}
function die(slot: Slot, p: PetState, cause: string): void {
  p.stage = 'dead'; p.cause = cause; p.call = null; p.asleep = false;
  logEvent(slot, `${p.name} passed away (${cause}).`);
}

const mistake = (p: PetState, kind: CallKind): void => { if (kind === 'discipline') p.disc++; else p.care++; };

function chooseCall(slot: Slot, p: PetState): CallKind | null {
  if (p.sick) return 'sick';
  if (p.asleep) return p.lightOn && !p.lightMiss ? 'sleep' : null;
  if (p.hunger === 0) return 'hunger';
  if (p.happy === 0) return 'happy';
  if (p.hunger > 0 && p.happy > 0 && rand(slot) < 0.004) return 'discipline';
  return null;
}
function callSatisfied(p: PetState, kind: CallKind): boolean {
  switch (kind) {
    case 'hunger': return p.hunger > 0;
    case 'happy': return p.happy > 0;
    case 'sick': return !p.sick;
    case 'sleep': return !p.lightOn || !p.asleep;
    default: return false;
  }
}

function stepPet(slot: Slot, p: PetState, v: Version, away?: boolean): void {
  if (p.stage === 'dead') return;
  p.stageMin++;
  if (p.stage === 'egg') { if (p.stageMin >= stageSpec(v, 'egg').minutes) evolve(slot, p, v, away); return; }
  p.ageMin++;
  const spec = stageSpec(v, p.stage);
  const wantSleep = inSleepWindow(hourOf(slot.clock), spec.sleep);
  if (wantSleep && !p.asleep) { p.asleep = true; p.lightMiss = false; if (p.call && p.call.kind !== 'sick') p.call = null; }
  if (!wantSleep && p.asleep) { p.asleep = false; p.lightOn = true; if (p.call?.kind === 'sleep') p.call = null; }

  if (!p.asleep) {
    if (++p.hungerT >= spec.hungerEvery) { p.hungerT = 0; p.hunger = Math.max(0, p.hunger - 1); }
    if (++p.happyT >= spec.happyEvery) { p.happyT = 0; p.happy = Math.max(0, p.happy - 1); }
    if (++p.poopT >= spec.poopEvery) { p.poopT = 0; p.poops = Math.min(4, p.poops + 1); }
    if (!away && !p.sick && rand(slot) < 0.0015 * p.poops + (p.snacks > 4 ? 0.003 : 0)) { p.sick = true; p.meds = 0; logEvent(slot, `${p.name} feels sick.`); }
  }
  p.zeroT = p.hunger === 0 && !p.asleep ? p.zeroT + 1 : 0;
  p.sickT = p.sick && !p.asleep ? p.sickT + 1 : (p.sick ? p.sickT : 0);

  if (p.call) {
    if (callSatisfied(p, p.call.kind)) p.call = null;
    else if (++p.call.since >= CALL_WINDOW) {
      if (p.call.kind !== 'sick' || !p.asleep) {
        if (!away) mistake(p, p.call.kind);
        if (p.call.kind === 'sleep') p.lightMiss = true;
        logEvent(slot, `${p.name} was ignored (${p.call.kind}).`);
      }
      p.cooldown = 30;
      p.call = null;
    }
  } else if (p.cooldown > 0) p.cooldown--;
  else {
    const k = chooseCall(slot, p);
    if (k) p.call = { kind: k, since: 0 };
  }

  if (!away) {
    if (p.sickT >= 360) die(slot, p, 'illness');
    else if (p.zeroT >= 720) die(slot, p, 'starvation');
  }
  if (p.stageMin >= spec.minutes) evolve(slot, p, v, away);
}

/** Advance the whole slot by whole game minutes. */
export function advance(slot: Slot, minutes: number, opts?: { away?: boolean }): void {
  const v = getVersion(slot.versionId);
  const away = opts?.away;
  for (let i = 0; i < minutes; i++) {
    slot.clock = (slot.clock + 1) % 1440;
    if (slot.clock === 0) for (const p of slot.pets) p.snacks = 0;
    for (const p of slot.pets) stepPet(slot, p, v, away);
  }
}

export interface SyncResult { advanced: number; capped: boolean; skipped: boolean }
/**
 * Bring a slot up to `now`. Real time maps to game minutes (x30 when `fast`). Elapsed time is capped per
 * version so the pet survives a long absence; when paused, time is simply not counted. For absences longer
 * than 15 minutes, pets are kept alive and healthy during the catch-up (away mode).
 */
export function syncSlot(slot: Slot, now: number): SyncResult {
  const v = getVersion(slot.versionId);
  if (slot.paused) { slot.lastTick = now; return { advanced: 0, capped: false, skipped: true }; }
  const speed = slot.fast ? 30 : 1;
  const elapsed = Math.max(0, now - slot.lastTick) / 60000 * speed;
  const whole = Math.floor(elapsed);
  if (whole <= 0) return { advanced: 0, capped: false, skipped: false };
  if (whole > v.capMinutes) { advance(slot, v.capMinutes, { away: whole > 15 }); slot.lastTick = now; return { advanced: v.capMinutes, capped: true, skipped: false }; }
  advance(slot, whole, { away: whole > 15 });
  slot.lastTick += (whole / speed) * 60000;
  return { advanced: whole, capped: false, skipped: false };
}

export type ActionResult = 'ok' | 'refused' | 'nothing';
export const activePet = (s: Slot): PetState => s.pets[s.active] ?? s.pets[0]!;
const alive = (p: PetState): boolean => p.stage !== 'dead' && p.stage !== 'egg';

export function feedMeal(p: PetState): ActionResult {
  if (!alive(p) || p.asleep || p.sick || p.hunger >= MAX_HEARTS) return 'refused';
  p.hunger++; p.weight++;
  if (p.call?.kind === 'hunger') p.call = null;
  return 'ok';
}
export function feedSnack(slot: Slot, p: PetState): ActionResult {
  if (!alive(p) || p.asleep || p.sick || p.happy >= MAX_HEARTS) return 'refused';
  p.happy++; p.weight += 2; p.snacks++;
  if (p.snacks % 3 === 0 && rand(slot) < 0.5) { p.sick = true; p.meds = 0; }
  if (p.call?.kind === 'happy') p.call = null;
  return 'ok';
}
export function toggleLight(p: PetState): ActionResult {
  if (!alive(p)) return 'nothing';
  p.lightOn = !p.lightOn;
  if (p.call?.kind === 'sleep' && !p.lightOn) p.call = null;
  return 'ok';
}
export function giveMedicine(p: PetState): ActionResult {
  if (!alive(p) || !p.sick) return 'refused';
  if (++p.meds >= 2) { p.sick = false; p.meds = 0; p.sickT = 0; if (p.call?.kind === 'sick') p.call = null; }
  return 'ok';
}
export function cleanUp(p: PetState): ActionResult {
  if (!alive(p) || p.poops === 0) return 'nothing';
  p.poops = 0; return 'ok';
}
export function scold(p: PetState): ActionResult {
  if (!alive(p) || p.asleep) return 'nothing';
  if (p.call?.kind === 'discipline') { p.discipline = Math.min(100, p.discipline + 25); p.call = null; return 'ok'; }
  p.happy = Math.max(0, p.happy - 1); return 'refused';
}
export function playResult(p: PetState, won: boolean): void {
  if (!alive(p)) return;
  if (won) { p.happy = Math.min(MAX_HEARTS, p.happy + 1); p.wins++; if (p.call?.kind === 'happy') p.call = null; }
  p.weight = Math.max(1, p.weight - 1);
}
export const canPlay = (p: PetState): boolean => alive(p) && !p.asleep && !p.sick;
