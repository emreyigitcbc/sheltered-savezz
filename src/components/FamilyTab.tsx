import React, { useMemo, useState } from 'react';
import { HeartPulse, ShieldAlert, Sparkles, User } from 'lucide-react';
import { InfoTip } from './InfoTip';
import {
  getBool,
  getByPath,
  getChild,
  getNum,
  getText,
  hexToRgb01,
  rgb01ToHex,
  setBool,
  setText,
} from '../lib/saveHelpers';
import {
  EXP_LEVELS,
  levelToModifier,
  levelToXp,
  xpProgress,
  xpToLevel,
} from '../lib/codec';
import type { GameDB } from '../types/game';

interface Props {
  doc: XMLDocument;
  db: GameDB;
  onMutate: (message?: string) => void;
}

const STATS = ['Strength', 'Dexterity', 'Intelligence', 'Charisma', 'Perception'] as const;
const NEEDS = [
  { key: 'hunger', label: 'Hunger', max: 100 },
  { key: 'thirst', label: 'Thirst', max: 100 },
  { key: 'fatigue', label: 'Fatigue', max: 100 },
  { key: 'dirtiness', label: 'Dirtiness', max: 100 },
  { key: 'toilet', label: 'Toilet', max: 100 },
  { key: 'stress', label: 'Stress', max: 100 },
  { key: 'trauma', label: 'Trauma', max: 100 },
  { key: 'loyalty', label: 'Loyalty', max: 100 },
] as const;

const ILLNESSES = [
  { key: 'RadiationPoisoning', label: 'Radiation Poisoning' },
  { key: 'Malnourishment', label: 'Malnourishment' },
  { key: 'Infection', label: 'Infection' },
  { key: 'FoodPoisoning', label: 'Food Poisoning' },
  { key: 'Bleeding', label: 'Bleeding' },
  { key: 'Suffocating', label: 'Suffocating' },
  { key: 'WeakHeart', label: 'Weak Heart' },
] as const;

export const FamilyTab: React.FC<Props> = ({ doc, db, onMutate }) => {
  const root = doc.documentElement;
  const familyEl = getChild(root, 'FamilyMembers');
  const members = useMemo(() => {
    if (!familyEl) return [];
    return Array.from(familyEl.children).sort((a, b) => a.tagName.localeCompare(b.tagName));
  }, [doc, familyEl]);

  const [selectedTag, setSelectedTag] = useState<string>(() => members[0]?.tagName ?? '');
  const member = members.find((m) => m.tagName === selectedTag) ?? members[0];
  const petEl = getChild(root, 'Pet');

  if (!member) {
    return (
      <div className="panel-card p-6 text-sm text-zinc-400">
        No family members found in this save file.
      </div>
    );
  }

  const restoreNeeds = () => {
    setText(doc, member, 'health', String(getNum(member, 'maxHealth', 100)));
    for (const n of NEEDS) {
      if (getByPath(member, `BehaviourStats/${n.key}/value`)) {
        setText(doc, member, `BehaviourStats/${n.key}/value`, n.key === 'loyalty' ? '100' : '0');
      }
    }
    onMutate(`Restored all needs and HP for ${getText(member, 'firstName')}.`);
  };

  const cureAll = () => {
    for (const ill of ILLNESSES) {
      if (getByPath(member, `Illnesses/${ill.key}/active`)) {
        setBool(doc, member, `Illnesses/${ill.key}/active`, false);
      }
    }
    onMutate(`Cured all illnesses for ${getText(member, 'firstName')}.`);
  };

  const setColor = (tag: string, hex: string) => {
    let el = getChild(member, tag);
    if (!el) {
      el = doc.createElement(tag);
      member.appendChild(el);
    }
    const rgb = hexToRgb01(hex);
    el.setAttribute('r', rgb.r);
    el.setAttribute('g', rgb.g);
    el.setAttribute('b', rgb.b);
    if (!el.getAttribute('a')) el.setAttribute('a', '1');
    onMutate();
  };

  const traitsList = getByPath(member, 'Traits/traitsList');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
      {/* Member selector */}
      <div className="space-y-2">
        {members.map((m) => {
          const fn = getText(m, 'firstName', 'Member');
          const ln = getText(m, 'lastName', '');
          const hp = getNum(m, 'health', 0);
          const maxHp = getNum(m, 'maxHealth', 100);
          const isSelected = m.tagName === member.tagName;
          return (
            <button
              key={m.tagName}
              onClick={() => setSelectedTag(m.tagName)}
              className={`w-full text-left p-3 rounded-lg border transition cursor-pointer ${
                isSelected
                  ? 'bg-amber-500/15 border-amber-400/60 text-zinc-100'
                  : 'panel-card text-zinc-300 hover:border-zinc-500'
              }`}
            >
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="font-medium text-sm truncate">
                  {fn} {ln}
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-num text-zinc-400 mt-1">
                <span>{m.tagName}</span>
                <span className={hp < 50 ? 'text-rose-400' : 'text-emerald-400'}>
                  {hp.toFixed(0)}/{maxHp} HP
                </span>
              </div>
            </button>
          );
        })}

        {petEl && (
          <div className="panel-card p-3 space-y-2 mt-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-300">Pet</div>
            <label className="flex items-center justify-between text-xs text-zinc-400">
              <span>Dead</span>
              <input
                type="checkbox"
                checked={getBool(petEl, 'dead', false)}
                onChange={(e) => {
                  setBool(doc, petEl, 'dead', e.target.checked);
                  onMutate('Updated pet status.');
                }}
                className="accent-amber-400"
              />
            </label>
            <div>
              <label className="text-[11px] text-zinc-400 flex justify-between">
                <span>Health</span>
                <span className="font-mono-num">{getNum(petEl, 'health', 100)}</span>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={getNum(petEl, 'health', 100)}
                onChange={(e) => {
                  setText(doc, petEl, 'health', e.target.value);
                  onMutate();
                }}
                className="w-full accent-emerald-400"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 flex justify-between">
                <span>Hunger</span>
                <span className="font-mono-num">{getNum(petEl, 'hunger', 0)}</span>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={getNum(petEl, 'hunger', 0)}
                onChange={(e) => {
                  setText(doc, petEl, 'hunger', e.target.value);
                  onMutate();
                }}
                className="w-full accent-amber-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* Active member editor */}
      <div className="space-y-4">
        {/* General */}
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-zinc-100">
                {getText(member, 'firstName')} {getText(member, 'lastName')}
              </h2>
              <div className="text-xs font-mono-num text-zinc-400">
                ID: {getText(member, 'memberID')} • {getBool(member, 'male') ? 'Male' : 'Female'} •{' '}
                {getBool(member, 'child') ? 'Child' : 'Adult'}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={restoreNeeds}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-medium cursor-pointer"
              >
                <HeartPulse className="w-3.5 h-3.5" /> Restore All
              </button>
              <button
                onClick={cureAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-medium cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" /> Cure Illnesses
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { path: 'firstName', label: 'First Name', type: 'text' },
              { path: 'lastName', label: 'Last Name', type: 'text' },
              { path: 'health', label: 'Health', type: 'number' },
              { path: 'maxHealth', label: 'Max HP', type: 'number' },
              { path: 'walkSpeed', label: 'Walk Speed', type: 'number' },
              { path: 'ladderSpeed', label: 'Climb Speed', type: 'number' },
            ].map((f) => (
              <div key={f.path}>
                <label className="text-[11px] text-zinc-400 block mb-1">{f.label}</label>
                <input
                  type={f.type}
                  step={f.type === 'number' ? '0.1' : undefined}
                  value={getText(member, f.path)}
                  onChange={(e) => {
                    setText(doc, member, f.path, e.target.value);
                    onMutate();
                  }}
                  className="w-full px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-700 text-xs font-mono-num text-zinc-100"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Base Stats (Exact ExpLevel Sync!) */}
        <div className="panel-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" /> Base Skills (Exact XP ↔ Level Sync)
                <InfoTip text="In Sheltered, each skill stores both Level (0–20) and exact XP. Changing Level here automatically sets the matching XP threshold so the game never resets or desyncs your stats." />
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                <strong className="text-zinc-300">Mod</strong> is the check bonus/penalty (-3 to +3) applied during crafting, expeditions &amp; encounters. <strong className="text-zinc-300">Cap</strong> is the max level this character can reach through XP (default 20).
              </p>
            </div>
            <button
              onClick={() => {
                for (const st of STATS) {
                  setText(doc, member, `BaseStats/${st}/level`, '20');
                  setText(doc, member, `BaseStats/${st}/experience`, String(EXP_LEVELS[20]));
                  setText(doc, member, `BaseStats/${st}/cap`, '20');
                }
                onMutate(`Maxed all skills for ${getText(member, 'firstName')}.`);
              }}
              className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs cursor-pointer"
            >
              Max All (Lvl 20)
            </button>
          </div>

          <div className="space-y-3">
            {STATS.map((st) => {
              const xp = getNum(member, `BaseStats/${st}/experience`, 0);
              const lvl = getNum(member, `BaseStats/${st}/level`, xpToLevel(xp));
              const cap = getNum(member, `BaseStats/${st}/cap`, 20);
              const mod = levelToModifier(lvl);
              const pct = xpProgress(xp, lvl);
              const nextThreshold = lvl < 20 ? EXP_LEVELS[lvl + 1] : EXP_LEVELS[20];
              return (
                <div key={st} className="p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-zinc-100 w-28">{st}</span>
                      <span
                        title={`Stat check modifier: ${mod >= 0 ? `+${mod}` : mod} (Lvl 0–3: -3, 4–6: -2, 7–9: -1, 10: 0, 11–13: +1, 14–16: +2, 17–20: +3)`}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono-num font-semibold cursor-help ${
                          mod > 0
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : mod < 0
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-zinc-700/60 text-zinc-200'
                        }`}
                      >
                        Mod {mod >= 0 ? `+${mod}` : mod}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5 text-zinc-400">
                        Lvl
                        <InfoTip text="Current skill level (0–20). Changing this automatically updates XP to the exact minimum needed for this level." />
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={lvl}
                          onChange={(e) => {
                            const nl = Math.max(0, Math.min(20, Number(e.target.value) || 0));
                            setText(doc, member, `BaseStats/${st}/level`, String(nl));
                            setText(doc, member, `BaseStats/${st}/experience`, String(levelToXp(nl)));
                            onMutate();
                          }}
                          className="w-14 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-700 font-mono-num text-amber-300"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-zinc-400">
                        XP
                        <InfoTip text="Total accumulated experience points for this skill. Editing XP automatically recalculates Level and Modifier." />
                        <input
                          type="number"
                          min={0}
                          value={xp}
                          onChange={(e) => {
                            const nxp = Math.max(0, Number(e.target.value) || 0);
                            setText(doc, member, `BaseStats/${st}/experience`, String(nxp));
                            setText(doc, member, `BaseStats/${st}/level`, String(xpToLevel(nxp)));
                            onMutate();
                          }}
                          className="w-20 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-700 font-mono-num text-zinc-100"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-zinc-400">
                        Cap
                        <InfoTip text="Maximum level this character can reach for this skill through normal gameplay XP gain (default is 20)." />
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={cap}
                          onChange={(e) => {
                            setText(doc, member, `BaseStats/${st}/cap`, String(Math.max(1, Math.min(20, Number(e.target.value) || 20))));
                            onMutate();
                          }}
                          className="w-14 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-700 font-mono-num text-zinc-300"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                      <div className="h-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-[10px] font-mono-num text-zinc-500 w-24 text-right">
                      {xp} / {nextThreshold} XP
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Traits (8-slot exact editor) */}
        <div className="panel-card p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-2">
              Traits (Strengths &amp; Weaknesses)
              <InfoTip text="Each family member has 8 paired trait slots. Turn on Active to apply a slot, choose Strength (green +) or Weakness (red -), and check Visible to show it in the character panel in-game." />
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              <strong className="text-zinc-300">Active</strong> = enabled in gameplay · <strong className="text-zinc-300">Strength</strong> = positive (+) if checked, weakness (-) if unchecked · <strong className="text-zinc-300">Visible</strong> = revealed in the in-game UI (unchecked traits stay hidden until discovered).
            </p>
          </div>
          {traitsList ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {Array.from(traitsList.children).map((slot, idx) => {
                const active = getBool(slot, 'active', false);
                const isStrength = getBool(slot, 'isStrength', false);
                const visible = getBool(slot, 'visible', false);
                const sId = getNum(slot, 'strength', idx);
                const wId = getNum(slot, 'weakness', idx);
                const sName = db.strengths[String(sId)] ?? `Strength ${sId}`;
                const wName = db.weaknesses[String(wId)] ?? `Weakness ${wId}`;
                return (
                  <div
                    key={slot.tagName}
                    className={`p-3 rounded-lg border space-y-2 ${
                      active
                        ? isStrength
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-rose-950/20 border-rose-500/40'
                        : 'bg-zinc-900/50 border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-100">
                        {isStrength ? sName : wName}{' '}
                        <span className="text-[10px] text-zinc-500 font-mono-num">(slot {idx})</span>
                      </span>
                      <span className="text-[10px] font-mono-num text-zinc-400">
                        {active ? (isStrength ? 'STRENGTH' : 'WEAKNESS') : 'INACTIVE'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] text-zinc-300">
                      <label className="flex items-center gap-1 cursor-pointer" title="Whether this trait is currently enabled on the character">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={(e) => {
                            setBool(doc, slot, 'active', e.target.checked);
                            onMutate();
                          }}
                          className="accent-amber-400"
                        />
                        Active
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer" title="Checked = positive Strength (+). Unchecked = negative Weakness (-).">
                        <input
                          type="checkbox"
                          checked={isStrength}
                          onChange={(e) => {
                            setBool(doc, slot, 'isStrength', e.target.checked);
                            onMutate();
                          }}
                          className="accent-emerald-400"
                        />
                        Strength
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer" title="Checked = shown on the character sheet in-game. Unchecked = hidden until discovered during play.">
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={(e) => {
                            setBool(doc, slot, 'visible', e.target.checked);
                            onMutate();
                          }}
                          className="accent-sky-400"
                        />
                        Visible
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <select
                        value={sId}
                        onChange={(e) => {
                          setText(doc, slot, 'strength', e.target.value);
                          onMutate();
                        }}
                        className="px-1.5 py-1 rounded bg-zinc-950 border border-zinc-700 text-emerald-300"
                      >
                        {Object.entries(db.strengths).map(([k, v]) => (
                          <option key={k} value={k}>
                            +{v}
                          </option>
                        ))}
                      </select>
                      <select
                        value={wId}
                        onChange={(e) => {
                          setText(doc, slot, 'weakness', e.target.value);
                          onMutate();
                        }}
                        className="px-1.5 py-1 rounded bg-zinc-950 border border-zinc-700 text-rose-300"
                      >
                        {Object.entries(db.weaknesses).map(([k, v]) => (
                          <option key={k} value={k}>
                            -{v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-zinc-500">No traitsList node found.</div>
          )}
        </div>

        {/* Needs & Illnesses & Appearance */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="panel-card p-5 space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200">Needs</h3>
            <div className="space-y-2.5">
              {NEEDS.map((n) => {
                if (!getByPath(member, `BehaviourStats/${n.key}/value`)) return null;
                const val = getNum(member, `BehaviourStats/${n.key}/value`, 0);
                return (
                  <div key={n.key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-zinc-300">{n.label}</span>
                      <span className="font-mono-num text-zinc-400">{val.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={n.max}
                      step={0.5}
                      value={val}
                      onChange={(e) => {
                        setText(doc, member, `BehaviourStats/${n.key}/value`, e.target.value);
                        onMutate();
                      }}
                      className="w-full accent-amber-400"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className="panel-card p-5 space-y-2.5">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200">Illnesses</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ILLNESSES.map((ill) => {
                  const active = getBool(member, `Illnesses/${ill.key}/active`, false);
                  return (
                    <label
                      key={ill.key}
                      className={`flex items-center justify-between px-3 py-2 rounded border text-xs cursor-pointer ${
                        active
                          ? 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                          : 'bg-zinc-900/50 border-zinc-800 text-zinc-300'
                      }`}
                    >
                      <span>{ill.label}</span>
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={(e) => {
                          setBool(doc, member, `Illnesses/${ill.key}/active`, e.target.checked);
                          onMutate();
                        }}
                        className="accent-rose-400"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="panel-card p-5 space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200">Appearance &amp; Status</h3>
              <div className="flex items-center gap-4">
                <svg viewBox="0 0 60 92" className="w-16 h-24 shrink-0 rounded-lg bg-zinc-950 border border-zinc-800 p-1">
                  <rect x="20" y="6" width="20" height="8" rx="3" fill={rgb01ToHex(getChild(member, 'hairColor'))} />
                  <circle cx="30" cy="21" r="10" fill={rgb01ToHex(getChild(member, 'skinColor'))} />
                  <rect x="17" y="33" width="26" height="24" rx="4" fill={rgb01ToHex(getChild(member, 'shirtColor'))} />
                  <rect x="19" y="57" width="10" height="26" rx="2" fill={rgb01ToHex(getChild(member, 'pantsColor'))} />
                  <rect x="31" y="57" width="10" height="26" rx="2" fill={rgb01ToHex(getChild(member, 'pantsColor'))} />
                </svg>
                <div className="grid grid-cols-2 gap-2 flex-1">
                  {[
                    { tag: 'hairColor', label: 'Hair' },
                    { tag: 'skinColor', label: 'Skin' },
                    { tag: 'shirtColor', label: 'Shirt' },
                    { tag: 'pantsColor', label: 'Pants' },
                  ].map((c) => (
                    <label key={c.tag} className="flex flex-col gap-1 text-[11px] text-zinc-400">
                      <span>{c.label}</span>
                      <input
                        type="color"
                        value={rgb01ToHex(getChild(member, c.tag))}
                        onChange={(e) => setColor(c.tag, e.target.value)}
                        className="w-full h-7 rounded bg-zinc-900 border border-zinc-700 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1">
                {[
                  { path: 'catatonic', label: 'Catatonic' },
                  { path: 'unconscious', label: 'Unconscious' },
                  { path: 'isUncontrollable', label: 'Uncontrollable' },
                  { path: 'pendingDeath', label: 'Pending Death' },
                  { path: 'wearingGasMask', label: 'Gas Mask' },
                  { path: 'hasHazmat', label: 'Hazmat Suit' },
                ].map((flag) => (
                  <label key={flag.path} className="flex items-center justify-between px-2.5 py-1.5 rounded bg-zinc-900 border border-zinc-800 cursor-pointer">
                    <span className="text-zinc-300">{flag.label}</span>
                    <input
                      type="checkbox"
                      checked={getBool(member, flag.path, false)}
                      onChange={(e) => {
                        setBool(doc, member, flag.path, e.target.checked);
                        onMutate();
                      }}
                      className="accent-amber-400"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                {[
                  { path: 'humansKilled', label: 'Kills' },
                  { path: 'completeCrafts', label: 'Crafts' },
                  { path: 'completeFixes', label: 'Repairs' },
                ].map((st) => (
                  <label key={st.path} className="text-zinc-400">
                    <span className="block mb-0.5">{st.label}</span>
                    <input
                      type="number"
                      min={0}
                      value={getNum(member, st.path, 0)}
                      onChange={(e) => {
                        setText(doc, member, st.path, e.target.value);
                        onMutate();
                      }}
                      className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-700 font-mono-num text-zinc-100"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
