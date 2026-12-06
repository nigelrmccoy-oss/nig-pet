import type { Slot } from './types';
import { VERSIONS } from './versions';

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export const SLOTS_PER_VERSION = 3;
export const SAVE_FORMAT = 'nig-pet-save';
const key = (versionId: string, n: number): string => `nigpet:v1:${versionId}:${n}`;
const META = 'nigpet:v1:meta';

export function memoryStore(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

export function validSlot(x: unknown): x is Slot {
  const s = x as Slot;
  return !!s && typeof s === 'object' && s.v === 1 && typeof s.versionId === 'string' && VERSIONS.some((v) => v.id === s.versionId)
    && Number.isInteger(s.slotNo) && s.slotNo >= 0 && s.slotNo < SLOTS_PER_VERSION && typeof s.lastTick === 'number'
    && Array.isArray(s.pets) && s.pets.length > 0 && s.pets.every((p) => p && typeof p.speciesId === 'string' && typeof p.stage === 'string' && typeof p.hunger === 'number');
}

export class SaveStore {
  constructor(private kv: KV) {}
  load(versionId: string, n: number): Slot | null {
    const raw = this.kv.getItem(key(versionId, n));
    if (!raw) return null;
    try { const s = JSON.parse(raw) as unknown; return validSlot(s) ? s : null; } catch { return null; }
  }
  save(s: Slot): void { this.kv.setItem(key(s.versionId, s.slotNo), JSON.stringify(s)); this.kv.setItem(META, JSON.stringify({ versionId: s.versionId, slotNo: s.slotNo })); }
  remove(versionId: string, n: number): void { this.kv.removeItem(key(versionId, n)); }
  list(versionId: string): (Slot | null)[] { return Array.from({ length: SLOTS_PER_VERSION }, (_, i) => this.load(versionId, i)); }
  exportAll(now = Date.now()): string {
    const saves = VERSIONS.flatMap((v) => this.list(v.id).filter((s): s is Slot => s !== null));
    return JSON.stringify({ format: SAVE_FORMAT, version: 1, exportedAt: now, saves }, null, 2);
  }
  /** Returns how many slots were imported. Invalid entries are skipped; bad files throw. */
  importAll(json: string): number {
    const data = JSON.parse(json) as { format?: string; saves?: unknown[] };
    if (data.format !== SAVE_FORMAT || !Array.isArray(data.saves)) throw new Error('Not a Nig-Pet save file');
    let n = 0;
    for (const s of data.saves) if (validSlot(s)) { this.save(s); n++; }
    return n;
  }
}
