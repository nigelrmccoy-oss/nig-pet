import { describe, expect, it } from 'vitest';
import { advance, cleanUp, feedMeal, feedSnack, giveMedicine, newSlot, nextSpecies, playResult, scold, syncSlot, activePet, inSleepWindow } from '../src/logic/pet';
import { SaveStore, memoryStore } from '../src/logic/save';
import { VERSIONS, getVersion } from '../src/logic/versions';

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);
const mk = (v = 'gen1') => { const s = newSlot(v, 0, 'Test', T0, 1234); s.clock = 9 * 60; return s; };
const hatch = (s: ReturnType<typeof mk>) => advance(s, 5);

describe('care logic', () => {
  it('hatches after 5 minutes', () => {
    const s = mk(); advance(s, 4); expect(activePet(s).stage).toBe('egg'); advance(s, 1); expect(activePet(s).stage).toBe('baby');
  });
  it('hunger hearts drop and an unanswered call becomes a care mistake', () => {
    const s = mk(); hatch(s); const p = activePet(s);
    advance(s, 20 * 3); expect(p.hunger).toBe(0); expect(p.call?.kind).toBe('hunger');
    advance(s, 16); expect(p.care).toBeGreaterThanOrEqual(1);
  });
  it('feeding clears the hunger call and meals add weight', () => {
    const s = mk(); hatch(s); const p = activePet(s); advance(s, 60); const w = p.weight;
    expect(feedMeal(p)).toBe('ok'); expect(p.weight).toBe(w + 1); expect(p.call).toBeNull();
    p.hunger = 4; expect(feedMeal(p)).toBe('refused');
  });
  it('snacks raise happiness and weight by two', () => {
    const s = mk(); hatch(s); const p = activePet(s); p.happy = 1; const w = p.weight;
    expect(feedSnack(s, p)).toBe('ok'); expect(p.happy).toBe(2); expect(p.weight).toBe(w + 2);
  });
  it('resets snacks at midnight but not before', () => {
    const s = mk(); hatch(s); const p = activePet(s); s.clock = 23 * 60 + 50;
    for (let i = 0; i < 6; i++) { p.happy = 0; p.sick = false; expect(feedSnack(s, p)).toBe('ok'); }
    expect(p.snacks).toBe(6);
    advance(s, 5); expect(s.clock).toBe(23 * 60 + 55); expect(p.snacks).toBe(6);
    advance(s, 10); expect(s.clock).toBe(5); expect(p.snacks).toBe(0);
  });
  it('discipline only counts when it was asked for', () => {
    const s = mk(); hatch(s); const p = activePet(s); p.happy = 3;
    expect(scold(p)).toBe('refused'); expect(p.happy).toBe(2);
    p.call = { kind: 'discipline', since: 0 }; expect(scold(p)).toBe('ok'); expect(p.discipline).toBe(25);
    p.call = { kind: 'discipline', since: 14 }; advance(s, 2); expect(p.disc).toBe(1);
  });
  it('medicine needs two doses; poop is cleaned', () => {
    const s = mk(); hatch(s); const p = activePet(s); p.sick = true; p.poops = 3;
    expect(giveMedicine(p)).toBe('ok'); expect(p.sick).toBe(true); giveMedicine(p); expect(p.sick).toBe(false);
    expect(cleanUp(p)).toBe('ok'); expect(p.poops).toBe(0); expect(cleanUp(p)).toBe('nothing');
  });
  it('sleeps at night and lights left on cost a care mistake', () => {
    const s = mk(); hatch(s); const p = activePet(s); s.clock = 21 * 60 + 30; p.hunger = 4; p.happy = 4;
    advance(s, 10); expect(p.asleep).toBe(true); expect(p.call?.kind).toBe('sleep');
    advance(s, 20); expect(p.care).toBe(1); advance(s, 20); expect(p.care).toBe(1); // still baby: only one mistake for the same night
    expect(inSleepWindow(23, [22, 8])).toBe(true); expect(inSleepWindow(12, [22, 8])).toBe(false);
  });
  it('sick pet can be treated while asleep and sickT does not advance during sleep', () => {
    const s = mk(); hatch(s); const p = activePet(s); s.clock = 21 * 60 + 50; p.sick = true; p.meds = 0;
    const sickTBefore = p.sickT; advance(s, 10); expect(p.asleep).toBe(true); expect(p.call?.kind).toBe('sick');
    expect(giveMedicine(p)).toBe('ok'); expect(p.meds).toBe(1); expect(p.sickT).toBe(sickTBefore);
    advance(s, 500); expect(p.stage).toBe('child'); expect(p.sickT).toBe(sickTBefore); // still asleep
    advance(s, 100); expect(p.sickT).toBeGreaterThan(sickTBefore); // awake now
  });
  it('neglect eventually kills the pet', () => {
    const s = mk(); hatch(s); advance(s, 3000); expect(activePet(s).stage).toBe('dead');
  });
  it('is deterministic for the same seed', () => {
    const a = mk(); const b = mk(); advance(a, 2000); advance(b, 2000); expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('evolution', () => {
  it('child splits on care mistakes and adults on discipline', () => {
    const s = mk(); const p = activePet(s);
    p.speciesId = 'bloop'; p.care = 1; expect(nextSpecies(getVersion('gen1'), p)).toBe('dotty'); p.care = 3; expect(nextSpecies(getVersion('gen1'), p)).toBe('smudge');
    p.speciesId = 'dotty'; p.care = 0; p.disc = 0; expect(nextSpecies(getVersion('gen1'), p)).toBe('gumdrop');
    p.disc = 3; expect(nextSpecies(getVersion('gen1'), p)).toBe('plumpkin'); p.care = 4; expect(nextSpecies(getVersion('gen1'), p)).toBe('scruff');
  });
  it('gen2 secret needs perfect care; gen3 secret needs wins', () => {
    const p2 = activePet(mk('gen2')); p2.speciesId = 'sprig'; expect(nextSpecies(getVersion('gen2'), p2)).toBe('sage');
    const s3 = mk('gen3'); const p3 = activePet(s3); p3.speciesId = 'glimmer'; expect(nextSpecies(getVersion('gen3'), p3)).toBe('prism');
    playResult(p3, true); p3.stage = 'teen'; p3.wins = 8; expect(nextSpecies(getVersion('gen3'), p3)).toBe('champ');
  });
  it('a well cared pet grows child to adult in the engine', () => {
    const s = mk(); const p = activePet(s); advance(s, 5);
    for (let m = 0; m < 6000 && p.stage !== 'adult'; m++) { if (m % 5 === 0) { p.hunger = 4; p.happy = 4; p.poops = 0; p.sick = false; p.call = null; if (p.asleep) p.lightOn = false; } advance(s, 1); }
    expect(p.stage).toBe('adult'); expect(p.evolvedFrom.length).toBe(3);
  });
  it('baby mistakes do not affect child -> teen branch', () => {
    const s = mk(); const p = activePet(s); p.stage = 'baby'; p.speciesId = 'pip'; p.care = 3; p.stageMin = 59;
    advance(s, 1); expect(p.stage).toBe('child'); expect(p.speciesId).toBe('bloop'); expect(p.care).toBe(0);
    p.care = 1; expect(nextSpecies(getVersion('gen1'), p)).toBe('dotty');
  });
  it('discipline bar cancels discipline mistakes', () => {
    const s = mk(); const p = activePet(s); p.stage = 'teen'; p.speciesId = 'dotty'; p.care = 0; p.disc = 3; p.weight = 20;
    expect(nextSpecies(getVersion('gen1'), p)).toBe('plumpkin');
    p.discipline = 100; expect(nextSpecies(getVersion('gen1'), p)).toBe('gumdrop');
  });
  it('overweight teen with low care mistakes takes care >= 3 branch', () => {
    const s = mk(); const p = activePet(s); p.stage = 'teen'; p.speciesId = 'dotty'; p.care = 2; p.disc = 0; p.weight = 20;
    expect(nextSpecies(getVersion('gen1'), p)).toBe('gumdrop');
    p.weight = 40; expect(nextSpecies(getVersion('gen1'), p)).toBe('grumble');
  });
  it('every version has data for all stages and valid rules', () => {
    for (const v of VERSIONS) {
      const ids = new Set(v.species.map((x) => x.id));
      for (const [from, rules] of Object.entries(v.evo)) { expect(ids.has(from)).toBe(true); rules.forEach((r) => expect(ids.has(r.to)).toBe(true)); }
      expect(v.species.filter((x) => x.stage === 'adult').length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('offline catch-up', () => {
  it('advances by whole elapsed minutes and keeps the remainder', () => {
    const s = mk(); const r = syncSlot(s, T0 + 7.5 * 60000);
    expect(r.advanced).toBe(7); expect(s.lastTick).toBe(T0 + 7 * 60000); expect(activePet(s).stage).toBe('baby');
  });
  it('caps a long absence', () => {
    const s = mk(); const cap = getVersion('gen1').capMinutes; const r = syncSlot(s, T0 + 5 * 86400000);
    expect(r.capped).toBe(true); expect(r.advanced).toBe(cap); expect(s.lastTick).toBe(T0 + 5 * 86400000);
  });
  it('does not advance while paused', () => {
    const s = mk(); s.paused = true; const r = syncSlot(s, T0 + 3 * 86400000);
    expect(r.skipped).toBe(true); expect(activePet(s).stage).toBe('egg'); expect(s.lastTick).toBe(T0 + 3 * 86400000);
  });
  it('fast mode runs 30x', () => {
    const s = mk(); s.fast = true; expect(syncSlot(s, T0 + 60000).advanced).toBe(30);
  });
});

describe('saves', () => {
  it('stores multiple slots per version and round-trips export/import', () => {
    const a = new SaveStore(memoryStore());
    a.save(newSlot('gen1', 0, 'A', T0)); a.save(newSlot('gen1', 2, 'B', T0)); a.save(newSlot('gen3', 1, 'C', T0));
    expect(a.list('gen1').map((s) => s?.name ?? null)).toEqual(['A', null, 'B']);
    const json = a.exportAll(); const b = new SaveStore(memoryStore());
    expect(b.importAll(json)).toBe(3); expect(b.load('gen3', 1)?.name).toBe('C');
    b.remove('gen1', 0); expect(b.load('gen1', 0)).toBeNull();
  });
  it('rejects bad files and skips corrupt slots', () => {
    const s = new SaveStore(memoryStore());
    expect(() => s.importAll('{"format":"nope"}')).toThrow();
    expect(s.importAll(JSON.stringify({ format: 'nig-pet-save', saves: [{ v: 1 }, 5] }))).toBe(0);
  });
});

describe('away mode', () => {
  it('away mode keeps pets alive and healthy during long absences', () => {
    for (const v of ['gen1', 'gen2', 'gen3']) {
      // Baby case
      const s = mk(v); hatch(s); const p = activePet(s);
      p.hunger = 4; p.happy = 4; p.poops = 0; p.sick = false;
      const care0 = p.care; const disc0 = p.disc;
      syncSlot(s, s.lastTick + 12 * 60 * 60000);
      expect(p.stage).not.toBe('dead'); expect(p.sick).toBe(false); expect(p.care).toBe(care0); expect(p.disc).toBe(disc0);

      // Child case
      p.stage = 'child'; p.stageMin = 0;
      p.hunger = 4; p.happy = 4; p.poops = 0; p.sick = false;
      const care1 = p.care; const disc1 = p.disc;
      syncSlot(s, s.lastTick + 12 * 60 * 60000);
      expect(p.stage).not.toBe('dead'); expect(p.sick).toBe(false); expect(p.care).toBe(care1); expect(p.disc).toBe(disc1);
    }
  });
});
