export interface ItemDef {
  id: number;
  key: string;
  name: string;
  desc: string;
}

export interface ObjectDef {
  id: number;
  key: string;
  name: string;
}

export interface TopographyDef {
  id: number;
  key: string;
  name: string;
}

export interface GameDB {
  expLevels: number[];
  levelToModifier: Record<string, number>;
  xorKeys: number[];
  xorOrder: number[];
  cellTypes: Record<string, string>;
  strengths: Record<string, string>;
  weaknesses: Record<string, string>;
  statTypes: Record<string, string>;
  items: Record<string, ItemDef>;
  objects: Record<string, ObjectDef>;
  topography: Record<string, TopographyDef>;
}

export type TabId =
  | 'overview'
  | 'shelter'
  | 'family'
  | 'inventory'
  | 'map'
  | 'events'
  | 'world'
  | 'raw';

export interface ShelterCell {
  index: number;
  col: number;
  row: number;
  type: number;
  light: boolean;
  lightEnabled: boolean;
  occupiedByunc: boolean;
  wall: number;
  isPainted: boolean;
  paintColor: { r: number; g: number; b: number; a: number } | null;
  graffitiCount: number;
  wires: number;
}

export interface ShelterLadder {
  index: number;
  id: number;
  cellx: number;
  celly: number;
  hpos: number;
}

export interface ShelterObject {
  nodeTag: string;
  id: string;
  name: string;
  objType: number;
  x: number;
  y: number;
  level: number;
  integrity: number;
  enabled: boolean;
  burning: boolean;
  ductTaped: boolean;
  isInitial: boolean;
  hasObjectManagerEntry: boolean;
}

export interface BaseStatEntry {
  key: string;
  experience: number;
  level: number;
  cap: number;
}

export interface TraitSlot {
  index: number;
  active: boolean;
  isStrength: boolean;
  visible: boolean;
  strength: number;
  weakness: number;
}

export interface MapRegionEntry {
  tag: string;
  x: number;
  y: number;
  type: number;
  visible: boolean;
  discovered: boolean;
  locItemCount: number;
  comItemCount: number;
  restockDays: number;
  dateVisited: number;
  timesRestocked: number;
  questInstanceId: number;
  isSearchable: boolean;
  hiddenItemsUnlocked: boolean;
}
