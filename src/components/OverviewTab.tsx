import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Compass,
  Droplets,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Sparkles,
  Utensils,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  getBool,
  getByPath,
  getChild,
  getHatchPassword,
  getNum,
  getText,
  parseMapRegions,
  parseShelterObjects,
  setBool,
  setText,
  findObjectManagerEntry,
} from '../lib/saveHelpers';
import { EXP_LEVELS, formatSaveCheck } from '../lib/codec';
import { applyPreset } from '../lib/presets';
import type { TabId } from '../types/game';

interface Props {
  doc: XMLDocument;
  fileName: string;
  onMutate: (message?: string) => void;
  onNavigate: (tab: TabId) => void;
}

const MAP_SIZE_LABELS = ['Small (0)', 'Medium (1)', 'Large (2)', 'Very Large (3)'];
const DIFFICULTY_LABELS = ['Easy (0)', 'Normal (1)', 'Hard (2)', 'Custom / Hardcore (3)'];

export const OverviewTab: React.FC<Props> = ({ doc, fileName, onMutate, onNavigate }) => {
  const root = doc.documentElement;
  const isGlobal = Boolean(getChild(root, 'Global')) && !getChild(root, 'FamilyMembers');

  const familyName = getText(root, 'SaveInfo/familyName', 'Unknown');
  const days = getNum(root, 'GameTime/current_day', getNum(root, 'SaveInfo/daysSurvived', 0));
  const hour = getNum(root, 'GameTime/current_hour', 0);
  const minute = getNum(root, 'GameTime/current_min', 0);
  const water = getNum(root, 'WaterManager/storedWater', 0);
  const maxWater = getNum(root, 'WaterManager/maxStoredWater', 0);
  const rations = getNum(root, 'FoodManager/rations', 0);
  const maxRations = getNum(root, 'FoodManager/maxRations', 0);
  const meat = getNum(root, 'FoodManager/meat', 0);
  const oxygen = getNum(root, 'EnvironmentManager/oxygenLevel', 0);
  const mapSize = getNum(root, 'DifficultyManager/mapSize', getNum(root, 'SaveInfo/mapSize', 0));
  const difficulty = getNum(root, 'SaveInfo/difficultySetting', 0);
  const spawnMystery = getBool(root, 'Map/spawnMysteryHatch', false);
  const hatch = getHatchPassword(root);
  const regions = parseMapRegions(root);
  const mysteryRegion = regions.find((r) => r.type === 42);
  const shelterRegion = regions.find((r) => r.type === 43);
  const objects = parseShelterObjects(root);
  const familyEl = getChild(root, 'FamilyMembers');
  const familyCount = familyEl ? familyEl.children.length : 0;
  const warnings = formatSaveCheck(doc);

  const healAndFeedAll = () => {
    if (!familyEl) return;
    for (let i = 0; i < familyEl.children.length; i++) {
      const m = familyEl.children[i];
      const maxHp = getNum(m, 'maxHealth', 100);
      setText(doc, m, 'health', String(maxHp));
      setBool(doc, m, 'pendingDeath', false);
      setBool(doc, m, 'catatonic', false);
      setBool(doc, m, 'unconscious', false);
      for (const need of ['hunger', 'thirst', 'fatigue', 'dirtiness', 'toilet', 'stress', 'trauma']) {
        if (getByPath(m, `BehaviourStats/${need}/value`)) {
          setText(doc, m, `BehaviourStats/${need}/value`, '0');
        }
      }
      if (getByPath(m, 'BehaviourStats/loyalty/value')) {
        setText(doc, m, 'BehaviourStats/loyalty/value', '100');
      }
    }
    const pet = getChild(root, 'Pet');
    if (pet) {
      setBool(doc, pet, 'dead', false);
      setText(doc, pet, 'health', '100');
      setText(doc, pet, 'hunger', '0');
    }
    onMutate('Healed and restored needs for all family members & pet.');
  };

  const cureAllIllnesses = () => {
    if (!familyEl) return;
    const illnesses = [
      'RadiationPoisoning',
      'Malnourishment',
      'Infection',
      'FoodPoisoning',
      'Bleeding',
      'Suffocating',
      'WeakHeart',
    ];
    for (let i = 0; i < familyEl.children.length; i++) {
      const m = familyEl.children[i];
      for (const ill of illnesses) {
        if (getByPath(m, `Illnesses/${ill}/active`)) {
          setBool(doc, m, `Illnesses/${ill}/active`, false);
        }
      }
    }
    onMutate('Cured all illnesses across the family.');
  };

  const maxAllSkills = () => {
    if (!familyEl) return;
    const stats = ['Strength', 'Dexterity', 'Intelligence', 'Charisma', 'Perception'];
    for (let i = 0; i < familyEl.children.length; i++) {
      const m = familyEl.children[i];
      for (const st of stats) {
        setText(doc, m, `BaseStats/${st}/level`, '20');
        setText(doc, m, `BaseStats/${st}/experience`, String(EXP_LEVELS[20]));
        setText(doc, m, `BaseStats/${st}/cap`, '20');
      }
    }
    onMutate('Set all family member skills to level 20 (XP 11,000).');
  };

  const fillResources = () => {
    setText(doc, root, 'WaterManager/storedWater', String(Math.max(maxWater, 300)));
    setText(doc, root, 'WaterManager/contamination', '0');
    setText(doc, root, 'FoodManager/rations', String(Math.max(maxRations, 120)));
    setText(doc, root, 'FoodManager/meat', String(Math.max(getNum(root, 'FoodManager/maxMeat', 40), 40)));
    setText(doc, root, 'EnvironmentManager/oxygenLevel', '100');
    setBool(doc, root, 'EnvironmentManager/doorsBroken', false);
    onMutate('Filled water, rations, meat, and oxygen to full capacity.');
  };

  const repairAndUpgradeDevices = (upgradeToMax: boolean) => {
    for (const obj of objects) {
      const grp = getChild(root, obj.isInitial ? 'initial_objects' : 'spawned_objects');
      const node = getChild(grp, obj.nodeTag);
      if (node) {
        setText(doc, node, 'integrity', '100');
        setBool(doc, node, 'enabled', true);
        if (getByPath(node, 'BurnableObject/burning')) {
          setBool(doc, node, 'BurnableObject/burning', false);
        }
        if (getByPath(node, 'BurnableObject/percentage')) {
          setText(doc, node, 'BurnableObject/percentage', '0');
        }
      }
      if (upgradeToMax) {
        const om = findObjectManagerEntry(root, obj.id, obj.isInitial);
        if (om) {
          setText(doc, om, 'level', '3');
        }
      }
    }
    onMutate(
      upgradeToMax
        ? 'Repaired all devices to 100% and upgraded ObjectManager levels to 3.'
        : 'Repaired all devices to 100% integrity and extinguished fires.'
    );
  };

  const revealAllMap = () => {
    const mp = getChild(root, 'Map');
    if (!mp) return;
    let count = 0;
    for (let i = 0; i < mp.children.length; i++) {
      const el = mp.children[i];
      if (el.tagName.startsWith('region_')) {
        setBool(doc, el, 'visible', true);
        setBool(doc, el, 'discovered', true);
        count++;
      }
    }
    onMutate(`Revealed and discovered all ${count} map regions.`);
  };

  const upgradeMapSize = () => {
    setText(doc, root, 'SaveInfo/mapSize', '2');
    setText(doc, root, 'DifficultyManager/mapSize', '2');
    onMutate('Updated mapSize to Large (2) in both SaveInfo and DifficultyManager.');
  };

  if (isGlobal) {
    return (
      <div className="space-y-6">
        <div className="panel-card p-6">
          <div className="flex items-center gap-3 mb-2">
            <ShieldCheck className="w-6 h-6 text-amber-400" />
            <h2 className="text-xl font-semibold">Global Save Loaded ({fileName})</h2>
          </div>
          <p className="text-sm text-zinc-400">
            This file contains global unlocks and metadata rather than a shelter run. You can inspect and edit all fields safely in the{' '}
            <button onClick={() => onNavigate('raw')} className="text-amber-400 underline hover:text-amber-300">
              Raw XML Editor
            </button>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="panel-card p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-400/90 font-mono-num">
            <span>Active Save</span>
            <span className="text-zinc-600">•</span>
            <span>{fileName}</span>
          </div>
          <h2 className="text-2xl font-bold mt-1 text-zinc-100">
            The {familyName} Family
          </h2>
          <p className="text-sm text-zinc-400 mt-0.5 font-mono-num">
            Day {days} • {String(hour).padStart(2, '0')}:{String(minute).padStart(2, '0')} • {familyCount} members • {objects.length} shelter objects • {regions.length} map regions
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1.5 rounded-md bg-zinc-800/80 border border-zinc-700/70 text-xs font-mono-num">
            Difficulty: <strong className="text-amber-300">{DIFFICULTY_LABELS[difficulty] ?? difficulty}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-md bg-zinc-800/80 border border-zinc-700/70 text-xs font-mono-num">
            Map Size: <strong className="text-emerald-300">{MAP_SIZE_LABELS[mapSize] ?? mapSize}</strong>
          </span>
        </div>
      </div>

      {/* Validation Status */}
      {warnings.length > 0 ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/25 p-4 text-sm text-amber-200 flex gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
          <div>
            <div className="font-semibold mb-1">Save Integrity Warnings</div>
            <ul className="list-disc list-inside space-y-0.5 text-amber-200/90 text-xs">
              {warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Save structure verified: ShelterRoomGrid, ObjectManager, FamilyMembers, and XML schema are consistent.
        </div>
      )}

      {/* Map Size Expansion Advisor */}
      {mapSize === 0 && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-950/25 p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex gap-3">
            <Compass className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-sm text-sky-200">Small Map Detected — Expansion Option Available</div>
              <p className="text-xs text-sky-200/80 mt-0.5 max-w-2xl">
                This save uses <span className="font-mono-num font-semibold">mapSize = 0 (Small)</span>. In Sheltered, the region grid stays 56×56 while <span className="font-mono-num">mapSize</span> scales world travel units, camera zoom bounds, and fog aperture. Upgrading to <strong>Large (2)</strong> adjusts both <span className="font-mono-num">SaveInfo</span> and <span className="font-mono-num">DifficultyManager</span> safely without regenerating or wiping your discovered regions. Keep a backup before loading.
              </p>
            </div>
          </div>
          <button
            onClick={upgradeMapSize}
            className="shrink-0 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-zinc-950 text-xs font-semibold transition cursor-pointer"
          >
            Upgrade to Large Map (2)
          </button>
        </div>
      )}

      {/* Core Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-card p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Water Supply</span>
            <Droplets className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono-num mt-2 text-zinc-100">
            {water} <span className="text-sm font-normal text-zinc-500">/ {maxWater}</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
            <div className="h-full bg-sky-400" style={{ width: `${Math.min(100, (water / Math.max(1, maxWater)) * 100)}%` }} />
          </div>
        </div>

        <div className="panel-card p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Food Pantry</span>
            <Utensils className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono-num mt-2 text-zinc-100">
            {rations} <span className="text-sm font-normal text-zinc-500">/ {maxRations}</span>
          </div>
          <div className="text-[11px] text-zinc-500 font-mono-num mt-1">Raw Meat: {meat}</div>
        </div>

        <div className="panel-card p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Oxygen Level</span>
            <Wind className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono-num mt-2 text-zinc-100">
            {oxygen.toFixed(0)}%
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
            <div className="h-full bg-emerald-400" style={{ width: `${Math.min(100, oxygen)}%` }} />
          </div>
        </div>

        <div className="panel-card p-4">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Secret Bunker</span>
            <MapPin className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-sm font-semibold font-mono-num mt-2 text-zinc-100">
            {mysteryRegion
              ? `(${mysteryRegion.x}, ${mysteryRegion.y})`
              : spawnMystery
                ? 'Spawn enabled'
                : 'Not spawned'}
          </div>
          <div className="text-[11px] text-zinc-500 font-mono-num mt-1">
            {shelterRegion ? `Shelter: (${shelterRegion.x}, ${shelterRegion.y})` : ''}
            {hatch.code ? ` • Code: ${hatch.code}` : ''}
          </div>
        </div>
      </div>

      {/* Preset Profiles */}
      <div className="panel-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">Preset Profiles</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <button
            onClick={() => onMutate(applyPreset(doc, 'starter'))}
            className="p-3.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-left transition cursor-pointer"
          >
            <div className="text-sm font-semibold text-sky-300">Starter Boost</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">Full water/food/O₂ + tops up owned items to 50+.</div>
          </button>
          <button
            onClick={() => onMutate(applyPreset(doc, 'restore'))}
            className="p-3.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-left transition cursor-pointer"
          >
            <div className="text-sm font-semibold text-emerald-300">Full Restore</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">Heals/cures everyone, repairs all devices, clears litter.</div>
          </button>
          <button
            onClick={() => onMutate(applyPreset(doc, 'godmode'))}
            className="p-3.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-left transition cursor-pointer"
          >
            <div className="text-sm font-semibold text-amber-300">God Mode</div>
            <div className="text-[11px] text-zinc-400 mt-0.5">200 HP, Lvl 20 skills, Lvl 3 devices, full map reveal.</div>
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="panel-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">One-Click Quick Actions</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <button
            onClick={healAndFeedAll}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-800/70 hover:bg-zinc-700/80 border border-zinc-700/60 text-left transition cursor-pointer"
          >
            <HeartPulse className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">Heal & Restore Family</div>
              <div className="text-[11px] text-zinc-400">Max HP, zero hunger/thirst/stress</div>
            </div>
          </button>

          <button
            onClick={cureAllIllnesses}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-800/70 hover:bg-zinc-700/80 border border-zinc-700/60 text-left transition cursor-pointer"
          >
            <Activity className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">Cure All Illnesses</div>
              <div className="text-[11px] text-zinc-400">Clears rads, bleeding, infection</div>
            </div>
          </button>

          <button
            onClick={maxAllSkills}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-800/70 hover:bg-zinc-700/80 border border-zinc-700/60 text-left transition cursor-pointer"
          >
            <ArrowUpCircle className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">Max All Skills (Lvl 20)</div>
              <div className="text-[11px] text-zinc-400">Synced with exact ExpLevel table</div>
            </div>
          </button>

          <button
            onClick={fillResources}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-800/70 hover:bg-zinc-700/80 border border-zinc-700/60 text-left transition cursor-pointer"
          >
            <Droplets className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">Fill Water, Food & O₂</div>
              <div className="text-[11px] text-zinc-400">Zero contamination, fix doors</div>
            </div>
          </button>

          <button
            onClick={() => repairAndUpgradeDevices(false)}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-800/70 hover:bg-zinc-700/80 border border-zinc-700/60 text-left transition cursor-pointer"
          >
            <Wrench className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">Repair All Devices</div>
              <div className="text-[11px] text-zinc-400">100% integrity, extinguish fires</div>
            </div>
          </button>

          <button
            onClick={() => repairAndUpgradeDevices(true)}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-800/70 hover:bg-zinc-700/80 border border-zinc-700/60 text-left transition cursor-pointer"
          >
            <ArrowUpCircle className="w-5 h-5 text-teal-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">Upgrade All Devices (Lvl 3)</div>
              <div className="text-[11px] text-zinc-400">Max level + 100% integrity</div>
            </div>
          </button>

          <button
            onClick={revealAllMap}
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-800/70 hover:bg-zinc-700/80 border border-zinc-700/60 text-left transition cursor-pointer sm:col-span-2 lg:col-span-3"
          >
            <Compass className="w-5 h-5 text-purple-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-zinc-100">Reveal & Discover All {regions.length} World Map Regions</div>
              <div className="text-[11px] text-zinc-400">Sets visible=True and discovered=True on every region in &lt;Map&gt;</div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
