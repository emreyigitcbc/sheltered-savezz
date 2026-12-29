import type {
  MapRegionEntry,
  ShelterCell,
  ShelterLadder,
  ShelterObject,
} from '../types/game';
import { SHELTER_COLS } from './sprites';

export function getChild(parent: Element | null | undefined, tag: string): Element | null {
  if (!parent) return null;
  for (let i = 0; i < parent.children.length; i++) {
    if (parent.children[i].tagName === tag) return parent.children[i];
  }
  return null;
}

export function getByPath(root: Element | null | undefined, path: string): Element | null {
  if (!root || !path) return null;
  let cur: Element | null = root;
  for (const part of path.split('/')) {
    cur = getChild(cur, part);
    if (!cur) return null;
  }
  return cur;
}

export function getText(root: Element | null | undefined, path: string, fallback = ''): string {
  const el = getByPath(root, path);
  return el?.textContent?.trim() ?? fallback;
}

export function getNum(root: Element | null | undefined, path: string, fallback = 0): number {
  const t = getText(root, path, '');
  if (t === '') return fallback;
  const n = Number(t);
  return Number.isFinite(n) ? n : fallback;
}

export function getBool(root: Element | null | undefined, path: string, fallback = false): boolean {
  const t = getText(root, path, '').toLowerCase();
  if (t === 'true') return true;
  if (t === 'false') return false;
  return fallback;
}

export function setText(doc: XMLDocument, root: Element, path: string, value: string): Element {
  const parts = path.split('/');
  let cur: Element = root;
  for (const part of parts) {
    let next = getChild(cur, part);
    if (!next) {
      next = doc.createElement(part);
      cur.appendChild(next);
    }
    cur = next;
  }
  cur.textContent = value;
  return cur;
}

export function setBool(doc: XMLDocument, root: Element, path: string, value: boolean): Element {
  return setText(doc, root, path, value ? 'True' : 'False');
}

export function rgb01ToHex(el: Element | null): string {
  if (!el) return '#888888';
  const r = Math.round(Math.max(0, Math.min(1, Number(el.getAttribute('r') ?? 0.5))) * 255);
  const g = Math.round(Math.max(0, Math.min(1, Number(el.getAttribute('g') ?? 0.5))) * 255);
  const b = Math.round(Math.max(0, Math.min(1, Number(el.getAttribute('b') ?? 0.5))) * 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function hexToRgb01(hex: string): { r: string; g: string; b: string } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return {
    r: r.toFixed(6),
    g: g.toFixed(6),
    b: b.toFixed(6),
  };
}

export function parseShelterCells(root: Element): { cells: ShelterCell[]; rows: number; cols: number } {
  const ci = getByPath(root, 'ShelterRoomGrid/cell_info');
  if (!ci) return { cells: [], rows: 0, cols: SHELTER_COLS };
  const cells: ShelterCell[] = [];
  for (let i = 0; i < ci.children.length; i++) {
    const el = ci.children[i];
    const pc = getChild(el, 'paint_color');
    cells.push({
      index: i,
      col: i % SHELTER_COLS,
      row: Math.floor(i / SHELTER_COLS),
      type: getNum(el, 'type', 0),
      light: getBool(el, 'light', false),
      lightEnabled: getBool(el, 'lightEnabled', false),
      occupiedByunc: getBool(el, 'occupiedByunc', false),
      wall: getNum(el, 'wall', 0),
      isPainted: getBool(el, 'is_painted', false),
      paintColor: pc
        ? {
            r: Number(pc.getAttribute('r') ?? 0),
            g: Number(pc.getAttribute('g') ?? 0),
            b: Number(pc.getAttribute('b') ?? 0),
            a: Number(pc.getAttribute('a') ?? 1),
          }
        : null,
      graffitiCount: getNum(el, 'graffitiCount', 0),
      wires: getNum(el, 'wires', 0),
    });
  }
  const rows = Math.ceil(cells.length / SHELTER_COLS);
  return { cells, rows, cols: SHELTER_COLS };
}

export function parseShelterLadders(root: Element): ShelterLadder[] {
  const container = getByPath(root, 'ShelterRoomGrid/spawnedLadders');
  if (!container) return [];
  const out: ShelterLadder[] = [];
  for (let i = 0; i < container.children.length; i++) {
    const el = container.children[i];
    out.push({
      index: i,
      id: getNum(el, 'id', i + 1),
      cellx: getNum(el, 'cellx', 0),
      celly: getNum(el, 'celly', 1),
      hpos: getNum(el, 'hpos', 0.5),
    });
  }
  return out;
}

export function parseShelterObjects(root: Element): ShelterObject[] {
  const omMap = new Map<string, { level: number; el: Element }>();
  const omSpawned = getByPath(root, 'ObjectManager/spawned_objects');
  if (omSpawned) {
    for (let i = 0; i < omSpawned.children.length; i++) {
      const e = omSpawned.children[i];
      const id = getText(e, 'id');
      if (id) omMap.set(id, { level: getNum(e, 'level', 0), el: e });
    }
  }
  const omInit = new Map<string, { level: number; el: Element }>();
  const omInitial = getByPath(root, 'ObjectManager/initial_objects');
  if (omInitial) {
    for (let i = 0; i < omInitial.children.length; i++) {
      const e = omInitial.children[i];
      const id = getText(e, 'id');
      if (id) omInit.set(id, { level: getNum(e, 'level', 0), el: e });
    }
  }

  const out: ShelterObject[] = [];
  const readGroup = (groupTag: string, isInitial: boolean) => {
    const grp = getChild(root, groupTag);
    if (!grp) return;
    for (let i = 0; i < grp.children.length; i++) {
      const el = grp.children[i];
      const tag = el.tagName;
      const id = tag.startsWith('object_') ? tag.slice(7) : tag;
      const pos = getByPath(el, 'transform/pos');
      const mapRef = isInitial ? omInit.get(id) : omMap.get(id);
      out.push({
        nodeTag: tag,
        id,
        name: getText(el, 'name', `Object ${id}`),
        objType: getNum(el, 'objType', -1),
        x: Number(pos?.getAttribute('x') ?? 0),
        y: Number(pos?.getAttribute('y') ?? 0),
        level: mapRef?.level ?? 0,
        integrity: getNum(el, 'integrity', 100),
        enabled: getBool(el, 'enabled', true),
        burning: getBool(el, 'BurnableObject/burning', false),
        ductTaped: getBool(el, 'ductTaped', false),
        isInitial,
        hasObjectManagerEntry: Boolean(mapRef),
      });
    }
  };

  readGroup('spawned_objects', false);
  readGroup('initial_objects', true);
  return out;
}

export function findObjectManagerEntry(root: Element, id: string, isInitial: boolean): Element | null {
  const container = getByPath(root, isInitial ? 'ObjectManager/initial_objects' : 'ObjectManager/spawned_objects');
  if (!container) return null;
  for (let i = 0; i < container.children.length; i++) {
    if (getText(container.children[i], 'id') === id) return container.children[i];
  }
  return null;
}

export function parseMapRegions(root: Element): MapRegionEntry[] {
  const mp = getChild(root, 'Map');
  if (!mp) return [];
  const out: MapRegionEntry[] = [];
  for (let i = 0; i < mp.children.length; i++) {
    const el = mp.children[i];
    if (!el.tagName.startsWith('region_')) continue;
    const parts = el.tagName.split('_');
    const x = Number(parts[1] ?? 0);
    const y = Number(parts[2] ?? 0);
    out.push({
      tag: el.tagName,
      x,
      y,
      type: getNum(el, 'type', 0),
      visible: getBool(el, 'visible', false),
      discovered: getBool(el, 'discovered', false),
      locItemCount: getNum(el, 'locItemCount', 0),
      comItemCount: getNum(el, 'comItemCount', 0),
      restockDays: getNum(el, 'restockDays', 0),
      dateVisited: getNum(el, 'dateVisited', 0),
      timesRestocked: getNum(el, 'timesRestocked', 0),
      questInstanceId: getNum(el, 'questInstanceId', -1),
      isSearchable: getBool(el, 'isSearchable', false),
      hiddenItemsUnlocked: getBool(el, 'hiddenItemsUnlocked', false),
    });
  }
  return out;
}

export function getHatchPassword(root: Element): { active: boolean; code: string } {
  const active = getBool(root, 'FamilyManager/particleTintActive', false);
  const el = getByPath(root, 'FamilyManager/particleTint');
  if (!el) return { active, code: '' };
  let code = '';
  for (let i = 0; i < el.attributes.length; i++) {
    code += el.attributes[i].value;
  }
  return { active, code };
}

export function setHatchPassword(doc: XMLDocument, root: Element, active: boolean, code: string) {
  setBool(doc, root, 'FamilyManager/particleTintActive', active);
  let el = getByPath(root, 'FamilyManager/particleTint');
  if (!el) {
    el = setText(doc, root, 'FamilyManager/particleTint', '');
  }
  const clean = code.slice(0, 4).padEnd(4, '0');
  const attrs = ['r', 'g', 'b', 'a'];
  for (let i = 0; i < 4; i++) {
    const attrName = el.attributes[i]?.name ?? attrs[i];
    el.setAttribute(attrName, clean[i]);
  }
}

export function reindexChildren(container: Element, prefix = 'i') {
  for (let i = 0; i < container.children.length; i++) {
    const oldEl = container.children[i];
    const desired = `${prefix}${i}`;
    if (oldEl.tagName !== desired) {
      const neu = oldEl.ownerDocument.createElement(desired);
      while (oldEl.firstChild) neu.appendChild(oldEl.firstChild);
      for (let a = 0; a < oldEl.attributes.length; a++) {
        const at = oldEl.attributes[a];
        neu.setAttribute(at.name, at.value);
      }
      container.replaceChild(neu, oldEl);
    }
  }
  container.setAttribute('size', String(container.children.length));
}
