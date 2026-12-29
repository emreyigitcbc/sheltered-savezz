/**
 * Maps Sheltered ObjectType IDs and names to extracted sprite PNGs in public/sprites/.
 */
export function getObjectSprite(objType: number, name: string, level: number): string | null {
  const n = (name || '').toLowerCase();
  if (n.includes('bunk bed')) return './sprites/bed_bunk.png';
  if (objType === 1 || n.includes('bed')) return level >= 2 ? './sprites/bed_1.png' : './sprites/bed_0.png';
  if (objType === 2 || n.includes('bookshelf')) return './sprites/bookshelf.png';
  if (objType === 14 || n.includes('pantry')) return level >= 2 ? './sprites/pantry_2.png' : './sprites/pantry_0.png';
  if (objType === 18 || n.includes('shower')) return level >= 2 ? './sprites/shower_2.png' : './sprites/shower_0.png';
  if (objType === 19 || n.includes('crate')) return n.includes('small') ? './sprites/crate_small.png' : './sprites/crate_large.png';
  if (objType === 20 || n.includes('stove')) return level >= 2 ? './sprites/stove_2.png' : './sprites/stove_0.png';
  if (objType === 21 || n.includes('toilet')) return level >= 2 ? './sprites/toilet_2.png' : './sprites/toilet_0.png';
  if (objType === 23 || n.includes('water butt')) return level >= 3 ? './sprites/water_auto.png' : './sprites/water_butt.png';
  if (objType === 27 || n.includes('toy box')) return './sprites/toybox.png';
  if (objType === 30 || n.includes('punch bag')) return './sprites/punchbag.png';
  if (objType === 34 || n.includes('snare')) return n.includes('advanced') ? './sprites/snare_adv.png' : './sprites/trap_snare.png';
  if (objType === 49 || n.includes('mop')) return './sprites/mop.png';
  if (objType === 52 || n.includes('solar')) return './sprites/solar.png';
  if (objType === 55 || n.includes('laboratory') || n.includes('lab')) return './sprites/lab.png';
  if (objType === 57 || n.includes('painting')) return './sprites/painting.png';
  if (objType === 68 || n.includes('recycling')) return './sprites/recycling.png';
  if (objType === 70 || n.includes('freezer')) return './sprites/freezer.png';
  if (objType === 72 || n.includes('hiding spot')) return './sprites/hiding.png';
  if (objType === 73 || n.includes('fire extinguisher')) return './sprites/fire_ext.png';
  if (objType === 78 || n.includes('sentry') || n.includes('rifle')) return './sprites/sentry.png';
  if (n.includes('shotgun')) return './sprites/trap_shotgun.png';
  if (n.includes('paint can trap')) return './sprites/trap_paint.png';
  if (objType === 5 || n.includes('door')) return './sprites/door.png';
  if (n.includes('work bench') || n.includes('workbench')) return './sprites/workbench.png';
  if (n.includes('airlock') || n.includes('decontamination')) return './sprites/airlock.png';
  if (n.includes('cctv')) return './sprites/cctv.png';
  if (n.includes('stable')) return './sprites/stable.png';
  if (n.includes('car') || n.includes('camper')) return './sprites/car.png';
  if (objType === 6 || n.includes('generator')) return './sprites/generator.png';
  if (n.includes('filter')) return './sprites/filter.png';
  if (n.includes('journal')) return './sprites/journal.png';
  if (n.includes('ammo press')) return './sprites/ammo_press.png';
  return null;
}

export const CELL_TYPE_META: Record<number, { label: string; color: string; sprite?: string }> = {
  0: { label: 'Empty', color: '#1b2421' },
  1: { label: 'Dirt', color: '#3b2e22', sprite: './sprites/dirt.png' },
  2: { label: 'Room', color: '#2b3330', sprite: './sprites/room_bg.png' },
  3: { label: 'Room Top', color: '#34403a', sprite: './sprites/room_top.png' },
  4: { label: 'Surface', color: '#3e4234' },
  5: { label: 'In Progress', color: '#4d4126', sprite: './sprites/dirt.png' },
  6: { label: 'Bedrock', color: '#191b1a', sprite: './sprites/bedrock.png' },
  7: { label: 'Bedrock Top', color: '#222624', sprite: './sprites/bedrock_top.png' },
};

export const SHELTER_COLS = 7;
export const CELL_WORLD_SIZE = 4.0;
export const SURFACE_FLOOR_Y = -3.63;

export function rowToFloorY(row: number): number {
  return Number((SURFACE_FLOOR_Y - row * CELL_WORLD_SIZE).toFixed(2));
}

export function worldYToRow(y: number): number {
  return Math.round((-y + SURFACE_FLOOR_Y) / CELL_WORLD_SIZE);
}

export function worldXToCol(x: number): number {
  return Math.max(0, Math.min(SHELTER_COLS - 1, Math.floor(x / CELL_WORLD_SIZE)));
}
