import {
  findObjectManagerEntry,
  getByPath,
  getChild,
  getNum,
  parseShelterObjects,
  reindexChildren,
  setBool,
  setText,
} from './saveHelpers';
import { EXP_LEVELS } from './codec';

export interface SpawnTemplate {
  name: string;
  objType: number;
  defaultLevel: number;
  defaultRow: number;
}

export const SPAWN_TEMPLATES: SpawnTemplate[] = [
  { name: 'Bunk Bed', objType: 1, defaultLevel: 3, defaultRow: 2 },
  { name: 'Solar Panel', objType: 52, defaultLevel: 3, defaultRow: 0 },
  { name: 'Large Pantry', objType: 14, defaultLevel: 3, defaultRow: 3 },
  { name: 'Large Water Butt', objType: 23, defaultLevel: 3, defaultRow: 4 },
  { name: 'Large Freezer', objType: 70, defaultLevel: 3, defaultRow: 1 },
  { name: 'Large Crate', objType: 19, defaultLevel: 3, defaultRow: 4 },
  { name: 'Efficient Shower', objType: 18, defaultLevel: 3, defaultRow: 2 },
  { name: 'Efficient Toilet', objType: 21, defaultLevel: 3, defaultRow: 2 },
  { name: 'Excellent Stove', objType: 20, defaultLevel: 3, defaultRow: 1 },
  { name: 'Laboratory', objType: 55, defaultLevel: 3, defaultRow: 3 },
  { name: 'Recycling Plant', objType: 68, defaultLevel: 3, defaultRow: 3 },
  { name: 'Fire Extinguisher', objType: 73, defaultLevel: 3, defaultRow: 1 },
  { name: 'Rifle Sentry Trap', objType: 78, defaultLevel: 3, defaultRow: 1 },
  { name: 'Punch Bag', objType: 30, defaultLevel: 3, defaultRow: 2 },
  { name: 'Bookshelf', objType: 2, defaultLevel: 2, defaultRow: 2 },
  { name: 'Planter', objType: 33, defaultLevel: 3, defaultRow: 3 },
];

export function nextFreeObjectId(root: Element): number {
  let maxId = 250;
  for (const tag of ['spawned_objects', 'initial_objects']) {
    const grp = getChild(root, tag);
    if (!grp) continue;
    for (let i = 0; i < grp.children.length; i++) {
      const n = grp.children[i].tagName;
      if (n.startsWith('object_')) {
        const num = Number(n.slice(7));
        if (Number.isFinite(num) && num < 900000 && num > maxId) maxId = num;
      }
    }
  }
  const om = getByPath(root, 'ObjectManager/spawned_objects');
  if (om) {
    for (let i = 0; i < om.children.length; i++) {
      const num = getNum(om.children[i], 'id', 0);
      if (num > maxId) maxId = num;
    }
  }
  return maxId + 1;
}

export function spawnShelterObject(
  doc: XMLDocument,
  root: Element,
  template: SpawnTemplate,
  x: number,
  y: number
): number {
  const id = nextFreeObjectId(root);
  let spGrp = getChild(root, 'spawned_objects');
  if (!spGrp) {
    spGrp = doc.createElement('spawned_objects');
    root.appendChild(spGrp);
  }
  const node = doc.createElement(`object_${id}`);
  const tr = doc.createElement('transform');
  const pos = doc.createElement('pos');
  pos.setAttribute('x', x.toFixed(4));
  pos.setAttribute('y', y.toFixed(4));
  pos.setAttribute('z', '0');
  const scale = doc.createElement('scale');
  scale.setAttribute('x', '1');
  scale.setAttribute('y', '1');
  scale.setAttribute('z', '1');
  const rot = doc.createElement('rot');
  rot.setAttribute('x', '0');
  rot.setAttribute('y', '0');
  rot.setAttribute('z', '0');
  tr.appendChild(pos);
  tr.appendChild(scale);
  tr.appendChild(rot);
  node.appendChild(tr);

  setBool(doc, node, 'isBeingUpgraded', false);
  setBool(doc, node, 'stopUpgrading', false);
  setText(doc, node, 'memberIDUpgrade', '-1');
  setText(doc, node, 'name', template.name);
  setBool(doc, node, 'enabled', true);
  setBool(doc, node, 'selectable', true);
  setBool(doc, node, 'disableable', false);
  setText(doc, node, 'objType', String(template.objType));

  const burn = doc.createElement('BurnableObject');
  setBool(doc, burn, 'burning', false);
  setText(doc, burn, 'percentage', '0');
  setText(doc, burn, 'cooldownTime', '0');
  setText(doc, burn, 'ghostId', '-1');
  node.appendChild(burn);

  setText(doc, node, 'integrity', '100');
  setBool(doc, node, 'autoDegrade', false);
  setText(doc, node, 'degradeInterval', '60');
  setBool(doc, node, 'beingFixed', false);
  setBool(doc, node, 'ductTaped', false);
  setText(doc, node, 'fireTime', '0');
  setText(doc, node, 'nextDegradeTime', '0');
  setText(doc, node, 'ductTapeRemovalTime', '0');
  setText(doc, node, 'brokenTime', '0');
  spGrp.appendChild(node);

  // Sync ObjectManager/spawned_objects entry
  let omGrp = getByPath(root, 'ObjectManager/spawned_objects');
  if (!omGrp) {
    let om = getChild(root, 'ObjectManager');
    if (!om) {
      om = doc.createElement('ObjectManager');
      root.appendChild(om);
    }
    omGrp = doc.createElement('spawned_objects');
    om.appendChild(omGrp);
  }
  const omEntry = doc.createElement(`i${omGrp.children.length}`);
  setText(doc, omEntry, 'id', String(id));
  setText(doc, omEntry, 'type', String(template.objType));
  setText(doc, omEntry, 'level', String(template.defaultLevel));
  const omPos = doc.createElement('position');
  omPos.setAttribute('x', x.toFixed(4));
  omPos.setAttribute('y', y.toFixed(4));
  omEntry.appendChild(omPos);
  omGrp.appendChild(omEntry);
  reindexChildren(omGrp, 'i');

  return id;
}

export function clearShelterLitter(doc: XMLDocument, root: Element): number {
  const lm = getChild(root, 'LitterManager');
  if (!lm) return 0;
  let cleared = 0;
  for (let i = 0; i < lm.children.length; i++) {
    const ch = lm.children[i];
    if (ch.hasAttribute('size')) {
      cleared += ch.children.length;
      while (ch.firstChild) ch.removeChild(ch.firstChild);
      ch.setAttribute('size', '0');
    }
  }
  return cleared;
}

export function applyPreset(doc: XMLDocument, preset: 'starter' | 'restore' | 'godmode'): string {
  const root = doc.documentElement;
  const familyEl = getChild(root, 'FamilyMembers');
  const objects = parseShelterObjects(root);

  if (preset === 'starter' || preset === 'restore' || preset === 'godmode') {
    setText(doc, root, 'WaterManager/storedWater', String(Math.max(getNum(root, 'WaterManager/maxStoredWater', 300), 300)));
    setText(doc, root, 'WaterManager/contamination', '0');
    setText(doc, root, 'FoodManager/rations', String(Math.max(getNum(root, 'FoodManager/maxRations', 120), 120)));
    setText(doc, root, 'FoodManager/meat', String(Math.max(getNum(root, 'FoodManager/maxMeat', 40), 40)));
    setText(doc, root, 'EnvironmentManager/oxygenLevel', '100');
    setBool(doc, root, 'EnvironmentManager/doorsBroken', false);
  }

  if (preset === 'restore' || preset === 'godmode') {
    if (familyEl) {
      for (let i = 0; i < familyEl.children.length; i++) {
        const m = familyEl.children[i];
        setText(doc, m, 'health', String(getNum(m, 'maxHealth', 100)));
        setBool(doc, m, 'pendingDeath', false);
        setBool(doc, m, 'catatonic', false);
        setBool(doc, m, 'unconscious', false);
        setBool(doc, m, 'isUncontrollable', false);
        for (const need of ['hunger', 'thirst', 'fatigue', 'dirtiness', 'toilet', 'stress', 'trauma']) {
          if (getByPath(m, `BehaviourStats/${need}/value`)) {
            setText(doc, m, `BehaviourStats/${need}/value`, '0');
          }
        }
        if (getByPath(m, 'BehaviourStats/loyalty/value')) {
          setText(doc, m, 'BehaviourStats/loyalty/value', '100');
        }
        for (const ill of ['RadiationPoisoning', 'Malnourishment', 'Infection', 'FoodPoisoning', 'Bleeding', 'Suffocating', 'WeakHeart']) {
          if (getByPath(m, `Illnesses/${ill}/active`)) {
            setBool(doc, m, `Illnesses/${ill}/active`, false);
          }
        }
      }
    }
    for (const obj of objects) {
      const grp = getChild(root, obj.isInitial ? 'initial_objects' : 'spawned_objects');
      const node = getChild(grp, obj.nodeTag);
      if (node) {
        setText(doc, node, 'integrity', '100');
        setBool(doc, node, 'enabled', true);
        if (getByPath(node, 'BurnableObject/burning')) setBool(doc, node, 'BurnableObject/burning', false);
      }
    }
    clearShelterLitter(doc, root);
  }

  if (preset === 'godmode') {
    if (familyEl) {
      for (let i = 0; i < familyEl.children.length; i++) {
        const m = familyEl.children[i];
        setText(doc, m, 'maxHealth', '200');
        setText(doc, m, 'health', '200');
        for (const st of ['Strength', 'Dexterity', 'Intelligence', 'Charisma', 'Perception']) {
          setText(doc, m, `BaseStats/${st}/level`, '20');
          setText(doc, m, `BaseStats/${st}/experience`, String(EXP_LEVELS[20]));
          setText(doc, m, `BaseStats/${st}/cap`, '20');
        }
      }
    }
    for (const obj of objects) {
      const om = findObjectManagerEntry(root, obj.id, obj.isInitial);
      if (om) setText(doc, om, 'level', '3');
    }
    const mp = getChild(root, 'Map');
    if (mp) {
      for (let i = 0; i < mp.children.length; i++) {
        const el = mp.children[i];
        if (el.tagName.startsWith('region_')) {
          setBool(doc, el, 'visible', true);
          setBool(doc, el, 'discovered', true);
          setBool(doc, el, 'hiddenItemsUnlocked', true);
        }
      }
    }
    return 'Applied God Mode preset (Max HP/Skills, Devices L3, Map Revealed, Resources Full).';
  }

  if (preset === 'starter') {
    const inv = getByPath(root, 'InventoryManager/inventory');
    if (inv) {
      for (let i = 0; i < inv.children.length; i++) {
        const cur = getNum(inv.children[i], 'count', 0);
        if (cur > 0 && cur < 50) {
          setText(doc, inv.children[i], 'count', '50');
        }
      }
    }
    return 'Applied Starter Boost preset (Full resources + existing items topped up to at least 50).';
  }

  return 'Applied Full Restore preset (Everyone healed, cured, devices repaired, litter cleared).';
}
