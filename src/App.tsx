import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  Code2,
  Compass,
  Download,
  FileUp,
  Home,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Package,
  Redo2,
  Shield,
  Sliders,
  Sparkles,
  Undo2,
  Users,
  Zap,
} from 'lucide-react';
import {
  decryptSaveToXml,
  encryptXmlToSave,
  parseSaveXml,
  serializeSaveXml,
} from './lib/codec';
import { OverviewTab } from './components/OverviewTab';
import { ShelterLayoutTab } from './components/ShelterLayoutTab';
import { FamilyTab } from './components/FamilyTab';
import { InventoryTab } from './components/InventoryTab';
import { MapTab } from './components/MapTab';
import { EventsTab } from './components/EventsTab';
import { WorldTab } from './components/WorldTab';
import { RawXmlTab } from './components/RawXmlTab';
import type { GameDB, TabId } from './types/game';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'shelter', label: 'Shelter Layout', icon: LayoutGrid },
  { id: 'family', label: 'Family & Skills', icon: Users },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'map', label: 'World Map', icon: MapIcon },
  { id: 'events', label: 'Events & Quests', icon: Zap },
  { id: 'world', label: 'Difficulty & Time', icon: Sliders },
  { id: 'raw', label: 'Raw XML', icon: Code2 },
];

export function App() {
  const [db, setDb] = useState<GameDB | null>(null);
  const [doc, setDoc] = useState<XMLDocument | null>(null);
  const [origBytes, setOrigBytes] = useState<Uint8Array | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [changeCount, setChangeCount] = useState<number>(0);

  const [fileName, setFileName] = useState<string>('');
  const [hadBom, setHadBom] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [revision, setRevision] = useState<number>(0);
  const [dirty, setDirty] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastSnapshotRef = useRef<string>('');

  useEffect(() => {
    fetch('./data/game-db.json')
      .then((r) => r.json())
      .then((data: GameDB) => setDb(data))
      .catch((err) => setError(`Failed to load game database: ${err.message}`));
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const handleMutate = useCallback(
    (msg?: string) => {
      if (doc && lastSnapshotRef.current) {
        setHistory((prev) => [...prev.slice(-19), lastSnapshotRef.current]);
        setFuture([]);
        lastSnapshotRef.current = serializeSaveXml(doc);
      }
      setRevision((r) => r + 1);
      setChangeCount((c) => c + 1);
      setDirty(true);
      if (msg) showToast(msg);
    },
    [doc, showToast]
  );

  const loadFile = useCallback(
    async (file: File) => {
      setError(null);
      try {
        const buf = await file.arrayBuffer();
        setOrigBytes(new Uint8Array(buf.slice(0)));
        const { xmlText, hadBom: bom } = decryptSaveToXml(buf);
        const parsed = parseSaveXml(xmlText);
        setDoc(parsed);
        lastSnapshotRef.current = serializeSaveXml(parsed);
        setHistory([]);
        setFuture([]);
        setChangeCount(0);
        setFileName(file.name);
        setHadBom(bom);
        setDirty(false);
        setRevision(0);
        setActiveTab('overview');
        showToast(`Loaded ${file.name} successfully.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [showToast]
  );

  const handleUndo = () => {
    if (history.length === 0 || !doc) return;
    const prevXml = history[history.length - 1];
    const currentXml = serializeSaveXml(doc);
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [currentXml, ...f.slice(0, 19)]);
    const restored = parseSaveXml(prevXml);
    setDoc(restored);
    lastSnapshotRef.current = prevXml;
    setRevision((r) => r + 1);
    showToast('Undid last change.');
  };

  const handleRedo = () => {
    if (future.length === 0 || !doc) return;
    const nextXml = future[0];
    const currentXml = serializeSaveXml(doc);
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, currentXml]);
    const restored = parseSaveXml(nextXml);
    setDoc(restored);
    lastSnapshotRef.current = nextXml;
    setRevision((r) => r + 1);
    showToast('Redid change.');
  };

  const downloadBackup = () => {
    if (!origBytes) return;
    const blob = new Blob([origBytes as BlobPart], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName || 'savedata'}.bak`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded backup (${fileName}.bak).`);
  };

  const downloadSave = () => {
    if (!doc) return;
    try {
      const xmlText = serializeSaveXml(doc);
      const encrypted = encryptXmlToSave(xmlText, hadBom);
      const blob = new Blob([encrypted as BlobPart], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'savedata_01.dat';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDirty(false);
      showToast(`Exported encrypted ${fileName || 'savedata_01.dat'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col bg-[#090d0c] text-zinc-100 relative overflow-x-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) loadFile(f);
      }}
    >
      {/* Ambient background glow + subtle bunker grid */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(circle at 18% 12%, rgba(245,158,11,0.11), transparent 36%), radial-gradient(circle at 82% 20%, rgba(16,185,129,0.09), transparent 34%), linear-gradient(to right, rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.02) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 100% 100%, 48px 48px, 48px 48px',
        }}
      />

      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#0c110f]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400/25 to-amber-600/10 border border-amber-500/40 flex items-center justify-center shadow-[0_0_14px_rgba(245,158,11,0.18)]">
              <Shield className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-zinc-100 leading-none">
                sheltered-savezz
              </div>
              <div className="text-[10px] font-mono-num text-zinc-500 mt-0.5">
                Interactive Save Editor &amp; Bunker Manager
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {doc && (
              <>
                <button
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  title="Undo last edit"
                  className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 disabled:opacity-35 border border-zinc-700/70 text-zinc-200 cursor-pointer disabled:cursor-default"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleRedo}
                  disabled={future.length === 0}
                  title="Redo edit"
                  className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 disabled:opacity-35 border border-zinc-700/70 text-zinc-200 cursor-pointer disabled:cursor-default"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={downloadBackup}
                  title="Download unmodified backup (.bak)"
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/70 text-xs text-zinc-300 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5 text-sky-400" /> Backup
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".dat,.xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadFile(f);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-medium cursor-pointer transition"
            >
              <FileUp className="w-3.5 h-3.5 text-amber-400" />
              {doc ? 'Open' : 'Load Save (.dat)'}
            </button>
            {doc && (
              <button
                onClick={downloadSave}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                  dirty
                    ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                {dirty ? `Export (${changeCount})` : 'Download .dat'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto px-4 py-5">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {!doc ? (
          <div className="max-w-5xl mx-auto py-8 sm:py-14 space-y-12">
            {/* Hero Section */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 items-center">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono-num">
                  <Lock className="w-3.5 h-3.5" /> 100% Client-Side · Zero Uploads · Open Source
                </div>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-zinc-50">
                  Total control over your{' '}
                  <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-emerald-400 bg-clip-text text-transparent">
                    Sheltered
                  </span>{' '}
                  bunker.
                </h1>
                <p className="text-base text-zinc-400 leading-relaxed max-w-xl">
                  Edit your shelter layout visually with real game sprites, sync exact skill XP &amp; levels, customize traits, spawn devices, locate the Mystery Hatch, manage weather/quests, and export a verified encrypted <span className="font-mono-num text-zinc-200">.dat</span> save right in your browser.
                </p>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm shadow-[0_0_28px_rgba(245,158,11,0.3)] transition cursor-pointer"
                  >
                    <FileUp className="w-4 h-4" /> Open Save File (.dat)
                  </button>
                  <a
                    href="https://github.com/emreyigitcbc/sheltered-savezz"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 px-4 py-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 font-medium text-sm transition"
                  >
                    View on GitHub
                  </a>
                </div>
              </div>

              {/* Drop Zone + Mini Bunker Sprite Preview */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`group relative rounded-2xl p-6 border-2 border-dashed transition cursor-pointer overflow-hidden ${
                  dragging
                    ? 'border-amber-400 bg-amber-500/10 scale-[1.01]'
                    : 'border-zinc-700/80 bg-[#111715]/90 hover:border-amber-400/70'
                }`}
              >
                {/* Mini stylized shelter diorama preview using real sprites */}
                <div className="rounded-xl border border-zinc-800 overflow-hidden bg-[#0c110f] mb-5">
                  <div className="grid grid-cols-4 h-20 relative">
                    {['room_top', 'room_bg', 'room_bg', 'room_bg'].map((bg, i) => (
                      <div key={i} className="relative border-r border-zinc-800/70 last:border-r-0 overflow-hidden">
                        <img src={`./sprites/${bg}.png?v=2`} alt="" className="w-full h-full object-cover opacity-85" draggable={false} />
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_#fcd34d] absolute top-1.5 right-1.5" />
                      </div>
                    ))}
                    <img src="./sprites/bed_bunk.png?v=2" alt="" className="absolute bottom-1 left-[28%] h-12 object-contain drop-shadow" draggable={false} />
                    <img src="./sprites/lab.png?v=2" alt="" className="absolute bottom-1 left-[53%] h-12 object-contain drop-shadow" draggable={false} />
                    <img src="./sprites/pantry_2.png?v=2" alt="" className="absolute bottom-1 left-[79%] h-12 object-contain drop-shadow" draggable={false} />
                    <img src="./sprites/ladder.png?v=2" alt="" className="absolute top-0 left-[21%] h-full opacity-90" draggable={false} />
                  </div>
                  <div className="grid grid-cols-4 h-12 relative border-t border-zinc-800">
                    {['room_bg', 'room_bg', 'room_bg', 'room_bg'].map((bg, i) => (
                      <div key={i} className="relative border-r border-zinc-800/70 last:border-r-0 overflow-hidden">
                        <img src={`./sprites/${bg}.png?v=2`} alt="" className="w-full h-full object-cover opacity-75" draggable={false} />
                      </div>
                    ))}
                    <img src="./sprites/crate_large.png?v=2" alt="" className="absolute bottom-1 left-[6%] h-8 object-contain" draggable={false} />
                    <img src="./sprites/water_auto.png?v=2" alt="" className="absolute bottom-1 left-[32%] h-9 object-contain" draggable={false} />
                    <img src="./sprites/freezer.png?v=2" alt="" className="absolute bottom-1 left-[58%] h-9 object-contain" draggable={false} />
                    <img src="./sprites/recycling.png?v=2" alt="" className="absolute bottom-1 left-[81%] h-9 object-contain" draggable={false} />
                  </div>
                </div>

                <div className="text-center space-y-2">
                  <div className="w-11 h-11 mx-auto rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center group-hover:scale-105 transition">
                    <FileUp className="w-5 h-5 text-amber-400" />
                  </div>
                  <div className="font-semibold text-zinc-100 text-sm">
                    Drop <span className="font-mono-num text-amber-300">savedata_XX.dat</span> here or click to browse
                  </div>
                  <div className="text-[11px] font-mono-num text-zinc-500">
                    SteamLibrary\steamapps\common\Sheltered\saves\
                  </div>
                </div>
              </div>
            </div>

            {/* Feature Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  icon: LayoutGrid,
                  color: 'text-amber-400',
                  title: 'Visual Bunker Layout',
                  desc: 'Open/close rooms, paint walls, clear graffiti & litter, drag devices, spawn new gear, upgrade levels, and manage ladders.',
                },
                {
                  icon: Users,
                  color: 'text-emerald-400',
                  title: 'Family, Skills & Traits',
                  desc: 'Exact ExpLevel[21] XP↔Level↔Modifier sync, 8-slot trait editor with tooltips, illnesses, status rescue & live avatar preview.',
                },
                {
                  icon: Package,
                  color: 'text-sky-400',
                  title: 'Complete Inventory (309)',
                  desc: 'Search every item in Sheltered, filter owned stacks, quick-set +10 / +100 / 999, and safely add missing items.',
                },
                {
                  icon: Compass,
                  color: 'text-purple-400',
                  title: '56×56 Map & Secret Bunker',
                  desc: 'Locate the Mystery Hatch, edit its 4-digit password, reveal or restock all regions, and safely expand Small maps.',
                },
                {
                  icon: Zap,
                  color: 'text-orange-400',
                  title: 'Events, Weather & Quests',
                  desc: 'Clear black rain or sandstorms, extinguish fires, reset breaches, reveal faction zones, and inspect active quests.',
                },
                {
                  icon: Sparkles,
                  color: 'text-rose-400',
                  title: 'Safe Presets, Undo & Backup',
                  desc: 'Starter Boost, Full Restore & God Mode presets, 20-step Undo/Redo, one-click .bak backup, and Raw XML editor.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="panel-card p-5 hover:border-zinc-600/80 transition">
                    <Icon className={`w-5 h-5 ${feat.color} mb-2.5`} />
                    <h3 className="font-semibold text-sm text-zinc-100">{feat.title}</h3>
                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Tab Navigation */}
            <nav className="flex flex-wrap gap-1.5 border-b border-zinc-800/80 pb-3">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    activeTab === id
                      ? 'bg-amber-500 text-zinc-950 font-semibold'
                      : 'bg-zinc-900/80 text-zinc-300 border border-zinc-800 hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </nav>

            <div data-rev={revision}>
              {activeTab === 'overview' && (
                <OverviewTab doc={doc} fileName={fileName} onMutate={handleMutate} onNavigate={setActiveTab} />
              )}
              {activeTab === 'shelter' && <ShelterLayoutTab doc={doc} onMutate={handleMutate} />}
              {activeTab === 'family' && db && <FamilyTab doc={doc} db={db} onMutate={handleMutate} />}
              {activeTab === 'inventory' && db && <InventoryTab doc={doc} db={db} onMutate={handleMutate} />}
              {activeTab === 'map' && db && <MapTab doc={doc} db={db} onMutate={handleMutate} />}
              {activeTab === 'events' && <EventsTab doc={doc} onMutate={handleMutate} />}
              {activeTab === 'world' && <WorldTab doc={doc} onMutate={handleMutate} />}
              {activeTab === 'raw' && <RawXmlTab doc={doc} onMutate={handleMutate} />}
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-zinc-800/60 py-3 px-4 text-center text-[11px] text-zinc-500">
        sheltered-savezz · 100% browser-based · Always keep a backup of your original save file before replacing it.
      </footer>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-zinc-900 border border-emerald-500/50 text-emerald-300 text-xs shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
