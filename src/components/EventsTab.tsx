import React from 'react';
import {
  CloudRain,
  Compass,
  Flame,
  Flag,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getByPath, getChild, getNum, getText, setBool, setText } from '../lib/saveHelpers';
import { clearShelterLitter } from '../lib/presets';
import { InfoTip } from './InfoTip';

interface Props {
  doc: XMLDocument;
  onMutate: (message?: string) => void;
}

const WEATHER_STATES = [
  { v: '0', label: 'Clear (None)' },
  { v: '1', label: 'Rain' },
  { v: '2', label: 'Black Rain' },
  { v: '3', label: 'Light Sandstorm' },
  { v: '4', label: 'Medium Sandstorm' },
  { v: '5', label: 'Heavy Sandstorm' },
];

export const EventsTab: React.FC<Props> = ({ doc, onMutate }) => {
  const root = doc.documentElement;
  const wm = getChild(root, 'WeatherManager');
  const bm = getChild(root, 'BreachMan');
  const em = getChild(root, 'ExplorationManager');
  const fm = getChild(root, 'FactionMan');
  const qm = getChild(root, 'QuestManager');
  const lm = getChild(root, 'LitterManager');

  const activeParties = getByPath(root, 'ExplorationManager/activeParties');
  const factionZones = getByPath(root, 'FactionMan/zones');
  const quests = qm ? Array.from(qm.children).filter((c) => c.tagName.startsWith('QuestInstance_')) : [];

  const extinguishAllFires = () => {
    const sp = getChild(root, 'spawned_objects');
    if (sp) {
      for (let i = 0; i < sp.children.length; i++) {
        const obj = sp.children[i];
        if (getByPath(obj, 'BurnableObject/burning')) {
          setBool(doc, obj, 'BurnableObject/burning', false);
          setText(doc, obj, 'BurnableObject/percentage', '0');
        }
      }
    }
    const fireMan = getChild(root, 'FireManager');
    if (fireMan) {
      for (let i = 0; i < fireMan.children.length; i++) {
        const ch = fireMan.children[i];
        if (ch.hasAttribute('size')) {
          while (ch.firstChild) ch.removeChild(ch.firstChild);
          ch.setAttribute('size', '0');
        }
      }
    }
    onMutate('Extinguished all active fires across the shelter.');
  };

  const revealAllFactions = () => {
    if (!factionZones) return;
    for (let i = 0; i < factionZones.children.length; i++) {
      setBool(doc, factionZones.children[i], 'revealed', true);
    }
    onMutate(`Revealed all ${factionZones.children.length} faction zones.`);
  };

  const resetBreach = () => {
    if (!bm) return;
    if (getChild(bm, 'breachActive')) setBool(doc, bm, 'breachActive', false);
    if (getChild(bm, 'active')) setBool(doc, bm, 'active', false);
    if (getChild(bm, 'stage')) setText(doc, bm, 'stage', '0');
    onMutate('Reset BreachMan state.');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* Weather & Fire & Litter */}
      <div className="space-y-4">
        <div className="panel-card p-5 space-y-3">
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <CloudRain className="w-5 h-5 text-sky-400" /> Weather Control
            <InfoTip text="View or override the active weather state inside WeatherManager (Clear, Rain, Black Rain, or Sandstorm)." />
          </h2>
          {wm ? (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-zinc-400 block mb-1">Weather State</label>
                <select
                  value={getText(wm, 'currentState', getText(wm, 'state', '0'))}
                  onChange={(e) => {
                    const key = getChild(wm, 'currentState') ? 'currentState' : 'state';
                    setText(doc, wm, key, e.target.value);
                    onMutate('Updated WeatherManager state.');
                  }}
                  className="w-full px-2.5 py-2 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
                >
                  {WEATHER_STATES.map((w) => (
                    <option key={w.v} value={w.v}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col justify-end">
                <button
                  onClick={() => {
                    const key = getChild(wm, 'currentState') ? 'currentState' : 'state';
                    setText(doc, wm, key, '0');
                    onMutate('Cleared weather to normal.');
                  }}
                  className="py-2 rounded bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 font-medium cursor-pointer"
                >
                  Clear Weather
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">WeatherManager not present in this save.</p>
          )}
        </div>

        <div className="panel-card p-5 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" /> Emergency &amp; Cleanup Tools
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <button
              onClick={extinguishAllFires}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/40 text-orange-300 font-medium cursor-pointer"
            >
              <Flame className="w-4 h-4" /> Extinguish Fires
            </button>
            <button
              onClick={() => {
                const n = clearShelterLitter(doc, root);
                onMutate(n > 0 ? `Cleared ${n} litter items from shelter.` : 'Shelter is already clean!');
              }}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-medium cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Clear Litter ({lm?.children[0]?.children.length ?? 0})
            </button>
            <button
              onClick={resetBreach}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-medium cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" /> Reset Breach
            </button>
          </div>
        </div>

        {/* Explorations */}
        <div className="panel-card p-5 space-y-2.5">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-400" /> Active Expeditions ({activeParties?.children.length ?? 0})
          </h3>
          {activeParties && activeParties.children.length > 0 ? (
            <div className="space-y-1.5 text-xs font-mono-num">
              {Array.from(activeParties.children).map((p) => (
                <div key={p.tagName} className="flex items-center justify-between p-2.5 rounded bg-zinc-900 border border-zinc-800">
                  <span>{p.tagName} • state={getText(p, 'state', '?')}</span>
                  <span className="text-zinc-400">id={getText(p, 'partyId', '?')}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              No expeditions currently away from the shelter. Next Party ID: {getNum(em, 'nextPartyId', 0)}.
            </p>
          )}
        </div>
      </div>

      {/* Factions & Quests */}
      <div className="space-y-4">
        <div className="panel-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
              <Flag className="w-4 h-4 text-purple-400" /> Faction Zones ({factionZones?.children.length ?? 0})
            </h3>
            {factionZones && factionZones.children.length > 0 && (
              <button
                onClick={revealAllFactions}
                className="px-2.5 py-1 rounded bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 text-[11px] cursor-pointer"
              >
                Reveal All
              </button>
            )}
          </div>
          {factionZones && factionZones.children.length > 0 ? (
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
              {Array.from(factionZones.children).map((z) => {
                const revealed = getText(z, 'revealed', 'False').toLowerCase() === 'true';
                return (
                  <label
                    key={z.tagName}
                    className="flex items-center justify-between px-3 py-2 rounded bg-zinc-900 border border-zinc-800 cursor-pointer"
                  >
                    <span className="font-mono-num">
                      Zone #{getText(z, 'zoneId')} • Faction #{getText(z, 'factionId')}
                    </span>
                    <span className="flex items-center gap-2 text-zinc-400">
                      <span>{revealed ? 'Revealed' : 'Hidden'}</span>
                      <input
                        type="checkbox"
                        checked={revealed}
                        onChange={(e) => {
                          setBool(doc, z, 'revealed', e.target.checked);
                          onMutate();
                        }}
                        className="accent-purple-400"
                      />
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              {fm ? 'No faction zones spawned yet.' : 'FactionMan not present in this save.'}
            </p>
          )}
        </div>

        <div className="panel-card p-5 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200">
            Active Quests ({quests.length})
          </h3>
          {quests.length > 0 ? (
            <div className="space-y-2 text-xs">
              {quests.map((q) => (
                <div key={q.tagName} className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-zinc-100">{getText(q, 'def', q.tagName)}</div>
                    <div className="text-[11px] font-mono-num text-zinc-400">
                      {q.tagName} • region ({getText(q, 'mapRegionX')}, {getText(q, 'mapRegionY')}) • state={getText(q, 'state')}
                    </div>
                  </div>
                  <select
                    value={getText(q, 'state', '1')}
                    onChange={(e) => {
                      setText(doc, q, 'state', e.target.value);
                      onMutate();
                    }}
                    className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-200"
                  >
                    <option value="0">Inactive</option>
                    <option value="1">Active</option>
                    <option value="2">Completed</option>
                    <option value="3">Failed</option>
                  </select>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">No active quest instances found.</p>
          )}
        </div>
      </div>
    </div>
  );
};
