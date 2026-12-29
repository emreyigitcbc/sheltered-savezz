import React, { useMemo, useState } from 'react';
import { Package, Plus, Search } from 'lucide-react';
import { getByPath, getNum, getText, reindexChildren, setText } from '../lib/saveHelpers';
import type { GameDB } from '../types/game';

interface Props {
  doc: XMLDocument;
  db: GameDB;
  onMutate: (message?: string) => void;
}

export const InventoryTab: React.FC<Props> = ({ doc, db, onMutate }) => {
  const root = doc.documentElement;
  const invEl = getByPath(root, 'InventoryManager/inventory');

  const [query, setQuery] = useState('');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [addType, setAddType] = useState('5');
  const [addCount, setAddCount] = useState('25');

  const entries = useMemo(() => {
    if (!invEl) return [];
    const list = [];
    for (let i = 0; i < invEl.children.length; i++) {
      const node = invEl.children[i];
      const type = getText(node, 'type', '');
      const count = getNum(node, 'count', 0);
      const info = db.items[type];
      list.push({
        index: i,
        tag: node.tagName,
        type,
        count,
        name: info?.name ?? `Item #${type}`,
        desc: info?.desc ?? '',
      });
    }
    return list;
  }, [doc, invEl, db]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (onlyOwned && e.count <= 0) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.type.includes(q) ||
        e.desc.toLowerCase().includes(q)
      );
    });
  }, [entries, query, onlyOwned]);

  const setItemCount = (index: number, count: number) => {
    if (!invEl || !invEl.children[index]) return;
    setText(doc, invEl.children[index], 'count', String(Math.max(0, Math.round(count))));
    onMutate();
  };

  const addItem = () => {
    if (!invEl) return;
    const countNum = Math.max(0, Math.round(Number(addCount) || 0));
    // Check if type already exists
    for (let i = 0; i < invEl.children.length; i++) {
      if (getText(invEl.children[i], 'type') === addType) {
        const cur = getNum(invEl.children[i], 'count', 0);
        setText(doc, invEl.children[i], 'count', String(cur + countNum));
        onMutate(`Added ${countNum} to existing item #${addType}.`);
        return;
      }
    }
    const el = doc.createElement(`i${invEl.children.length}`);
    setText(doc, el, 'type', addType);
    setText(doc, el, 'count', String(countNum));
    invEl.appendChild(el);
    reindexChildren(invEl, 'i');
    onMutate(`Added item #${addType} (${countNum}).`);
  };

  const ownedCount = entries.filter((e) => e.count > 0).length;

  return (
    <div className="space-y-4">
      <div className="panel-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-400" /> Shelter Inventory
          </h2>
          <p className="text-xs text-zinc-400">
            {ownedCount} owned item stacks out of {entries.length} slots in save.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, ID, note..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-md bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 w-56"
            />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-zinc-300 px-2.5 py-1.5 rounded-md bg-zinc-800/70 border border-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyOwned}
              onChange={(e) => setOnlyOwned(e.target.checked)}
              className="accent-amber-400"
            />
            Owned Only
          </label>
        </div>
      </div>

      {/* Add item bar */}
      <div className="panel-card p-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-zinc-400 mr-1">Add / Top Up Item:</span>
        <select
          value={addType}
          onChange={(e) => setAddType(e.target.value)}
          className="px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 max-w-xs"
        >
          {Object.values(db.items)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((it) => (
              <option key={it.id} value={String(it.id)}>
                {it.name} (#{it.id})
              </option>
            ))}
        </select>
        <input
          type="number"
          min={1}
          value={addCount}
          onChange={(e) => setAddCount(e.target.value)}
          className="w-20 px-2 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs font-mono-num text-zinc-100"
        />
        <button
          onClick={addItem}
          className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </div>

      {/* Table */}
      <div className="panel-card overflow-hidden">
        <div className="max-h-[540px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#131917] text-zinc-400 border-b border-zinc-800 sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3 text-left">Item Name</th>
                <th className="py-2.5 px-2 text-left">Type ID</th>
                <th className="py-2.5 px-2 text-left hidden md:table-cell">Notes</th>
                <th className="py-2.5 px-2 text-left">Count</th>
                <th className="py-2.5 px-3 text-right">Quick Set</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={`${item.tag}-${item.type}`}
                  className="border-b border-zinc-800/50 hover:bg-zinc-800/35"
                >
                  <td className="py-2 px-3 font-medium text-zinc-100">{item.name}</td>
                  <td className="py-2 px-2 font-mono-num text-zinc-400">{item.type}</td>
                  <td className="py-2 px-2 text-zinc-500 hidden md:table-cell max-w-xs truncate">
                    {item.desc}
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      min={0}
                      value={item.count}
                      onChange={(e) => setItemCount(item.index, Number(e.target.value) || 0)}
                      className={`w-20 px-2 py-1 rounded bg-zinc-950 border border-zinc-700 font-mono-num ${
                        item.count > 0 ? 'text-emerald-300' : 'text-zinc-500'
                      }`}
                    />
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap space-x-1">
                    <button
                      onClick={() => setItemCount(item.index, item.count + 10)}
                      className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono-num cursor-pointer"
                    >
                      +10
                    </button>
                    <button
                      onClick={() => setItemCount(item.index, item.count + 100)}
                      className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono-num cursor-pointer"
                    >
                      +100
                    </button>
                    <button
                      onClick={() => setItemCount(item.index, 999)}
                      className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-mono-num cursor-pointer"
                    >
                      999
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
