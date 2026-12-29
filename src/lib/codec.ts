/**
 * Sheltered save codec — verified against emreyigitcbc/ShelteredSaveEditor
 * and Assembly-CSharp.dll.
 *
 * Save format: UTF-8 XML encrypted with a repeating 17-byte permuted XOR keystream.
 */
export const XOR_KEYS = [
  172, 242, 115, 58, 254, 222, 170, 33, 48, 13, 167, 21, 139, 109, 74, 186, 171,
];

export const XOR_ORDER = [
  0, 2, 4, 1, 6, 15, 13, 16, 8, 3, 12, 10, 5, 9, 11, 7, 14,
];

export const XOR_KEYSTREAM = Uint8Array.from(XOR_ORDER.map((idx) => XOR_KEYS[idx]));

/**
 * Exact BaseStat.ExpLevel[21] table extracted from Assembly-CSharp.dll.
 * Level N requires ExpLevel[N] <= xp < ExpLevel[N + 1].
 */
export const EXP_LEVELS: readonly number[] = [
  0, 100, 200, 400, 600, 900, 1200, 1600, 2000, 2500,
  3000, 3600, 4200, 4900, 5600, 6400, 7200, 8100, 9000, 10000, 11000,
];

/**
 * Exact BaseStat.levelToModifier table extracted from Assembly-CSharp.dll.
 */
export const LEVEL_TO_MODIFIER: readonly number[] = [
  -3, -3, -3, -3, // 0..3
  -2, -2, -2,     // 4..6
  -1, -1, -1,     // 7..9
  0,              // 10
  1, 1, 1,        // 11..13
  2, 2, 2,        // 14..16
  3, 3, 3, 3,     // 17..20
];

export function xpToLevel(xp: number): number {
  let lvl = 0;
  for (let i = 0; i < EXP_LEVELS.length; i++) {
    if (xp >= EXP_LEVELS[i]) lvl = i;
    else break;
  }
  return lvl;
}

export function levelToXp(level: number): number {
  const clamped = Math.max(0, Math.min(EXP_LEVELS.length - 1, Math.round(level)));
  return EXP_LEVELS[clamped];
}

export function levelToModifier(level: number): number {
  const clamped = Math.max(0, Math.min(LEVEL_TO_MODIFIER.length - 1, Math.round(level)));
  return LEVEL_TO_MODIFIER[clamped];
}

export function xpProgress(xp: number, level: number): number {
  const clamped = Math.max(0, Math.min(EXP_LEVELS.length - 1, Math.round(level)));
  if (clamped >= EXP_LEVELS.length - 1) return 100;
  const start = EXP_LEVELS[clamped];
  const end = EXP_LEVELS[clamped + 1];
  if (end <= start) return 100;
  return Math.max(0, Math.min(100, ((xp - start) / (end - start)) * 100));
}

export function xorTransform(input: Uint8Array): Uint8Array {
  const out = new Uint8Array(input.length);
  const kLen = XOR_KEYSTREAM.length;
  for (let i = 0; i < input.length; i++) {
    out[i] = input[i] ^ XOR_KEYSTREAM[i % kLen];
  }
  return out;
}

export function decryptSaveToXml(buffer: ArrayBuffer): { xmlText: string; hadBom: boolean } {
  const raw = new Uint8Array(buffer);
  const dec = xorTransform(raw);
  const hadBom =
    dec.length >= 3 && dec[0] === 0xef && dec[1] === 0xbb && dec[2] === 0xbf;
  const decoder = new TextDecoder('utf-8');
  const xmlText = decoder.decode(hadBom ? dec.subarray(3) : dec);
  return { xmlText, hadBom };
}

export function encryptXmlToSave(xmlText: string, includeBom = false): Uint8Array {
  const encoder = new TextEncoder();
  const body = encoder.encode(xmlText);
  let payload: Uint8Array;
  if (includeBom) {
    payload = new Uint8Array(3 + body.length);
    payload[0] = 0xef;
    payload[1] = 0xbb;
    payload[2] = 0xbf;
    payload.set(body, 3);
  } else {
    payload = body;
  }
  return xorTransform(payload);
}

export function parseSaveXml(xmlText: string): XMLDocument {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');
  const err = doc.querySelector('parsererror');
  if (err) {
    throw new Error(`Invalid save XML: ${err.textContent?.slice(0, 200) || 'parse error'}`);
  }
  if (!doc.documentElement || doc.documentElement.tagName !== 'root') {
    throw new Error(`Unexpected XML root element: <${doc.documentElement?.tagName ?? 'none'}> (expected <root>).`);
  }
  return doc;
}

export function serializeSaveXml(doc: XMLDocument): string {
  const serializer = new XMLSerializer();
  return serializer.serializeToString(doc);
}

export function formatSaveCheck(doc: XMLDocument): string[] {
  const warnings: string[] = [];
  const root = doc.documentElement;
  if (!root || root.tagName !== 'root') {
    warnings.push('Root element is missing or not <root>.');
    return warnings;
  }
  if (!root.querySelector(':scope > SaveInfo')) {
    warnings.push('Missing <SaveInfo> section.');
  }
  const hasFamily = Boolean(root.querySelector(':scope > FamilyMembers'));
  const hasGlobal = Boolean(root.querySelector(':scope > Global'));
  if (!hasFamily && !hasGlobal) {
    warnings.push('Neither <FamilyMembers> nor <Global> found.');
  }
  const srg = root.querySelector(':scope > ShelterRoomGrid > cell_info');
  if (srg) {
    const attrSize = Number(srg.getAttribute('size') ?? srg.children.length);
    if (attrSize !== srg.children.length) {
      warnings.push(`ShelterRoomGrid cell_info size mismatch (attr=${attrSize}, actual=${srg.children.length}).`);
    }
  }
  const omSpawned = root.querySelector(':scope > ObjectManager > spawned_objects');
  const rootSpawned = root.querySelector(':scope > spawned_objects');
  if (omSpawned && rootSpawned && omSpawned.children.length !== rootSpawned.children.length) {
    warnings.push(
      `ObjectManager spawned_objects (${omSpawned.children.length}) differs from root spawned_objects (${rootSpawned.children.length}).`
    );
  }
  return warnings;
}
