import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  ClipboardList,
  Cross,
  DoorClosed,
  Eye,
  EyeOff,
  Flame,
  Leaf,
  Lightbulb,
  MousePointerClick,
  Paintbrush,
  Plus,
  Radio,
  Shield,
  Shirt,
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
import { InfoTip } from './InfoTip';
import { SPAWN_TEMPLATES, clearShelterLitter, spawnShelterObject } from '../lib/presets';
import { hexToRgb01 } from '../lib/saveHelpers';
import type { ShelterCell, ShelterObject } from '../types/game';

interface Props {
  doc: XMLDocument;
  onMutate: (message?: string) => void;
}

type ToolMode = 'select' | 'paint';

const FLOOR_LABELS = [
  'Surface',
  'Floor 1',
  'Floor 2',
  'Floor 3',
  'Floor 4',
  'Bedrock Top',
];

function fallbackIcon(name: string): React.ReactNode {
  const n = name.toLowerCase();
  if (n.includes('light')) return <Lightbulb className="w-3.5 h-3.5 text-amber-300" />;
  if (n.includes('hatch') || n.includes('door')) return <DoorClosed className="w-3.5 h-3.5 text-zinc-200" />;
  if (n.includes('radio') || n.includes('intercom')) return <Radio className="w-3.5 h-3.5 text-sky-300" />;
  if (n.includes('hazmat')) return <Shield className="w-3.5 h-3.5 text-yellow-300" />;
  if (n.includes('wardrobe')) return <Shirt className="w-3.5 h-3.5 text-purple-300" />;
  if (n.includes('planter')) return <Leaf className="w-3.5 h-3.5 text-emerald-300" />;
  if (n.includes('med')) return <Cross className="w-3.5 h-3.5 text-rose-300" />;
  if (n.includes('clipboard') || n.includes('journal')) return <ClipboardList className="w-3.5 h-3.5 text-amber-200" />;
  if (n.includes('bin')) return <Box className="w-3.5 h-3.5 text-zinc-300" />;
  return <Wrench className="w-3.5 h-3.5 text-zinc-300" />;
}

export const ShelterLayoutTab: React.FC<Props> = ({ doc, onMutate }) => {
  const root = doc.documentElement;
  const { cells, rows } = useMemo(() => parseShelterCells(root), [doc, root]);
  const ladders = useMemo(() => parseShelterLadders(root), [doc, root]);
  const objects = useMemo(() => parseShelterObjects(root), [doc, root]);

  const [mode, setMode] = useState<ToolMode>('select');
  const [paintCellType, setPaintCellType] = useState<number>(2);
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [showLevelBadges, setShowLevelBadges] = useState<boolean>(false);
  const [showInitialOnCanvas, setShowInitialOnCanvas] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);

  const [selectedCellIdx, setSelectedCellIdx] = useState<number | null>(null);
  const [selectedObjTag, setSelectedObjTag] = useState<string | null>(null);
  const [draggingObj, setDraggingObj] = useState<ShelterObject | null>(null);
  const [showAllObjects, setShowAllObjects] = useState(true);
  const [objectSearch, setObjectSearch] = useState('');
  const [spawnIdx, setSpawnIdx] = useState(0);
  const [roomPaintHex, setRoomPaintHex] = useState('#2b6ea5');

  const cellW = Math.round(126 * zoom);
  const cellH = Math.round(98 * zoom);
  const visibleRows = showAllRows ? rows : Math.min(rows, 6);

  const selectedCell: ShelterCell | undefined =
    selectedCellIdx !== null ? cells[selectedCellIdx] : undefined;
  const selectedObj: ShelterObject | undefined =
    selectedObjTag !== null ? objects.find((o) => o.nodeTag === selectedObjTag) : undefined;

  const updateCell = (cell: ShelterCell, updates: { type?: number; light?: boolean; lightEnabled?: boolean }) => {
    const ci = getByPath(root, 'ShelterRoomGrid/cell_info');
    if (!ci || !ci.children[cell.index]) return;
    const el = ci.children[cell.index];
    if (updates.type !== undefined) {
      setText(doc, el, 'type', String(updates.type));
      if (updates.type === 2 || updates.type === 3) {
        if (!getChild(el, 'wall')) setText(doc, el, 'wall', '0');
        if (!getChild(el, 'is_painted')) setBool(doc, el, 'is_painted', false);
        if (!getChild(el, 'paint_color')) {
          const pc = doc.createElement('paint_color');
          pc.setAttribute('r', '1');
          pc.setAttribute('g', '1');
          pc.setAttribute('b', '1');
          pc.setAttribute('a', '1');
          el.appendChild(pc);
        }
        if (!getChild(el, 'paint_time')) setText(doc, el, 'paint_time', '0');
        if (!getChild(el, 'graffitiCount')) setText(doc, el, 'graffitiCount', '0');
        if (!getChild(el, 'wires')) setText(doc, el, 'wires', '0');
      }
    }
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
      const lvl = Math.max(0, Math.min(4, updates.level));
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
    setText(doc, el, 'id', String(nextId));
    setText(doc, el, 'cellx', String(cellx));
    setText(doc, el, 'celly', String(celly));
    setText(doc, el, 'hpos', '0.5');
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
    onMutate('Removed ladder.');
  };

  const handleCellClick = (cell: ShelterCell) => {
    if (mode === 'paint') {
      updateCell(cell, { type: paintCellType });
      setSelectedCellIdx(cell.index);
      return;
    }
    setSelectedCellIdx(cell.index);
    setSelectedObjTag(null);
  };

  const handleDropOnCell = (cell: ShelterCell, e: React.DragEvent) => {
    e.preventDefault();
    if (!draggingObj) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0.15, Math.min(0.85, (e.clientX - rect.left) / rect.width));
    const newX = cell.col * CELL_WORLD_SIZE + CELL_WORLD_SIZE * relX;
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
    onMutate(
      delta > 0
        ? 'Increased all spawned device levels by +1 (max 3).'
        : 'Decreased all spawned device levels by -1 (min 0).'
    );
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

  const handleSpawnDevice = () => {
    const tpl = SPAWN_TEMPLATES[spawnIdx];
    if (!tpl) return;
    const col = selectedCell?.col ?? 3;
    const row = selectedCell?.row ?? tpl.defaultRow;
    const x = col * CELL_WORLD_SIZE + CELL_WORLD_SIZE * 0.5;
    const y = rowToFloorY(row);
    const id = spawnShelterObject(doc, root, tpl, x, y);
    setSelectedObjTag(`object_${id}`);
    onMutate(`Spawned ${tpl.name} (#${id}) at col ${col}, row ${row}.`);
  };

  const paintRoomColor = (cell: ShelterCell, hex: string) => {
    const ci = getByPath(root, 'ShelterRoomGrid/cell_info');
    const el = ci?.children[cell.index];
    if (!el) return;
    const rgb = hexToRgb01(hex);
    setBool(doc, el, 'is_painted', true);
    let pc = getChild(el, 'paint_color');
    if (!pc) {
      pc = doc.createElement('paint_color');
      el.appendChild(pc);
    }
    pc.setAttribute('r', rgb.r);
    pc.setAttribute('g', rgb.g);
    pc.setAttribute('b', rgb.b);
    pc.setAttribute('a', '1');
    onMutate(`Painted room cell (${cell.col}, ${cell.row}).`);
  };

  const clearAllGraffiti = () => {
    const ci = getByPath(root, 'ShelterRoomGrid/cell_info');
    if (!ci) return;
    for (let i = 0; i < ci.children.length; i++) {
      if (getChild(ci.children[i], 'graffitiCount')) {
        setText(doc, ci.children[i], 'graffitiCount', '0');
      }
    }
    onMutate('Cleared all graffiti from shelter rooms.');
  };

  const setAllLights = (on: boolean) => {
    const ci = getByPath(root, 'ShelterRoomGrid/cell_info');
    if (!ci) return;
    for (let i = 0; i < ci.children.length; i++) {
      const el = ci.children[i];
      const t = Number(getChild(el, 'type')?.textContent ?? 0);
      if (t === 2 || t === 3) {
        setBool(doc, el, 'light', on);
        setBool(doc, el, 'lightEnabled', on);
      }
    }
    onMutate(on ? 'Installed and enabled lights in all rooms.' : 'Turned off lights in all rooms.');
  };

  const canvasObjects = useMemo(() => {
    return objects.filter((o) => {
      if (!showInitialOnCanvas && o.isInitial) return false;
      const r = worldYToRow(o.y);
      return r >= 0 && r < visibleRows;
    });
  }, [objects, showInitialOnCanvas, visibleRows]);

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
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="panel-card p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
              Interactive Shelter Layout Manager
              <InfoTip text="Use Select / Move mode to click or drag devices precisely onto any floor spot. Switch to Paint Rooms mode to click-paint cell types (Room, Empty, Dirt, Bedrock)." />
            </h2>
            <p className="text-xs text-zinc-400">
              {mode === 'select'
                ? 'Click any device to inspect or drag it onto another room. Hover any item to see its name & level.'
                : `Paint Mode active — click any cell to set it to "${CELL_TYPE_META[paintCellType]?.label}".`}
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
            <button
              onClick={() => setAllLights(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-medium cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" /> Lights On
            </button>
            <button
              onClick={clearAllGraffiti}
              className="px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
            >
              Clean Graffiti
            </button>
            <button
              onClick={() => {
                const n = clearShelterLitter(doc, root);
                onMutate(n > 0 ? `Cleared ${n} litter items.` : 'No litter to clear.');
              }}
              className="px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-medium cursor-pointer"
            >
              Clear Litter
            </button>
          </div>
        </div>

        {/* Interactive Mode & View Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-zinc-950 p-0.5 border border-zinc-800">
              <button
                onClick={() => setMode('select')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md cursor-pointer transition ${
                  mode === 'select'
                    ? 'bg-amber-500 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" /> Select / Move
              </button>
              <button
                onClick={() => setMode('paint')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md cursor-pointer transition ${
                  mode === 'paint'
                    ? 'bg-amber-500 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Paintbrush className="w-3.5 h-3.5" /> Paint Rooms
              </button>
            </div>

            {mode === 'paint' && (
              <select
                value={paintCellType}
                onChange={(e) => setPaintCellType(Number(e.target.value))}
                className="px-2 py-1 rounded-md bg-zinc-900 border border-amber-500/50 text-amber-200"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7].map((t) => (
                  <option key={t} value={t}>
                    {t}: {CELL_TYPE_META[t]?.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowLevelBadges((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md border cursor-pointer ${
                showLevelBadges
                  ? 'bg-zinc-800 border-amber-500/50 text-amber-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
              title="Toggle always-visible level badges on top of sprites"
            >
              {showLevelBadges ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              Badges
            </button>
            <button
              onClick={() => setShowInitialOnCanvas((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md border cursor-pointer ${
                showInitialOnCanvas
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-500'
              }`}
              title="Show or hide built-in fixtures like lights, vents, doors, and workbench"
            >
              Fixtures
            </button>
            <button
              onClick={() => setShowAllRows((v) => !v)}
              className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                showAllRows
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              {showAllRows ? 'Show Floors 0–5' : `Show All Bedrock (${rows} rows)`}
            </button>
            <div className="inline-flex rounded-md bg-zinc-950 border border-zinc-800 overflow-hidden">
              {[0.8, 1, 1.2].map((z) => (
                <button
                  key={z}
                  onClick={() => setZoom(z)}
                  className={`px-2 py-1 font-mono-num cursor-pointer ${
                    zoom === z ? 'bg-zinc-700 text-amber-300' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {Math.round(z * 100)}%
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Layout: Canvas + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 items-start">
        <div className="panel-card p-3 overflow-x-auto">
          <div className="flex mx-auto" style={{ width: 68 + SHELTER_COLS * cellW }}>
            {/* Floor labels column */}
            <div className="shrink-0 w-[68px] flex flex-col">
              {Array.from({ length: visibleRows }, (_, r) => (
                <div
                  key={`lbl-${r}`}
                  style={{ height: cellH }}
                  className="flex flex-col items-end justify-center pr-2 text-[10px] font-mono-num text-zinc-500 select-none"
                >
                  <span className="text-zinc-400 font-medium">{FLOOR_LABELS[r] ?? `Deep ${r}`}</span>
                  <span>row {r}</span>
                </div>
              ))}
            </div>

            {/* Grid */}
            <div
              className="relative border border-zinc-700/80 rounded-lg overflow-hidden select-none shrink-0"
              style={{
                width: SHELTER_COLS * cellW,
                height: visibleRows * cellH,
                background: '#0d1210',
              }}
            >
              {cells
                .filter((c) => c.row < visibleRows)
                .map((cell) => {
                  const meta = CELL_TYPE_META[cell.type] ?? CELL_TYPE_META[0];
                  const isSelected = selectedCellIdx === cell.index;
                  return (
                    <div
                      key={cell.index}
                      onClick={() => handleCellClick(cell)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleDropOnCell(cell, e)}
                      className={`absolute border transition-colors ${
                        mode === 'paint' ? 'cursor-crosshair' : 'cursor-pointer'
                      } ${
                        isSelected
                          ? 'border-amber-400 ring-1 ring-amber-400/70 z-10'
                          : 'border-zinc-800/70 hover:border-zinc-500/80'
                      }`}
                      style={{
                        left: cell.col * cellW,
                        top: cell.row * cellH,
                        width: cellW,
                        height: cellH,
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
                        <div className="w-full h-full bg-gradient-to-b from-amber-950/25 via-stone-800/35 to-stone-900/90" />
                      )}
                      {cell.isPainted && cell.paintColor && (cell.type === 2 || cell.type === 3) && (
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            backgroundColor: `rgba(${Math.round(cell.paintColor.r * 255)}, ${Math.round(cell.paintColor.g * 255)}, ${Math.round(cell.paintColor.b * 255)}, 0.16)`,
                          }}
                        />
                      )}
                      {cell.light && (
                        <div
                          className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                            cell.lightEnabled ? 'bg-amber-300 shadow-[0_0_8px_#fcd34d]' : 'bg-zinc-600'
                          }`}
                        />
                      )}
                    </div>
                  );
                })}

              {/* Spawn New Device */}
          <div className="panel-card p-4 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-400" /> Spawn New Device
            </h3>
            <div className="flex gap-1.5">
              <select
                value={spawnIdx}
                onChange={(e) => setSpawnIdx(Number(e.target.value))}
                className="flex-1 px-2 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
              >
                {SPAWN_TEMPLATES.map((t, idx) => (
                  <option key={t.name} value={idx}>
                    {t.name} (L{t.defaultLevel})
                  </option>
                ))}
              </select>
              <button
                onClick={handleSpawnDevice}
                className="px-3 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
            <p className="text-[10px] text-zinc-500">
              Adds to the currently selected cell (or the device's default floor) and syncs ObjectManager automatically.
            </p>
          </div>

          {/* Ladders */}
              {ladders
                .filter((lad) => lad.celly < visibleRows)
                .map((lad) => {
                  const left = (lad.cellx + lad.hpos) * cellW - 10;
                  const top = lad.celly * cellH - 4;
                  return (
                    <div
                      key={`lad-${lad.id}`}
                      className="absolute pointer-events-none z-10 flex flex-col items-center"
                      style={{ left, top, width: 20, height: cellH + 8 }}
                      title={`Ladder #${lad.id}`}
                    >
                      <img
                        src="./sprites/ladder.png?v=2"
                        alt="ladder"
                        className="w-4 h-full object-fill opacity-85 sprite-pixel"
                        draggable={false}
                      />
                    </div>
                  );
                })}

              {/* Devices / Objects */}
              {canvasObjects.map((obj) => {
                const row = worldYToRow(obj.y);
                const spriteW = Math.round(42 * zoom);
                const spriteH = Math.round(44 * zoom);
                const leftPx = (obj.x / CELL_WORLD_SIZE) * cellW - spriteW / 2;
                const topPx = row * cellH + cellH - spriteH - 4;
                const sprite = getObjectSprite(obj.objType, obj.name, obj.level);
                const isSelected = selectedObjTag === obj.nodeTag;
                return (
                  <div
                    key={`${obj.isInitial ? 'init' : 'sp'}-${obj.nodeTag}`}
                    draggable={mode === 'select'}
                    onDragStart={() => setDraggingObj(obj)}
                    onDragEnd={() => setDraggingObj(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedObjTag(obj.nodeTag);
                      setSelectedCellIdx(row * SHELTER_COLS + worldXToCol(obj.x));
                    }}
                    title={`${obj.name} (#${obj.id}) — Level ${obj.level} • ${obj.integrity.toFixed(0)}% HP${obj.isInitial ? ' [Fixture]' : ''}`}
                    className={`group absolute flex flex-col items-center justify-end rounded transition-transform ${
                      mode === 'select' ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none opacity-60'
                    } ${
                      isSelected
                        ? 'ring-2 ring-amber-400 scale-110 bg-amber-500/20 z-30'
                        : 'z-20 hover:z-40 hover:scale-110'
                    }`}
                    style={{
                      left: Math.max(1, Math.min(SHELTER_COLS * cellW - spriteW - 1, leftPx)),
                      top: Math.max(2, topPx),
                      width: spriteW,
                      height: spriteH,
                    }}
                  >
                    {sprite ? (
                      <img
                        src={sprite}
                        alt={obj.name}
                        className="max-w-full max-h-full object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] sprite-pixel"
                        draggable={false}
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-lg bg-zinc-950/85 border border-zinc-600/70 flex items-center justify-center shadow-md backdrop-blur-sm">
                        {fallbackIcon(obj.name)}
                      </div>
                    )}
                    {(showLevelBadges || isSelected) && obj.hasObjectManagerEntry && (
                      <span className="absolute -top-2 right-0 px-1 rounded bg-zinc-950/95 border border-amber-500/50 text-[8px] font-mono-num text-amber-300 leading-tight pointer-events-none">
                        L{obj.level}
                      </span>
                    )}
                    <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded bg-zinc-950/95 border border-zinc-700 text-[9px] text-zinc-100 shadow-lg z-50">
                      {obj.name} · L{obj.level}
                    </span>
                    {obj.burning && (
                      <Flame className="absolute -top-2 -left-1 w-3.5 h-3.5 text-orange-400 fill-orange-500" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Inspector Sidebar */}
        <div className="space-y-4">
          {selectedObj ? (
            <div className="panel-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-amber-400 font-mono-num">
                    {selectedObj.isInitial ? 'Initial Fixture' : 'Spawned Device'} • #{selectedObj.id}
                  </div>
                  <h3 className="text-base font-semibold text-zinc-100">{selectedObj.name}</h3>
                  <div className="text-[11px] text-zinc-400 font-mono-num">
                    type={selectedObj.objType} • row={worldYToRow(selectedObj.y)} • x={selectedObj.x.toFixed(2)}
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
                  <label className="text-xs text-zinc-400 flex items-center gap-1.5 mb-1">
                    Device Level
                    <InfoTip text="Controls the upgrade tier stored in ObjectManager. Most buildable devices use 0–3; some special objects use 4." />
                  </label>
                  <div className="flex gap-1">
                    {[0, 1, 2, 3, 4].map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => updateObject(selectedObj, { level: lvl })}
                        className={`flex-1 py-1.5 rounded text-xs font-mono-num font-semibold border cursor-pointer ${
                          selectedObj.level === lvl
                            ? 'bg-amber-500 text-zinc-950 border-amber-400'
                            : 'bg-zinc-800/80 text-zinc-300 border-zinc-700 hover:bg-zinc-700'
                        }`}
                      >
                        L{lvl}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-zinc-500 bg-zinc-900/70 rounded p-2">
                  This fixture has no ObjectManager level entry (fixed tier).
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
                  <label className="text-[11px] text-zinc-400 block mb-1">World X (0–28)</label>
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
                        {FLOOR_LABELS[r] ?? `Row ${r}`} (y={rowToFloorY(r)})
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
                  Repair &amp; Cool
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
                  Col {selectedCell.col}, {FLOOR_LABELS[selectedCell.row] ?? `Row ${selectedCell.row}`}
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

              <button
                onClick={() =>
                  updateCell(selectedCell, {
                    light: !selectedCell.light,
                    lightEnabled: !selectedCell.light,
                  })
                }
                className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded text-xs border cursor-pointer ${
                  selectedCell.light
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                    : 'bg-zinc-800 border-zinc-700 text-zinc-400'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {selectedCell.light ? 'Light Installed (Click to Remove)' : 'No Light (Click to Install)'}
              </button>
              {(selectedCell.type === 2 || selectedCell.type === 3) && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    value={roomPaintHex}
                    onChange={(e) => setRoomPaintHex(e.target.value)}
                    className="w-10 h-8 rounded bg-zinc-900 border border-zinc-700 cursor-pointer"
                  />
                  <button
                    onClick={() => paintRoomColor(selectedCell, roomPaintHex)}
                    className="flex-1 py-1.5 rounded bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 text-xs font-medium cursor-pointer"
                  >
                    Paint Room Wall
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="panel-card p-4 text-xs text-zinc-400">
              Click any device or room cell on the grid to inspect, move, upgrade, or repair it.
            </div>
          )}

          {/* Spawn New Device */}
          <div className="panel-card p-4 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-400" /> Spawn New Device
            </h3>
            <div className="flex gap-1.5">
              <select
                value={spawnIdx}
                onChange={(e) => setSpawnIdx(Number(e.target.value))}
                className="flex-1 px-2 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
              >
                {SPAWN_TEMPLATES.map((t, idx) => (
                  <option key={t.name} value={idx}>
                    {t.name} (L{t.defaultLevel})
                  </option>
                ))}
              </select>
              <button
                onClick={handleSpawnDevice}
                className="px-3 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer"
              >
                Add
              </button>
            </div>
            <p className="text-[10px] text-zinc-500">
              Adds to the currently selected cell (or the device's default floor) and syncs ObjectManager automatically.
            </p>
          </div>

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
          <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-1.5">
            All Shelter Devices &amp; Fixtures ({filteredObjects.length})
            <InfoTip text="Easy batch view for upgrading/downgrading or fixing devices when multiple items sit close together in the same room." />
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
                <th className="py-2 px-2 text-left">Floor</th>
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
                  <td className="py-1.5 px-2 font-mono-num text-zinc-400">
                    {FLOOR_LABELS[worldYToRow(obj.y)] ?? `Row ${worldYToRow(obj.y)}`}
                  </td>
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
