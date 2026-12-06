export type Stage = 'egg' | 'baby' | 'child' | 'teen' | 'adult' | 'dead';
export type CallKind = 'hunger' | 'happy' | 'discipline' | 'sick' | 'sleep';

export interface Look {
  shape: 'blob' | 'tall' | 'wide' | 'ghost' | 'spiky' | 'egg' | 'tadpole';
  ears: 'none' | 'round' | 'point' | 'antenna';
  eyes: 'dots' | 'big' | 'sleepy' | 'angry' | 'happy';
  extra: 'none' | 'blush' | 'tuft' | 'tail' | 'bow';
  hue: string;
}
export interface Species { id: string; name: string; stage: Stage; look: Look; note: string }
export interface EvoWhen { careMax?: number; careMin?: number; discMax?: number; discMin?: number; winsMin?: number }
export interface EvoRule { to: string; when: EvoWhen }
export interface Version {
  id: string; name: string; tagline: string; shell: string; colour: boolean; pets: number;
  miniGame: 'guess' | 'timing'; capMinutes: number; lifespanDays: number;
  first: string; species: Species[]; evo: Record<string, EvoRule[]>;
}
export interface Call { kind: CallKind; since: number }
export interface PetState {
  speciesId: string; name: string; stage: Stage; ageMin: number; stageMin: number;
  hunger: number; happy: number; discipline: number; weight: number;
  care: number; disc: number; wins: number; snacks: number;
  sick: boolean; meds: number; poops: number; asleep: boolean; lightOn: boolean;
  call: Call | null; cooldown: number; hungerT: number; happyT: number; poopT: number;
  zeroT: number; sickT: number; cause: string; lightMiss: boolean; evolvedFrom: string[];
}
export interface Slot {
  v: 1; versionId: string; slotNo: number; name: string; createdAt: number; lastTick: number;
  paused: boolean; fast: boolean; shell: string; clock: number; seed: number;
  pets: PetState[]; active: number; log: string[];
}
