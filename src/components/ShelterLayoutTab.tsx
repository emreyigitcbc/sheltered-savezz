import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Flame,
  Lightbulb,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  findObjectManagerEntry,
  getByPath,
  getChild,
  parseShelterCells,
  parseShelterLadders,
  parseShelterObjects,
  reindexChildren,
  setBool,
  setText,
} from '../lib/saveHelpers';
import {
  CELL_TYPE_META,
  CELL_WORLD_SIZE,
  SHELTER_COLS,
  getObjectSprite,
  rowToFloorY,
  worldXToCol,
  worldYToRow,
} from '../lib/sprites';
import type { ShelterCell, ShelterObject } from '../types/game';

interface Props {
  doc: XMLDocument;
  onMutate: (message?: string) => void;
}

const CELL_WIDTH_PX = 104;
const CELL_HEIGHT_PX = 82;

export const ShelterLayoutTab: React.FC<Props> = ({ doc, onMutate }) => {
  const root = doc.documentElement;
  const { cells, rows } = useMemo(() => parseShelterCells(root), [doc, root]);
  const ladders = useMemo(() => parseShelterLadders(root), [doc, root]);
  const objects = useMemo(() => parseShelterObjects(root), [doc, root]);

  const [selectedCellIdx, setSelectedCellIdx] = useState<number | null>(null);
  const [selectedObjTag, setSelectedObjTag] = useState<string | null>(null);
  const [draggingObj, setDraggingObj] = useState<ShelterObject | null>(null);
  const [showAllObjects, setShowAllObjects] = useState(true);
  const [objectSearch, setObjectSearch] = useState('');

  const selectedCell: ShelterCell | undefined =
    selectedCellIdx !== null ? cells[selectedCellIdx] : undefined;
  const selectedObj: ShelterObject | undefined =
    selectedObjTag !== null ? objects.find((o) => o.nodeTag === selectedObjTag) : undefined;

  const updateCell = (cell: ShelterCell, updates: { type?: number; light?: boolean; lightEnabled?: boolean }) => {
    const ci = getByPath(root, 'ShelterRoomGrid/cell_info');
    if (!ci || !ci.children[cell.index]) return;
    const el = ci.children[cell.index];
    if (updates.type !== undefined) setText(doc, el, 'type', String(updates.type));
    if (updates.light !== undefined) setBool(doc, el, 'light', updates.light);
    if (updates.lightEnabled !== undefined) setBool(doc, el, 'lightEnabled', updates.lightEnabled);
    onMutate(`Updated cell (${cell.col}, ${cell.row}).`);
  };

  const updateObject = (
    obj: ShelterObject,
    updates: { level?: number; integrity?: number; x?: number; y?: number; enabled?: boolean; extinguish?: boolean }
  ) => {
    const grp = getChild(root, obj.isInitial ? 'initial_objects' : 'spawned_objects');
    const node = getChild(grp, obj.nodeTag);
    if (!node) return;
    const om = findObjectManagerEntry(root, obj.id, obj.isInitial);

    if (updates.integrity !== undefined) {
      setText(doc, node, 'integrity', String(Math.max(0, Math.min(100, updates.integrity))));
    }
    if (updates.enabled !== undefined) {
      setBool(doc, node, 'enabled', updates.enabled);
    }
    if (updates.extinguish) {
      if (getByPath(node, 'BurnableObject/burning')) {
        setBool(doc, node, 'BurnableObject/burning', false);
      }
      if (getByPath(node, 'BurnableObject/percentage')) {
        setText(doc, node, 'BurnableObject/percentage', '0');
      }
    }
    if (updates.x !== undefined || updates.y !== undefined) {
      const pos = getByPath(node, 'transform/pos');
      const nx = updates.x ?? obj.x;
      const ny = updates.y ?? obj.y;
      if (pos) {
        pos.setAttribute('x', nx.toFixed(4));
        pos.setAttribute('y', ny.toFixed(4));
      }
      if (om) {
        let omPos = getChild(om, 'position');
        if (!omPos) {
          omPos = doc.createElement('position');
          om.appendChild(omPos);
        }
        omPos.setAttribute('x', nx.toFixed(4));
        omPos.setAttribute('y', ny.toFixed(4));
      }
    }
    if (updates.level !== undefined) {
      const lvl = Math.max(0, Math.min(3, updates.level));
      if (om) {
        setText(doc, om, 'level', String(lvl));
      }
    }
    onMutate(`Updated ${obj.name} (#${obj.id}).`);
  };

  const deleteObject = (obj: ShelterObject) => {
    const grp = getChild(root, obj.isInitial ? 'initial_objects' : 'spawned_objects');
    const node = getChild(grp, obj.nodeTag);
    if (node && grp) grp.removeChild(node);
    const omContainer = getByPath(
      root,
      obj.isInitial ? 'ObjectManager/initial_objects' : 'ObjectManager/spawned_objects'
    );
    const om = findObjectManagerEntry(root, obj.id, obj.isInitial);
    if (om && omContainer) {
      omContainer.removeChild(om);
      reindexChildren(omContainer, 'i');
    }
    setSelectedObjTag(null);
    onMutate(`Removed ${obj.name} (#${obj.id}) from shelter.`);
  };

  const addLadder = () => {
    const container = getByPath(root, 'ShelterRoomGrid/spawnedLadders');
    if (!container) return;
    const nextId = Number(getByPath(root, 'ShelterRoomGrid/nextLadderId')?.textContent ?? ladders.length + 1);
    const el = doc.createElement(`i${container.children.length}`);
    const cellx = selectedCell?.col ?? 3;
    const celly = Math.max(1, selectedCell?.row ?? 2);
    el.innerHTML = `<id>${nextId}</id><cellx>${cellx}</cellx><celly>${celly}</celly><hpos>0.5</hpos>`;
    container.appendChild(el);
    reindexChildren(container, 'i');
    setText(doc, root, 'ShelterRoomGrid/nextLadderId', String(nextId + 1));
    onMutate(`Added ladder #${nextId} at (${cellx}, ${celly}).`);
  };

  const removeLadder = (index: number) => {
    const container = getByPath(root, 'ShelterRoomGrid/spawnedLadders');
    if (!container || !container.children[index]) return;
    container.removeChild(container.children[index]);
    reindexChildren(container, 'i');
    onMutate(`Removed ladder.`);
  };

  const handleDropOnCell = (cell: ShelterCell, e: React.DragEvent) => {
    e.preventDefault();
    if (!draggingObj) return;
    const newX = cell.col * CELL_WORLD_SIZE + CELL_WORLD_SIZE * 0.5;
    const newY = rowToFloorY(cell.row);
    updateObject(draggingObj, { x: newX, y: newY });
    setSelectedObjTag(draggingObj.nodeTag);
    setDraggingObj(null);
  };

  const batchLevel = (delta: number) => {
    const targets = objects.filter((o) => !o.isInitial && o.hasObjectManagerEntry);
    for (const obj of targets) {
      const om = findObjectManagerEntry(root, obj.id, false);
      if (om) {
        const nextLvl = Math.max(0, Math.min(3, obj.level + delta));
        setText(doc, om, 'level', String(nextLvl));
      }
    }
    onMutate(delta > 0 ? 'Increased all spawned device levels by +1 (max 3).' : 'Decreased all spawned device levels by -1 (min 0).');
  };

  const batchRepair = () => {
    for (const obj of objects) {
      const grp = getChild(root, obj.isInitial ? 'initial_objects' : 'spawned_objects');
      const node = getChild(grp, obj.nodeTag);
      if (node) {
        setText(doc, node, 'integrity', '100');
        setBool(doc, node, 'enabled', true);
        if (getByPath(node, 'BurnableObject/burning')) setBool(doc, node, 'BurnableObject/burning', false);
      }
    }
    onMutate('Repaired all objects to 100% integrity.');
  };

  const filteredObjects = useMemo(() => {
    const q = objectSearch.trim().toLowerCase();
    return objects.filter((o) => {
      if (!showAllObjects && o.isInitial) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.id.includes(q) ||
        String(o.objType).includes(q)
      );
    });
  }, [objects, objectSearch, showAllObjects]);

  return (
    <div className="space-y-5">
      <div className="panel-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100">Interactive Shelter Layout Manager</h2>
          <p className="text-xs text-zinc-400">
            Click any cell to open/close rooms or toggle lights. Click or drag-and-drop any device to move, upgrade, repair, or remove it.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => batchLevel(1)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-medium cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" /> All Levels +1
          </button>
          <button
            onClick={() => batchLevel(-1)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-medium cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" /> All Levels -1
          </button>
          <button
            onClick={batchRepair}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-medium cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" /> Repair All
          </button>
        </div>
      </div>

      {/* Main Layout: Canvas + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_330px] gap-4 items-start">
        <div className="panel-card p-3 overflow-x-auto">
          <div
            className="relative mx-auto border border-zinc-700/80 rounded-lg overflow-hidden select-none"
            style={{
              width: SHELTER_COLS * CELL_WIDTH_PX,
              height: rows * CELL_HEIGHT_PX,
              background: '#0d1210',
            }}
          >
            {/* Grid cells */}
            {cells.map((cell) => {
              const meta = CELL_TYPE_META[cell.type] ?? CELL_TYPE_META[0];
              const isSelected = selectedCellIdx === cell.index;
              return (
                <div
                  key={cell.index}
                  onClick={() => {
                    setSelectedCellIdx(cell.index);
                    setSelectedObjTag(null);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDropOnCell(cell, e)}
                  className={`absolute border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-amber-400 ring-1 ring-amber-400/70 z-10'
                      : 'border-zinc-800/80 hover:border-zinc-500/80'
                  }`}
                  style={{
                    left: cell.col * CELL_WIDTH_PX,
                    top: cell.row * CELL_HEIGHT_PX,
                    width: CELL_WIDTH_PX,
                    height: CELL_HEIGHT_PX,
                    backgroundColor: meta.color,
                  }}
                >
                  {meta.sprite && (
                    <img
                      src={meta.sprite}
                      alt=""
                      className="w-full h-full object-cover opacity-80 sprite-pixel"
                      draggable={false}
                    />
                  )}
                  {cell.type === 4 && (
                    <div className="w-full h-full bg-gradient-to-b from-amber-950/30 via-stone-800/40 to-stone-900/90" />
                  )}
                  {cell.isPainted && cell.paintColor && (cell.type === 2 || cell.type === 3) && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        backgroundColor: `rgba(${Math.round(cell.paintColor.r * 255)}, ${Math.round(cell.paintColor.g * 255)}, ${Math.round(cell.paintColor.b * 255)}, 0.18)`,
                      }}
                    />
                  )}
                  {cell.light && (
                    <div
                      className={`absolute top-1 right-1 w-2 h-2 rounded-full ${
                        cell.lightEnabled ? 'bg-amber-300 shadow-[0_0_8px_#fcd34d]' : 'bg-zinc-600'
                      }`}
                    />
                  )}
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-zinc-400/70 pointer-events-none">
                    {cell.col},{cell.row}
                  </span>
                </div>
              );
            })}

            {/* Ladders */}
            {ladders.map((lad) => {
              const left = (lad.cellx + lad.hpos) * CELL_WIDTH_PX - 12;
              const top = lad.celly * CELL_HEIGHT_PX - 6;
              return (
                <div
                  key={`lad-${lad.id}`}
                  className="absolute pointer-events-none z-10 flex flex-col items-center"
                  style={{ left, top, width: 24, height: CELL_HEIGHT_PX + 12 }}
                  title={`Ladder #${lad.id}`}
                >
                  <img
                    src="./sprites/ladder.png"
                    alt="ladder"
                    className="w-5 h-full object-fill opacity-90 sprite-pixel"
                    draggable={false}
                  />
                </div>
              );
            })}

            {/* Devices / Objects */}
            {objects.map((obj) => {
              const row = worldYToRow(obj.y);
              if (row < 0 || row >= rows) return null;
              const leftPx = (obj.x / CELL_WORLD_SIZE) * CELL_WIDTH_PX - 22;
              const topPx = row * CELL_HEIGHT_PX + CELL_HEIGHT_PX - 50;
              const sprite = getObjectSprite(obj.objType, obj.name, obj.level);
              const isSelected = selectedObjTag === obj.nodeTag;
              return (
                <div
                  key={`${obj.isInitial ? 'init' : 'sp'}-${obj.nodeTag}`}
                  draggable
                  onDragStart={() => setDraggingObj(obj)}
                  onDragEnd={() => setDraggingObj(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedObjTag(obj.nodeTag);
                    setSelectedCellIdx(row * SHELTER_COLS + worldXToCol(obj.x));
                  }}
                  title={`${obj.name} (#${obj.id}) — Lvl ${obj.level} • ${obj.integrity}%`}
                  className={`absolute z-20 flex flex-col items-center justify-end cursor-grab active:cursor-grabbing rounded transition-transform ${
                    isSelected ? 'ring-2 ring-amber-400 scale-110 bg-amber-500/20 z-30' : 'hover:scale-105'
                  }`}
                  style={{ left: Math.max(2, leftPx), top: Math.max(2, topPx), width: 44, height: 46 }}
                >
                  {sprite ? (
                    <img
                      src={sprite}
                      alt={obj.name}
                      className="max-w-[42px] max-h-[38px] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] sprite-pixel"
                      draggable={false}
                    />
                  ) : (
                    <div className="w-8 h-8 rounded bg-zinc-700/90 border border-zinc-400/50 flex items-center justify-center text-[9px] font-mono-num text-zinc-100">
                      {obj.objType}
                    </div>
                  )}
                  <span className="absolute -top-2 -right-1 px-1 rounded bg-zinc-950/90 border border-zinc-700 text-[8px] font-mono-num text-amber-300 leading-tight">
                    L{obj.level}
                  </span>
                  {obj.burning && (
                    <Flame className="absolute -top-2 -left-1 w-3.5 h-3.5 text-orange-400 fill-orange-500" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Inspector Sidebar */}
        <div className="space-y-4">
          {selectedObj ? (
            <div className="panel-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-amber-400 font-mono-num">
                    {selectedObj.isInitial ? 'Initial Object' : 'Spawned Object'} • #{selectedObj.id}
                  </div>
                  <h3 className="text-base font-semibold text-zinc-100">{selectedObj.name}</h3>
                  <div className="text-[11px] text-zinc-400 font-mono-num">
                    type={selectedObj.objType} • pos=({selectedObj.x.toFixed(2)}, {selectedObj.y.toFixed(2)})
                  </div>
                </div>
                <button
                  onClick={() => deleteObject(selectedObj)}
                  className="p-1.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                  title="Delete object"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {selectedObj.hasObjectManagerEntry ? (
                <div>
                  <label className="text-xs text-zinc-400 block mb-1">Device Level (0–3)</label>
                  <div className="flex gap-1.5">
                    {[0, 1, 2, 3].map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => updateObject(selectedObj, { level: lvl })}
                        className={`flex-1 py-1.5 rounded text-xs font-mono-num font-semibold border cursor-pointer ${
                          selectedObj.level === lvl
                            ? 'bg-amber-500 text-zinc-950 border-amber-400'
                            : 'bg-zinc-800/80 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
                        }`}
                      >
                        Lvl {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-zinc-500 bg-zinc-900/70 rounded p-2">
                  This object has no ObjectManager level entry (fixed tier).
                </div>
              )}

              <div>
                <label className="text-xs text-zinc-400 flex justify-between mb-1">
                  <span>Integrity</span>
                  <span className="font-mono-num text-zinc-200">{selectedObj.integrity.toFixed(0)}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={selectedObj.integrity}
                  onChange={(e) => updateObject(selectedObj, { integrity: Number(e.target.value) })}
                  className="w-full accent-emerald-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">World X</label>
                  <input
                    type="number"
                    step={0.5}
                    value={Number(selectedObj.x.toFixed(2))}
                    onChange={(e) => updateObject(selectedObj, { x: Number(e.target.value) })}
                    className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Floor Row</label>
                  <select
                    value={worldYToRow(selectedObj.y)}
                    onChange={(e) => updateObject(selectedObj, { y: rowToFloorY(Number(e.target.value)) })}
                    className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 text-xs font-mono-num"
                  >
                    {Array.from({ length: rows }, (_, r) => (
                      <option key={r} value={r}>
                        Row {r} (y={rowToFloorY(r)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => updateObject(selectedObj, { enabled: !selectedObj.enabled })}
                  className={`flex-1 py-1.5 rounded text-xs font-medium border cursor-pointer ${
                    selectedObj.enabled
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {selectedObj.enabled ? 'Enabled' : 'Disabled'}
                </button>
                <button
                  onClick={() => updateObject(selectedObj, { integrity: 100, extinguish: true })}
                  className="flex-1 py-1.5 rounded text-xs font-medium bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 cursor-pointer"
                >
                  Repair & Cool
                </button>
              </div>
            </div>
          ) : selectedCell ? (
            <div className="panel-card p-4 space-y-3">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-amber-400 font-mono-num">
                  Shelter Cell • index i{selectedCell.index}
                </div>
                <h3 className="text-base font-semibold text-zinc-100">
                  Col {selectedCell.col}, Row {selectedCell.row}
                </h3>
                <div className="text-[11px] text-zinc-400 font-mono-num">
                  Current: {CELL_TYPE_META[selectedCell.type]?.label ?? selectedCell.type}
                </div>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">Room / Cell Type</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((t) => (
                    <button
                      key={t}
                      onClick={() => updateCell(selectedCell, { type: t })}
                      className={`px-2 py-1.5 rounded text-xs border text-left cursor-pointer ${
                        selectedCell.type === t
                          ? 'bg-amber-500 text-zinc-950 border-amber-400 font-semibold'
                          : 'bg-zinc-800/70 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
                      }`}
                    >
                      {t}: {CELL_TYPE_META[t]?.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() =>
                    updateCell(selectedCell, {
                      light: !selectedCell.light,
                      lightEnabled: !selectedCell.light,
                    })
                  }
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded text-xs border cursor-pointer ${
                    selectedCell.light
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  {selectedCell.light ? 'Light Installed' : 'No Light'}
                </button>
              </div>
            </div>
          ) : (
            <div className="panel-card p-4 text-xs text-zinc-400">
              Select a cell or device on the shelter grid to inspect and edit its properties.
            </div>
          )}

          {/* Ladders */}
          <div className="panel-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                Ladders ({ladders.length})
              </h3>
              <button
                onClick={addLadder}
                className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {ladders.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-zinc-900/70 border border-zinc-800 text-xs font-mono-num"
                >
                  <span>
                    #{l.id} • cell ({l.cellx}, {l.celly}) • x={l.hpos.toFixed(2)}
                  </span>
                  <button
                    onClick={() => removeLadder(l.index)}
                    className="text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Devices Table */}
      <div className="panel-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-200">
            All Shelter Devices & Objects ({filteredObjects.length})
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Filter devices..."
              value={objectSearch}
              onChange={(e) => setObjectSearch(e.target.value)}
              className="px-3 py-1.5 rounded-md bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 w-48"
            />
            <label className="flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={showAllObjects}
                onChange={(e) => setShowAllObjects(e.target.checked)}
                className="accent-amber-400"
              />
              Initial
            </label>
          </div>
        </div>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="text-zinc-400 border-b border-zinc-800 sticky top-0 bg-[#131917]">
              <tr>
                <th className="py-2 px-2 text-left">ID</th>
                <th className="py-2 px-2 text-left">Name</th>
                <th className="py-2 px-2 text-left">Type</th>
                <th className="py-2 px-2 text-left">Row</th>
                <th className="py-2 px-2 text-left">Level</th>
                <th className="py-2 px-2 text-left">Integrity</th>
                <th className="py-2 px-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredObjects.map((obj) => (
                <tr
                  key={`${obj.isInitial ? 'i' : 's'}-${obj.nodeTag}`}
                  onClick={() => setSelectedObjTag(obj.nodeTag)}
                  className={`border-b border-zinc-800/50 cursor-pointer ${
                    selectedObjTag === obj.nodeTag ? 'bg-amber-500/10' : 'hover:bg-zinc-800/40'
                  }`}
                >
                  <td className="py-1.5 px-2 font-mono-num text-zinc-400">#{obj.id}</td>
                  <td className="py-1.5 px-2 text-zinc-100">{obj.name}</td>
                  <td className="py-1.5 px-2 font-mono-num text-zinc-400">{obj.objType}</td>
                  <td className="py-1.5 px-2 font-mono-num text-zinc-400">{worldYToRow(obj.y)}</td>
                  <td className="py-1.5 px-2">
                    {obj.hasObjectManagerEntry ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => updateObject(obj, { level: obj.level - 1 })}
                          className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-mono-num text-amber-300">{obj.level}</span>
                        <button
                          onClick={() => updateObject(obj, { level: obj.level + 1 })}
                          className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <span className="text-zinc-600">—</span>
                    )}
                  </td>
                  <td className="py-1.5 px-2 font-mono-num text-emerald-300">{obj.integrity.toFixed(0)}%</td>
                  <td className="py-1.5 px-2 text-right" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => updateObject(obj, { integrity: 100, extinguish: true })}
                      className="text-sky-400 hover:text-sky-300 mr-2 cursor-pointer"
                    >
                      Fix
                    </button>
                    <button
                      onClick={() => deleteObject(obj)}
                      className="text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Del
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
