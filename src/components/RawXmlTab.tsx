import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Code2, Search } from 'lucide-react';

interface Props {
  doc: XMLDocument;
  onMutate: (message?: string) => void;
}

export const RawXmlTab: React.FC<Props> = ({ doc, onMutate }) => {
  const root = doc.documentElement;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['SaveInfo', 'DifficultyManager']));
  const [selectedPath, setSelectedPath] = useState<string>('SaveInfo');
  const [search, setSearch] = useState('');

  const sections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Array.from(root.children).filter((el) => {
      if (!q) return true;
      return el.tagName.toLowerCase().includes(q);
    });
  }, [doc, root, search]);

  const toggle = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const resolvePath = (path: string): Element | null => {
    if (!path) return root;
    let cur: Element | null = root;
    for (const part of path.split('/')) {
      if (!cur) return null;
      let found: Element | null = null;
      for (let i = 0; i < cur.children.length; i++) {
        if (cur.children[i].tagName === part) {
          found = cur.children[i];
          break;
        }
      }
      cur = found;
    }
    return cur;
  };

  const selectedEl = resolvePath(selectedPath);

  const renderNode = (el: Element, path: string, depth: number): React.ReactNode => {
    const hasKids = el.children.length > 0;
    const isOpen = expanded.has(path);
    const isSel = selectedPath === path;
    return (
      <div key={path}>
        <div
          onClick={() => {
            setSelectedPath(path);
            if (hasKids) toggle(path);
          }}
          className={`flex items-center gap-1 py-1 px-2 rounded text-xs font-mono-num cursor-pointer ${
            isSel ? 'bg-amber-500/20 text-amber-200' : 'hover:bg-zinc-800/60 text-zinc-300'
          }`}
          style={{ paddingLeft: 8 + depth * 14 }}
        >
          {hasKids ? (
            isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            )
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          <span className="truncate">{el.tagName}</span>
          {!hasKids && el.textContent?.trim() && (
            <span className="text-zinc-500 truncate ml-auto max-w-[140px]">
              = {el.textContent.trim()}
            </span>
          )}
          {hasKids && (
            <span className="text-[10px] text-zinc-600 ml-auto">{el.children.length}</span>
          )}
        </div>
        {hasKids && isOpen && depth < 5 && (
          <div>
            {Array.from(el.children)
              .slice(0, 120)
              .map((ch) => renderNode(ch, `${path}/${ch.tagName}`, depth + 1))}
            {el.children.length > 120 && (
              <div className="text-[10px] text-zinc-500 italic" style={{ paddingLeft: 28 + depth * 14 }}>
                ... {el.children.length - 120} more nodes
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 items-start">
      <div className="panel-card p-3 space-y-2">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Filter root sections..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs text-zinc-100"
          />
        </div>
        <div className="max-h-[560px] overflow-y-auto space-y-0.5">
          {sections.map((sec) => renderNode(sec, sec.tagName, 0))}
        </div>
      </div>

      <div className="panel-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Code2 className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="text-sm font-semibold text-zinc-100 font-mono-num">&lt;{selectedEl?.tagName ?? 'none'}&gt;</h3>
            <div className="text-[11px] text-zinc-500 font-mono-num">{selectedPath}</div>
          </div>
        </div>

        {selectedEl ? (
          <div className="space-y-4">
            {selectedEl.attributes.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Attributes</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Array.from(selectedEl.attributes).map((attr) => (
                    <label key={attr.name} className="text-xs">
                      <span className="text-zinc-400 font-mono-num block mb-1">{attr.name}</span>
                      <input
                        type="text"
                        value={attr.value}
                        onChange={(e) => {
                          selectedEl.setAttribute(attr.name, e.target.value);
                          onMutate();
                        }}
                        className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 font-mono-num text-amber-300"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {selectedEl.children.length === 0 ? (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1">Value</div>
                <input
                  type="text"
                  value={selectedEl.textContent ?? ''}
                  onChange={(e) => {
                    selectedEl.textContent = e.target.value;
                    onMutate();
                  }}
                  className="w-full px-3 py-2 rounded bg-zinc-900 border border-zinc-700 font-mono-num text-sm text-zinc-100"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Direct Child Values ({selectedEl.children.length})
                </div>
                <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                  {Array.from(selectedEl.children)
                    .filter((ch) => ch.children.length === 0)
                    .map((ch) => (
                      <div key={ch.tagName} className="flex items-center gap-2 text-xs">
                        <span className="w-44 truncate font-mono-num text-zinc-400">{ch.tagName}</span>
                        <input
                          type="text"
                          value={ch.textContent ?? ''}
                          onChange={(e) => {
                            ch.textContent = e.target.value;
                            onMutate();
                          }}
                          className="flex-1 px-2 py-1 rounded bg-zinc-900 border border-zinc-700 font-mono-num text-zinc-100"
                        />
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-zinc-500">Select a node on the left to inspect or edit.</div>
        )}
      </div>
    </div>
  );
};
