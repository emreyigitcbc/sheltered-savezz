import React from 'react';
import { Clock, Droplets, Sliders, Utensils, Wind } from 'lucide-react';
import { getBool, getNum, getText, setBool, setText } from '../lib/saveHelpers';

interface Props {
  doc: XMLDocument;
  onMutate: (message?: string) => void;
}

const DIFF_OPTIONS = [
  { v: '0', label: 'Easy / Low (0)' },
  { v: '1', label: 'Normal / Medium (1)' },
  { v: '2', label: 'Hard / High (2)' },
  { v: '3', label: 'Very Hard / Extreme (3)' },
];

const MAP_SIZE_OPTIONS = [
  { v: '0', label: 'Small (0)' },
  { v: '1', label: 'Medium (1)' },
  { v: '2', label: 'Large (2)' },
  { v: '3', label: 'Very Large (3)' },
];

export const WorldTab: React.FC<Props> = ({ doc, onMutate }) => {
  const root = doc.documentElement;

  const setSynced = (saveInfoPath: string, diffPath: string, val: string) => {
    setText(doc, root, saveInfoPath, val);
    setText(doc, root, diffPath, val);
    onMutate('Updated difficulty setting (SaveInfo + DifficultyManager synced).');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* Difficulty Settings */}
      <div className="panel-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-semibold text-zinc-100">Difficulty Settings</h2>
        </div>
        <p className="text-xs text-zinc-400">
          Updates both <span className="font-mono-num">SaveInfo</span> and <span className="font-mono-num">DifficultyManager</span> together so the save browser and gameplay always agree.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="text-zinc-400 block mb-1">Overall Difficulty</label>
            <select
              value={getText(root, 'SaveInfo/difficultySetting', '0')}
              onChange={(e) => {
                setText(doc, root, 'SaveInfo/difficultySetting', e.target.value);
                onMutate();
              }}
              className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
            >
              {DIFF_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-zinc-400 block mb-1">Map Size</label>
            <select
              value={getText(root, 'DifficultyManager/mapSize', getText(root, 'SaveInfo/mapSize', '0'))}
              onChange={(e) => setSynced('SaveInfo/mapSize', 'DifficultyManager/mapSize', e.target.value)}
              className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
            >
              {MAP_SIZE_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-zinc-400 block mb-1">Rain Chance</label>
            <select
              value={getText(root, 'DifficultyManager/rainChance', '0')}
              onChange={(e) => setSynced('SaveInfo/rainDifficulty', 'DifficultyManager/rainChance', e.target.value)}
              className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
            >
              {DIFF_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-zinc-400 block mb-1">Map Resources</label>
            <select
              value={getText(root, 'DifficultyManager/mapResources', '0')}
              onChange={(e) => setSynced('SaveInfo/resourcesDifficulty', 'DifficultyManager/mapResources', e.target.value)}
              className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
            >
              {DIFF_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-zinc-400 block mb-1">Breach Frequency</label>
            <select
              value={getText(root, 'DifficultyManager/breachFrequency', '0')}
              onChange={(e) => setSynced('SaveInfo/breachDifficulty', 'DifficultyManager/breachFrequency', e.target.value)}
              className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
            >
              {DIFF_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-zinc-400 block mb-1">Faction Density</label>
            <select
              value={getText(root, 'DifficultyManager/factionDensity', '0')}
              onChange={(e) => setSynced('SaveInfo/factionDifficulty', 'DifficultyManager/factionDensity', e.target.value)}
              className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
            >
              {DIFF_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-zinc-400 block mb-1">Populace Mood</label>
            <select
              value={getText(root, 'DifficultyManager/populaceMood', '0')}
              onChange={(e) => setSynced('SaveInfo/moodDifficulty', 'DifficultyManager/populaceMood', e.target.value)}
              className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
            >
              {DIFF_OPTIONS.map((o) => (
                <option key={o.v} value={o.v}>{o.label}</option>
              ))}
            </select>
          </div>

          <label className="flex items-center justify-between px-3 py-2 rounded bg-zinc-900 border border-zinc-800 cursor-pointer self-end h-[34px]">
            <span className="text-zinc-200">Fog of War</span>
            <input
              type="checkbox"
              checked={getBool(root, 'DifficultyManager/fogOfWar', false)}
              onChange={(e) => {
                setBool(doc, root, 'DifficultyManager/fogOfWar', e.target.checked);
                setBool(doc, root, 'SaveInfo/fogSetting', e.target.checked);
                onMutate();
              }}
              className="accent-amber-400"
            />
          </label>
        </div>
      </div>

      {/* Resources & Environment & Time */}
      <div className="space-y-4">
        <div className="panel-card p-5 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
            <Droplets className="w-4 h-4 text-sky-400" /> Water & Food & Atmosphere
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {[
              { path: 'WaterManager/storedWater', label: 'Stored Water' },
              { path: 'WaterManager/maxStoredWater', label: 'Max Water' },
              { path: 'WaterManager/contamination', label: 'Contamination' },
              { path: 'FoodManager/rations', label: 'Pantry Rations' },
              { path: 'FoodManager/maxRations', label: 'Max Rations' },
              { path: 'FoodManager/meat', label: 'Raw Meat' },
              { path: 'FoodManager/maxMeat', label: 'Max Meat' },
              { path: 'EnvironmentManager/oxygenLevel', label: 'Oxygen (%)' },
            ].map((f) => (
              <div key={f.path}>
                <label className="text-[11px] text-zinc-400 block mb-1">{f.label}</label>
                <input
                  type="number"
                  value={getNum(root, f.path, 0)}
                  onChange={(e) => {
                    setText(doc, root, f.path, e.target.value);
                    onMutate();
                  }}
                  className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 font-mono-num text-zinc-100"
                />
              </div>
            ))}
            <label className="flex items-center justify-between px-3 py-1.5 rounded bg-zinc-900 border border-zinc-800 cursor-pointer self-end h-[30px]">
              <span className="text-zinc-300">Doors Broken</span>
              <input
                type="checkbox"
                checked={getBool(root, 'EnvironmentManager/doorsBroken', false)}
                onChange={(e) => {
                  setBool(doc, root, 'EnvironmentManager/doorsBroken', e.target.checked);
                  onMutate();
                }}
                className="accent-rose-400"
              />
            </label>
          </div>
        </div>

        <div className="panel-card p-5 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400" /> Save Metadata & Game Time
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            {[
              { path: 'SaveInfo/familyName', label: 'Family Name', type: 'text' },
              { path: 'GameTime/current_day', label: 'Current Day', type: 'number' },
              { path: 'GameTime/current_hour', label: 'Hour (0-23)', type: 'number' },
              { path: 'GameTime/current_min', label: 'Minute', type: 'number' },
              { path: 'GameTime/current_week', label: 'Current Week', type: 'number' },
              { path: 'RelocationManager/relocations', label: 'Relocations', type: 'number' },
            ].map((f) => (
              <div key={f.path}>
                <label className="text-[11px] text-zinc-400 block mb-1">{f.label}</label>
                <input
                  type={f.type}
                  value={getText(root, f.path, '')}
                  onChange={(e) => {
                    setText(doc, root, f.path, e.target.value);
                    if (f.path === 'GameTime/current_day') {
                      setText(doc, root, 'SaveInfo/daysSurvived', e.target.value);
                    }
                    onMutate();
                  }}
                  className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 font-mono-num text-zinc-100"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
