import { Device, type Btn } from './game/device';
import { Sound } from './game/sound';
import { advance, activePet, newSlot, syncSlot } from './logic/pet';
import { SLOTS_PER_VERSION, SaveStore } from './logic/save';
import type { Slot } from './logic/types';
import { SHELL_COLOURS, VERSIONS, getSpecies, getVersion } from './logic/versions';
import { Lcd } from './render/lcd';
import { Device3D } from './scene/device3d';
import { Shibuya } from './scene/shibuya';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const store = new SaveStore(localStorage);
const sound = new Sound();
const lcd = new Lcd();
const bg = new Shibuya($('bg') as HTMLCanvasElement);
let current: { slot: Slot; dev: Device } | null = null;
const dev3 = new Device3D($('fg') as HTMLCanvasElement, lcd.canvas, (b) => press(b));
dev3.load(`${import.meta.env.BASE_URL}models/handheld.glb`).then(() => { if (current) dev3.setShell(current.slot.shell); }).catch((e) => toast(`Model failed to load: ${e}`));

function toast(msg: string, ms = 4000): void { const t = $('toast'); t.textContent = msg; t.style.display = 'block'; setTimeout(() => (t.style.display = 'none'), ms); }
function press(b: Btn): void { if (!current) return; dev3.pressButton(b); current.dev.press(b); }
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ago = (ms: number): string => { const m = Math.floor(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 2880 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`; };

/**
 * Gamepad support (standard mapping): face buttons and D-pad -> pet A/B/C.
 * Edge-triggered: a press fires once, and holding the button does not repeat.
 *   Gamepad A (0) or D-pad left (14)  -> A (select)
 *   Gamepad X (2), D-pad up (12) or D-pad right (15) -> B (confirm)
 *   Gamepad B (1) or D-pad down (13) -> C (cancel)
 */
const PAD_MAP: Array<[number, Btn]> = [[0, 'A'], [14, 'A'], [2, 'B'], [12, 'B'], [15, 'B'], [1, 'C'], [13, 'C']];
const padPrev = new Map<number, boolean[]>();
function pollGamepads(): void {
  const pads = navigator.getGamepads?.() ?? [];
  const seen = new Set<number>();
  for (const pad of pads) {
    if (!pad) continue;
    seen.add(pad.index);
    const prev = padPrev.get(pad.index) ?? [];
    const now: boolean[] = [];
    const fired = new Set<Btn>();
    for (const [i, btn] of PAD_MAP) {
      const b = pad.buttons[i];
      const down = !!b && (b.pressed || b.value > 0.5);
      now[i] = down;
      if (down && !prev[i]) fired.add(btn);
    }
    padPrev.set(pad.index, now);
    for (const btn of ['A', 'B', 'C'] as Btn[]) if (fired.has(btn)) press(btn);
  }
  for (const idx of [...padPrev.keys()]) if (!seen.has(idx)) padPrev.delete(idx);
}
addEventListener('gamepaddisconnected', (e) => padPrev.delete(e.gamepad.index));

addEventListener('keydown', (e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; const k = e.key.toUpperCase(); if (k === 'A' || k === 'B' || k === 'C') { e.preventDefault(); press(k); } });

function showMenu(): void {
  saveNow(); current = null; $('hud').classList.remove('on'); $('panel').classList.remove('on'); $('hint').classList.remove('on');
  const ov = $('ov'); ov.classList.add('on');
  ov.innerHTML = `<h1>NIG-PET</h1><div class="sub">Pick a generation. Each has its own pets, evolutions and shell. Saves stay in this browser.</div><div class="cards">${VERSIONS.map((v) => `
    <div class="card" data-v="${v.id}"><div class="egg" style="background:${v.shell}"></div><h3>${esc(v.name)}</h3><p>${esc(v.tagline)}</p>
    <p><b>${v.species.length}</b> creatures · ${v.pets} pet${v.pets > 1 ? 's' : ''} · ${v.colour ? 'colour' : 'mono'} LCD</p></div>`).join('')}</div>
    <div style="margin-top:18px;display:flex;gap:10px"><button class="sec" id="exp">Export all saves</button><button class="sec" id="imp">Import saves</button><input type="file" id="file" accept="application/json" hidden></div>
    <div class="foot">Original virtual-pet toy: all pets, art and sounds are made for this game. Not affiliated with any toy maker. Mechanics are inspired by public community research on how virtual pets work.</div>`;
  ov.querySelectorAll<HTMLElement>('.card').forEach((c) => (c.onclick = () => showSlots(c.dataset.v!)));
  $('exp').onclick = exportSaves; const f = $('file') as HTMLInputElement; $('imp').onclick = () => f.click();
  f.onchange = async () => { const file = f.files?.[0]; if (!file) return; try { toast(`Imported ${store.importAll(await file.text())} save slot(s).`); } catch (e) { toast(`Import failed: ${(e as Error).message}`); } f.value = ''; };
}
function exportSaves(): void {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([store.exportAll()], { type: 'application/json' }));
  a.download = `nig-pet-saves-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function showSlots(vid: string): void {
  const v = getVersion(vid), ov = $('ov');
  const rows = store.list(vid).map((s, i) => {
    if (!s) return `<div class="row"><div class="i"><b>Slot ${i + 1}</b> · empty</div><input type="text" id="n${i}" maxlength="8" value="${v.pets > 1 ? 'Duo' : 'Egg'}"><button data-new="${i}">Hatch</button></div>`;
    const p = activePet(s), sp = getSpecies(v, p.speciesId);
    return `<div class="row"><div class="i"><b>Slot ${i + 1}</b> · ${esc(s.name)} — ${p.stage === 'dead' ? 'passed away' : `${esc(sp.name)} (${p.stage})`}${s.paused ? ' · paused' : ''}<br><small>played ${ago(Date.now() - s.lastTick)}</small></div><button data-go="${i}">Continue</button><button class="dng" data-del="${i}">Delete</button></div>`;
  }).join('');
  ov.innerHTML = `<h1>${esc(v.name)}</h1><div class="sub">${esc(v.tagline)}<br>${SLOTS_PER_VERSION} save slots</div>${rows}<button class="sec" id="back" style="margin-top:12px">← Back</button>`;
  ov.querySelectorAll<HTMLButtonElement>('[data-new]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.new); const name = ((document.getElementById(`n${i}`) as HTMLInputElement).value.trim() || 'Egg').slice(0, 8); const s = newSlot(vid, i, name, Date.now()); store.save(s); start(s, false); }));
  ov.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => (b.onclick = () => start(store.load(vid, Number(b.dataset.go))!, true)));
  ov.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) => (b.onclick = () => { if (confirm('Delete this save?')) { store.remove(vid, Number(b.dataset.del)); showSlots(vid); } }));
  $('back').onclick = showMenu;
}

function start(slot: Slot, resume: boolean): void {
  if (resume) {
    const hadPause = slot.paused, before = slot.lastTick, r = syncSlot(slot, Date.now());
    if (hadPause) toast('Time is paused for this save. Turn pause off in the side panel to let it run.');
    else if (r.advanced > 0) toast(`Welcome back! ${Math.floor(r.advanced / 60)}h ${r.advanced % 60}m passed (${ago(Date.now() - before)})${r.capped ? ' — capped, your pet survived the long trip' : ''}.`, 6000);
  }
  const dev = new Device(slot, sound, () => store.save(slot));
  current = { slot, dev }; dev3.setShell(slot.shell);
  $('ov').classList.remove('on'); $('hud').classList.add('on'); $('hint').classList.add('on'); buildPanel(); store.save(slot);
}

function buildPanel(): void {
  if (!current) return; const { slot } = current, v = getVersion(slot.versionId), p = $('panel');
  p.classList.add('on');
  p.innerHTML = `<b>${esc(v.name)}</b> · slot ${slot.slotNo + 1}<div id="st"></div>
  <label><input type="checkbox" id="pz" ${slot.paused ? 'checked' : ''}> Pause time (also while closed)</label>
  <label><input type="checkbox" id="fs" ${slot.fast ? 'checked' : ''}> Fast time ×30 (testing)</label>
  <label><input type="checkbox" id="mu" ${sound.muted ? 'checked' : ''}> Mute beeps</label>
  <div>${SHELL_COLOURS.map((c) => `<span class="sw" data-c="${c}" style="background:${c}"></span>`).join('')}</div>
  <div style="margin-top:6px;display:flex;gap:6px"><button class="sec" id="ex">Export</button><button class="sec" id="sv">Save</button></div><div id="log"></div>`;
  $<HTMLInputElement>('pz').onchange = (e) => { slot.paused = (e.target as HTMLInputElement).checked; slot.lastTick = Date.now(); store.save(slot); };
  $<HTMLInputElement>('fs').onchange = (e) => { syncSlot(slot, Date.now()); slot.fast = (e.target as HTMLInputElement).checked; slot.lastTick = Date.now(); store.save(slot); };
  $<HTMLInputElement>('mu').onchange = (e) => { sound.muted = (e.target as HTMLInputElement).checked; };
  p.querySelectorAll<HTMLElement>('.sw').forEach((s) => (s.onclick = () => { slot.shell = s.dataset.c!; dev3.setShell(slot.shell); store.save(slot); }));
  $('ex').onclick = exportSaves; $('sv').onclick = () => { store.save(slot); toast('Saved.', 1500); };
}
$('b-menu').onclick = showMenu;

function saveNow(): void { if (current) store.save(current.slot); }
addEventListener('beforeunload', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); else if (current) { const r = syncSlot(current.slot, Date.now()); if (r.advanced > 5) toast(`${r.advanced} minutes passed while the tab was hidden.`); } });

let lastSync = 0, lastSave = 0, lastPanel = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  pollGamepads();
  bg.tick(now);
  if (current) {
    if (now - lastSync > 1000) { lastSync = now; syncSlot(current.slot, Date.now()); }
    if (now - lastSave > 5000) { lastSave = now; store.save(current.slot); }
    current.dev.update(now); current.dev.render(lcd, now);
    if (now - lastPanel > 800) { lastPanel = now; const p = activePet(current.slot), v = getVersion(current.slot.versionId); const st = document.getElementById('st'); const lg = document.getElementById('log');
      if (st) st.innerHTML = `${esc(p.name)} · ${esc(getSpecies(v, p.speciesId).name)} (${p.stage})${p.call ? ` · <b>calling: ${p.call.kind}</b>` : ''}<br><small>care misses ${p.care} · discipline misses ${p.disc}</small>`;
      if (lg) lg.innerHTML = current.slot.log.slice(-6).reverse().map(esc).join('<br>'); }
  } else { lcd.clear(); lcd.palette = lcd.palette; lcd.text('NIG-PET', 6, 12); lcd.flush(); }
  dev3.tick(now);
}
addEventListener('resize', () => { bg.resize(); dev3.resize(); });
bg.resize(); showMenu(); requestAnimationFrame(frame);
(window as unknown as { __nigpet: unknown }).__nigpet = { advance, get current() { return current; } };
