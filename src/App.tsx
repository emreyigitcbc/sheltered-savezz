import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Code2,
  Download,
  FileUp,
  Home,
  LayoutGrid,
  Map as MapIcon,
  Package,
  Shield,
  Sliders,
  Users,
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
import { WorldTab } from './components/WorldTab';
import { RawXmlTab } from './components/RawXmlTab';
import type { GameDB, TabId } from './types/game';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'shelter', label: 'Shelter Layout', icon: LayoutGrid },
  { id: 'family', label: 'Family & Skills', icon: Users },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'map', label: 'World Map', icon: MapIcon },
  { id: 'world', label: 'Difficulty & Time', icon: Sliders },
  { id: 'raw', label: 'Raw XML', icon: Code2 },
];

export function App() {
  const [db, setDb] = useState<GameDB | null>(null);
  const [doc, setDoc] = useState<XMLDocument | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [hadBom, setHadBom] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [revision, setRevision] = useState<number>(0);
  const [dirty, setDirty] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      setRevision((r) => r + 1);
      setDirty(true);
      if (msg) showToast(msg);
    },
    [showToast]
  );

  const loadFile = useCallback(
    async (file: File) => {
      setError(null);
      try {
        const buf = await file.arrayBuffer();
        const { xmlText, hadBom: bom } = decryptSaveToXml(buf);
        const parsed = parseSaveXml(xmlText);
        setDoc(parsed);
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
      className="min-h-screen flex flex-col bg-[#0b0f0e] text-zinc-100"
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
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#0d1210]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
              <Shield className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-zinc-100 leading-none">
                sheltered-savezz
              </div>
              <div className="text-[10px] font-mono-num text-zinc-500 mt-0.5">
                Static Save Editor &amp; Shelter Layout Manager
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
              {doc ? 'Open Another' : 'Load Save (.dat)'}
            </button>
            {doc && (
              <button
                onClick={downloadSave}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                  dirty
                    ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-[0_0_16px_rgba(245,158,11,0.3)]'
                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                {dirty ? 'Save & Download .dat' : 'Download .dat'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-5">
        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {!doc ? (
          <div className="max-w-2xl mx-auto mt-12">
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`panel-card p-10 text-center border-2 border-dashed transition cursor-pointer ${
                dragging ? 'border-amber-400 bg-amber-500/10' : 'border-zinc-700/80 hover:border-amber-500/60'
              }`}
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-4">
                <FileUp className="w-7 h-7 text-amber-400" />
              </div>
              <h1 className="text-2xl font-bold text-zinc-100">
                Drop your Sheltered save file here
              </h1>
              <p className="text-sm text-zinc-400 mt-2 max-w-md mx-auto">
                100% local &amp; browser-based. Your save file never leaves your computer.
                Works with <span className="font-mono-num text-zinc-300">savedata_01.dat</span>,{' '}
                <span className="font-mono-num text-zinc-300">savedata_02.dat</span>,{' '}
                <span className="font-mono-num text-zinc-300">savedata_03.dat</span>, and{' '}
                <span className="font-mono-num text-zinc-300">savedata_global.dat</span>.
              </p>
              <div className="mt-6 text-[11px] font-mono-num text-zinc-500">
                Typical path: SteamLibrary\steamapps\common\Sheltered\saves\
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 text-xs text-zinc-400">
              <div className="panel-card p-4">
                <div className="font-semibold text-zinc-200 mb-1">Visual Shelter Layout</div>
                Open/close rooms, drag devices, upgrade levels (0–3), manage ladders &amp; lights using real game sprites.
              </div>
              <div className="panel-card p-4">
                <div className="font-semibold text-zinc-200 mb-1">Exact Skills &amp; Traits</div>
                Uses Sheltered's exact <span className="font-mono-num">ExpLevel[21]</span> curve so stats, XP &amp; modifiers never desync.
              </div>
              <div className="panel-card p-4">
                <div className="font-semibold text-zinc-200 mb-1">Map &amp; Secret Bunker</div>
                Inspect all 56×56 regions, locate Mystery Hatch, edit password, adjust difficulty &amp; map size.
              </div>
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

            {/* Active Panel (keyed by revision so edits reflect immediately) */}
            <div data-rev={revision}>
              {activeTab === 'overview' && (
                <OverviewTab doc={doc} fileName={fileName} onMutate={handleMutate} onNavigate={setActiveTab} />
              )}
              {activeTab === 'shelter' && <ShelterLayoutTab doc={doc} onMutate={handleMutate} />}
              {activeTab === 'family' && db && <FamilyTab doc={doc} db={db} onMutate={handleMutate} />}
              {activeTab === 'inventory' && db && <InventoryTab doc={doc} db={db} onMutate={handleMutate} />}
              {activeTab === 'map' && db && <MapTab doc={doc} db={db} onMutate={handleMutate} />}
              {activeTab === 'world' && <WorldTab doc={doc} onMutate={handleMutate} />}
              {activeTab === 'raw' && <RawXmlTab doc={doc} onMutate={handleMutate} />}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-zinc-800/60 py-3 px-4 text-center text-[11px] text-zinc-500">
        sheltered-savezz • Client-side only • Always keep a backup of your original save file before replacing it.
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
