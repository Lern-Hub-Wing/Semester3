/**
 * Zentrale Farben für Symbolhintergründe (Listen, Menüs, Auswahlkarten).
 * Jeder Bereich hat überall dieselbe Farbe – z. B. Fächer immer Violett,
 * Lerngruppe immer Grün. Nicht im Code verstreut Hex-Werte verwenden.
 */
export const TINT = {
  // V2 „Bergluft“: Farben aus der Landschaft – Dämmerblau, Bergsee, Wald, Alpenglühen, Heide
  violet: '#5F7FA6',
  indigo: '#4C74B0',
  blue: '#3B84C2',
  teal: '#3A967B',
  pink: '#C25A7C',
  orange: '#D9652F',
  purple: '#8B72AE',
  red: '#D6473F',
  slate: '#7A8499',
  gray: '#8E8E93',
} as const;

/** Bereich → Farbe (eine Quelle für Mehr-Menü, Einstellungen und Startauswahl) */
export const AREA_TINT = {
  focus: TINT.orange,
  studyMode: TINT.slate,
  search: TINT.indigo,
  subjects: TINT.violet,
  plan: TINT.blue,
  homework: TINT.orange,
  team: TINT.teal,
  group: TINT.teal,
  join: TINT.teal,
  solo: TINT.indigo,
  stats: TINT.orange,
  music: TINT.pink,
  account: TINT.indigo,
  plan_billing: TINT.purple,
  appearance: TINT.violet,
  notifications: TINT.red,
  export: TINT.blue,
  trash: TINT.red,
  history: TINT.slate,
  help: TINT.teal,
  info: TINT.gray,
  settings: TINT.gray,
} as const;
