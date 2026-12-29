import React, { useMemo, useState } from 'react';
import { Compass, Eye, KeyRound, MapPin, RefreshCw } from 'lucide-react';
import { InfoTip } from './InfoTip';
import {
  getBool,
  getChild,
  getHatchPassword,
  getNum,
  parseMapRegions,
  setBool,
  setHatchPassword,
  setText,
} from '../lib/saveHelpers';
import type { GameDB, MapRegionEntry } from '../types/game';

interface Props {
  doc: XMLDocument;
  db: GameDB;
  onMutate: (message?: string) => void;
}

function regionColor(r: MapRegionEntry): string {
  if (r.type === 43) return '#22c55e'; // Shelter
  if (r.type === 42) return '#c084fc'; // Mystery Hatch / Secret Bunker
  if (r.type === 46 || r.type === 47) return '#f59e0b'; // Crash Sites
  if (r.questInstanceId !== -1) return '#38bdf8'; // Quest
  if (!r.discovered) return '#52525b';
  if (r.type === 2 || r.type === 12 || r.type === 25) return '#fb7185'; // Medical
  if (r.type === 13 || r.type === 26 || r.type === 31) return '#f97316'; // Police / Barracks
  if (r.type === 4 || r.type === 17) return '#a3e635'; // Farm
  return '#eab308';
}

export const MapTab: React.FC<Props> = ({ doc, db, onMutate }) => {
  const root = doc.documentElement;
  const mp = getChild(root, 'Map');
  const mapWidth = getNum(root, 'Map/width', 56);
  const mapHeight = getNum(root, 'Map/height', 56);
  const mapSeed = getNum(root, 'Map/seed', 0);
  const spawnMystery = getBool(root, 'Map/spawnMysteryHatch', false);
  const mapSize = getNum(root, 'DifficultyManager/mapSize', getNum(root, 'SaveInfo/mapSize', 0));
  const hatch = getHatchPassword(root);
  const regions = useMemo(() => parseMapRegions(root), [doc, root]);

  const [selectedTag, setSelectedTag] = useState<string | null>(() => {
    const m = regions.find((r) => r.type === 42);
    if (m) return m.tag;
    const s = regions.find((r) => r.type === 43);
    return s?.tag ?? regions[0]?.tag ?? null;
  });

  const selected = regions.find((r) => r.tag === selectedTag) ?? null;
  const shelter = regions.find((r) => r.type === 43);
  const mystery = regions.find((r) => r.type === 42);

  const restockAllRegions = () => {
    if (!mp) return;
    let count = 0;
    for (let i = 0; i < mp.children.length; i++) {
      const el = mp.children[i];
      if (!el.tagName.startsWith('region_')) continue;
      setText(doc, el, 'restockDays', '0');
      setText(doc, el, 'locItemCount', String(Math.max(getNum(el, 'locItemCount', 0), 20)));
      setText(doc, el, 'comItemCount', String(Math.max(getNum(el, 'comItemCount', 0), 12)));
      setBool(doc, el, 'hiddenItemsUnlocked', true);
      count++;
    }
    onMutate(`Restocked all ${count} map regions and unlocked hidden loot!`);
  };

  const revealAll = () => {
    if (!mp) return;
    for (let i = 0; i < mp.children.length; i++) {
      const el = mp.children[i];
      if (el.tagName.startsWith('region_')) {
        setBool(doc, el, 'visible', true);
        setBool(doc, el, 'discovered', true);
      }
    }
    onMutate(`Revealed and discovered all ${regions.length} regions.`);
  };

  const updateRegion = (r: MapRegionEntry, key: string, val: string) => {
    const el = getChild(mp, r.tag);
    if (!el) return;
    setText(doc, el, key, val);
    onMutate();
  };

  const restockRegion = (r: MapRegionEntry) => {
    const el = getChild(mp, r.tag);
    if (!el) return;
    setText(doc, el, 'restockDays', '0');
    setText(doc, el, 'locItemCount', String(Math.max(r.locItemCount, 20)));
    setText(doc, el, 'comItemCount', String(Math.max(r.comItemCount, 12)));
    setBool(doc, el, 'hiddenItemsUnlocked', true);
    onMutate(`Restocked ${r.tag}.`);
  };

  const gridPx = 8;

  return (
    <div className="space-y-5">
      {mapSize === 0 && (
        <div className="rounded-lg border border-sky-500/40 bg-sky-950/25 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex gap-3">
            <Compass className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-sky-200">
                Your map size is currently Small (0)
              </div>
              <p className="text-xs text-sky-200/80 max-w-2xl mt-0.5">
                Increasing <span className="font-mono-num">mapSize</span> to Medium (1), Large (2), or Very Large (3) scales travel distance, camera zoom, and fog aperture in-game while keeping your existing {mapWidth}×{mapHeight} region grid and discovered sites intact.
              </p>
            </div>
          </div>
          <div className="flex gap-1.5 shrink-0">
            {[
              { v: 1, label: 'Medium (1)' },
              { v: 2, label: 'Large (2)' },
              { v: 3, label: 'Very Large (3)' },
            ].map((opt) => (
              <button
                key={opt.v}
                onClick={() => {
                  setText(doc, root, 'SaveInfo/mapSize', String(opt.v));
                  setText(doc, root, 'DifficultyManager/mapSize', String(opt.v));
                  onMutate(`Updated mapSize to ${opt.label}.`);
                }}
                className="px-2.5 py-1.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/50 text-sky-200 text-xs cursor-pointer"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Secret Bunker / Mystery Hatch card */}
      <div className="panel-card p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div>
          <div className="text-xs uppercase tracking-wider text-purple-300 font-semibold flex items-center gap-1.5">
            <MapPin className="w-4 h-4" /> Secret Bunker (Mystery Hatch)
          </div>
          <div className="text-sm font-mono-num mt-1 text-zinc-100">
            {mystery
              ? `Found at (${mystery.x}, ${mystery.y}) • ${mystery.discovered ? 'Discovered' : 'Hidden'}`
              : 'Not currently placed on region grid'}
          </div>
          <div className="text-[11px] text-zinc-400 font-mono-num mt-0.5">
            Shelter at {shelter ? `(${shelter.x}, ${shelter.y})` : 'unknown'} • Seed {mapSeed}
          </div>
        </div>

        <label className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800 text-xs cursor-pointer">
          <span className="flex items-center gap-1.5">
            spawnMysteryHatch
            <InfoTip text="Controls whether the Secret Bunker (Mystery Hatch) is enabled to spawn on this world map." />
          </span>
          <input
            type="checkbox"
            checked={spawnMystery}
            onChange={(e) => {
              setBool(doc, root, 'Map/spawnMysteryHatch', e.target.checked);
              onMutate('Updated spawnMysteryHatch flag.');
            }}
            className="accent-purple-400"
          />
        </label>

        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
          <div className="flex-1">
            <label className="text-[10px] text-zinc-400 block">Hatch Password (4 digits)</label>
            <input
              type="text"
              maxLength={4}
              value={hatch.code}
              onChange={(e) => {
                setHatchPassword(doc, root, hatch.active, e.target.value.replace(/\D/g, ''));
                onMutate();
              }}
              className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs font-mono-num text-amber-300"
            />
          </div>
          <label className="flex flex-col items-center text-[10px] text-zinc-400 cursor-pointer">
            <span>On</span>
            <input
              type="checkbox"
              checked={hatch.active}
              onChange={(e) => {
                setHatchPassword(doc, root, e.target.checked, hatch.code);
                onMutate();
              }}
              className="accent-amber-400 mt-1"
            />
          </label>
        </div>
      </div>

      {/* Interactive 56x56 Map Grid + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[auto_1fr] gap-4 items-start">
        <div className="panel-card p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono-num text-zinc-400 flex items-center gap-1.5">
              {mapWidth} × {mapHeight} World Grid ({regions.length} regions)
              <InfoTip text="In Sheltered, the XML region grid is ALWAYS 56×56 for every map size. Changing mapSize scales world travel distances, camera zoom, and fog aperture in-game without regenerating or wiping your discovered locations." />
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={restockAllRegions}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-[11px] cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Restock All
              </button>
              <button
                onClick={revealAll}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 text-[11px] cursor-pointer"
              >
                <Eye className="w-3 h-3" /> Reveal All
              </button>
            </div>
          </div>
          <div
            className="relative border border-zinc-700 rounded overflow-hidden mx-auto"
            style={{
              width: mapWidth * gridPx,
              height: mapHeight * gridPx,
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
              backgroundSize: `${gridPx * 4}px ${gridPx * 4}px`,
              backgroundColor: '#0e1311',
            }}
          >
            {regions.map((r) => {
              const isSelected = r.tag === selectedTag;
              const isSpecial = r.type === 42 || r.type === 43 || r.type === 46 || r.type === 47;
              return (
                <button
                  key={r.tag}
                  onClick={() => setSelectedTag(r.tag)}
                  title={`${db.topography[String(r.type)]?.name ?? `Type ${r.type}`} (${r.x}, ${r.y})`}
                  className={`absolute rounded-sm cursor-pointer transition-transform ${
                    isSelected ? 'ring-2 ring-white scale-150 z-20' : 'hover:scale-150 z-10'
                  }`}
                  style={{
                    left: r.x * gridPx,
                    top: r.y * gridPx,
                    width: isSpecial ? gridPx + 3 : gridPx,
                    height: isSpecial ? gridPx + 3 : gridPx,
                    backgroundColor: regionColor(r),
                    transform: isSpecial ? 'translate(-1.5px, -1.5px)' : undefined,
                  }}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 text-[10px] text-zinc-400 pt-1">
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-[#22c55e] inline-block" /> Shelter</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-[#c084fc] inline-block" /> Mystery Hatch</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-[#f59e0b] inline-block" /> Crash Site</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-[#38bdf8] inline-block" /> Quest</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-[#eab308] inline-block" /> Discovered</span>
            <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-[#52525b] inline-block" /> Hidden</span>
          </div>
          <div className="text-[11px] text-zinc-400 bg-zinc-900/70 border border-zinc-800 rounded-md px-2.5 py-2 leading-snug">
            <strong className="text-zinc-200">Why does the grid stay {mapWidth}×{mapHeight}?</strong> Sheltered keeps the same {mapWidth}×{mapHeight} region grid for Small/Medium/Large saves — changing <span className="font-mono-num text-amber-300">mapSize</span> (currently <span className="font-mono-num text-emerald-300">{mapSize}</span>) scales in-game travel distance &amp; zoom without needing to regenerate the map.
          </div>
        </div>

        {/* Region Inspector */}
        <div className="panel-card p-5 space-y-4">
          {selected ? (
            <>
              <div>
                <div className="text-[10px] uppercase tracking-widest text-amber-400 font-mono-num">
                  {selected.tag} • coords ({selected.x}, {selected.y})
                </div>
                <h3 className="text-xl font-bold text-zinc-100 mt-0.5">
                  {db.topography[String(selected.type)]?.name ?? `Topography #${selected.type}`}
                </h3>
                {selected.questInstanceId !== -1 && (
                  <div className="text-xs text-sky-400 font-mono-num mt-0.5">
                    Linked Quest Instance: #{selected.questInstanceId}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between px-3 py-2 rounded bg-zinc-900 border border-zinc-800 text-xs cursor-pointer">
                  <span>Visible</span>
                  <input
                    type="checkbox"
                    checked={selected.visible}
                    onChange={(e) => updateRegion(selected, 'visible', e.target.checked ? 'True' : 'False')}
                    className="accent-emerald-400"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded bg-zinc-900 border border-zinc-800 text-xs cursor-pointer">
                  <span>Discovered</span>
                  <input
                    type="checkbox"
                    checked={selected.discovered}
                    onChange={(e) => updateRegion(selected, 'discovered', e.target.checked ? 'True' : 'False')}
                    className="accent-emerald-400"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded bg-zinc-900 border border-zinc-800 text-xs cursor-pointer">
                  <span>Searchable</span>
                  <input
                    type="checkbox"
                    checked={selected.isSearchable}
                    onChange={(e) => updateRegion(selected, 'isSearchable', e.target.checked ? 'True' : 'False')}
                    className="accent-amber-400"
                  />
                </label>
                <label className="flex items-center justify-between px-3 py-2 rounded bg-zinc-900 border border-zinc-800 text-xs cursor-pointer">
                  <span>Hidden Items</span>
                  <input
                    type="checkbox"
                    checked={selected.hiddenItemsUnlocked}
                    onChange={(e) => updateRegion(selected, 'hiddenItemsUnlocked', e.target.checked ? 'True' : 'False')}
                    className="accent-purple-400"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Location Type</label>
                  <select
                    value={selected.type}
                    onChange={(e) => updateRegion(selected, 'type', e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-100"
                  >
                    {Object.values(db.topography)
                      .sort((a, b) => a.id - b.id)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.id}: {t.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Restock Days Left</label>
                  <input
                    type="number"
                    min={0}
                    value={selected.restockDays}
                    onChange={(e) => updateRegion(selected, 'restockDays', e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-zinc-700 font-mono-num"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Local Item Count</label>
                  <input
                    type="number"
                    min={0}
                    value={selected.locItemCount}
                    onChange={(e) => updateRegion(selected, 'locItemCount', e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-zinc-700 font-mono-num"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Common Item Count</label>
                  <input
                    type="number"
                    min={0}
                    value={selected.comItemCount}
                    onChange={(e) => updateRegion(selected, 'comItemCount', e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-zinc-900 border border-zinc-700 font-mono-num"
                  />
                </div>
              </div>

              <button
                onClick={() => restockRegion(selected)}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Restock & Unlock Hidden Loot
              </button>
            </>
          ) : (
            <div className="text-xs text-zinc-400">Click any marker on the 56×56 map to inspect it.</div>
          )}
        </div>
      </div>
    </div>
  );
};
