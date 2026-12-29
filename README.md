# sheltered-savezz

A completely static, client-side web-based save editor and interactive shelter layout manager for **Sheltered**.

Your save files never leave your browser — everything is decrypted, parsed, edited, and re-encrypted locally in JavaScript.

> **Always keep a backup of your original `.dat` save file before replacing it.**

## Features

- **Interactive Shelter Layout Manager**:
  - Visual `7 × 13` shelter grid rendered with extracted sprite artwork.
  - Open/close rooms (`Empty`, `Dirt`, `Room`, `Room Top`, `Surface`, `Bedrock`, `Bedrock Top`) and toggle installed lights.
  - Click or drag-and-drop devices to reposition them cleanly on floor rows.
  - Upgrade or downgrade device levels (`0–3`) synced across both `<spawned_objects>` and `<ObjectManager>`.
  - Repair integrity to 100%, extinguish fires, batch level-up/down, and add/remove ladders.
- **Family Members, Skills & Traits**:
  - Edit names, HP, speeds, needs (`hunger`, `thirst`, `fatigue`, `dirtiness`, `toilet`, `stress`, `trauma`, `loyalty`), illnesses, and appearance colors (`hair`, `skin`, `shirt`, `pants`).
  - **Exact `BaseStats` XP ↔ Level ↔ Modifier sync** using Sheltered's `BaseStat.ExpLevel[21]` curve extracted from `Assembly-CSharp.dll`.
  - Full 8-slot **Traits** editor (`active`, `isStrength`, `visible`, `strength`, `weakness`).
  - Pet status editor when present in the save.
- **Inventory Editor**:
  - Searchable table covering all 309 `ItemType` definitions with quick `+10`, `+100`, `999` buttons and an add-item selector.
- **World Map & Secret Bunker**:
  - Interactive `56 × 56` world map viewer color-coded by `Topography` type.
  - Locate/inspect the **Mystery Hatch (Secret Bunker)**, toggle `spawnMysteryHatch`, and edit the 4-digit hatch password.
  - Reveal/discover individual or all map regions and restock loot counts.
  - **Map Size Expansion Advisor**: Detects `mapSize = 0 (Small)` and offers safe adjustment synced across `SaveInfo` and `DifficultyManager`.
- **Difficulty, Resources & Raw XML**:
  - Edit difficulty sliders (`rainChance`, `mapResources`, `breachFrequency`, `factionDensity`, `populaceMood`, `fogOfWar`, `mapSize`), water, food, oxygen, game time, and relocations.
  - Full searchable **Raw XML Editor** for every untouched node and attribute in the save file.

## Local Development

```bash
npm install
npm run dev
```

Build for static deployment (GitHub Pages):

```bash
npm run build
```

## Save Format Notes

Sheltered `.dat` saves are UTF-8 XML encrypted with a repeating 17-byte permuted XOR keystream (originally documented in [ShelteredSaveEditor](https://github.com/emreyigitcbc/ShelteredSaveEditor)).
