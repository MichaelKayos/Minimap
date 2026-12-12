/**
 * Die Einstellungen der App an einer Stelle (Politur 4.2, app-rahmen/50): je
 * Schlüssel ein Schema aus Valibot mit seiner Vorgabe. Sie stehen in
 * `userData/settings.json`, ein Schlüssel je Einstellung. Die Schlüssel sind
 * stabil (`docs/breaking-changes.md`): Ein neuer Name wäre eine neue Einstellung.
 *
 * Dieselben Schemas prüfen die Eingabe über den Vertrag (`contract/settings.ts`);
 * darum ohne `v.transform`, sie gehen ins Manifest des Vertrags. Gelesen wird nach
 * dem Muster aus 2.12 (`readSettings`): Ein Wert, der nicht zum Schema passt, gilt
 * als die Vorgabe, nie als Absturz. Listen und Objekte je Ordner behalten dabei
 * ihre gültigen Einträge, wie vor app-rahmen/50.
 *
 * Eine neue Einstellung: ein Eintrag hier, dann `settings.get`/`settings.set` im
 * Hauptprozess oder `useSettingsStore` in der Oberfläche (`docs/howto/gespeicherte-einstellung.md`).
 */
import * as v from 'valibot'
import { SIDEBAR_TABS } from './contract/app'
import { SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from './sidebar-width'
import { isRecord } from './util/as-object'
import { BACKLOG_SECTIONS } from './workflow/backlog'

/** Ein Ordner als Schlüssel eines Objekts je Ordner. */
const folder = v.pipe(v.string(), v.minLength(1), v.maxLength(1000))
/** Grenze für Listen und Objekte je Ordner, auch für die Eingabe über den Vertrag. */
const MAX_ENTRIES = 10_000

/** So viele zugeklappte Zeilen des Session-Baums merkt sich eine Umgebung; ältere fallen weg. */
export const SESSION_TREE_COLLAPSED_MAX = 300

const listOf = <S extends v.GenericSchema>(entry: S) => v.pipe(v.array(entry), v.maxLength(MAX_ENTRIES))
const perFolder = <S extends v.GenericSchema>(entry: S) => v.pipe(v.record(folder, entry), v.maxEntries(MAX_ENTRIES))

const sidebarWidth = v.optional(
  v.nullable(v.pipe(v.number(), v.integer(), v.minValue(SIDEBAR_MIN_WIDTH), v.maxValue(SIDEBAR_MAX_WIDTH))),
  null
)

/** Die Liste: Schlüssel in `settings.json` → Schema mit Vorgabe (`v.optional(schema, vorgabe)`). */
export const SETTINGS = {
  /** „Automatisch speichern“ (Menü Datei). */
  autoSave: v.optional(v.boolean(), false),
  /** Die Sprache aus dem Menü; `system`: wie das System. */
  language: v.optional(v.picklist(['system', 'de', 'en']), 'system'),
  /** Die gezogene Breite der Seitenleiste in ganzen Pixeln; `null`: keine gewählt. */
  sidebarWidth,
  rightSidebarWidth: sidebarWidth,
  /** Seitenleiste im breiten Fenster eingeklappt (app-rahmen/31). */
  sidebarCollapsed: v.optional(v.boolean(), false),
  /** Der zuletzt gewählte Reiter der Seitenleiste je Ordner (technik/144). */
  sidebarTabs: v.optional(perFolder(v.picklist(SIDEBAR_TABS)), () => ({})),
  preferredSessionKind: v.optional(v.picklist(['terminal', 'native']), 'terminal'),
  /** Die Darstellung der Übersicht „Alle Sessions“. */
  sessionsLayout: v.optional(v.picklist(['cards', 'table']), 'cards'),
  /** Die eingeklappten Abschnitte des Feature Backlogs je Umgebung (workflow-board/49). */
  backlogCollapsed: v.optional(
    perFolder(v.pipe(v.array(v.picklist(BACKLOG_SECTIONS)), v.maxLength(BACKLOG_SECTIONS.length))),
    () => ({})
  ),
  /**
   * Die zugeklappten Zeilen des Session-Baums je Umgebung, als Schlüssel der Zeile
   * (`f:…`, `t:…`, `s:…`). Höchstens `SESSION_TREE_COLLAPSED_MAX`, die jüngsten zuletzt.
   */
  sessionTreeCollapsed: v.optional(
    perFolder(v.pipe(v.array(v.pipe(v.string(), v.maxLength(2000))), v.maxLength(SESSION_TREE_COLLAPSED_MAX))),
    () => ({})
  ),
  /** Board: „Nur offene“. */
  workflowOpenOnly: v.optional(v.boolean(), false),
  /** Board: Spalten oder Liste. */
  workflowLayout: v.optional(v.picklist(['board', 'list']), 'board'),
  /** Letzte Wahl „Danach gleich eine Session starten“ in „Neues Ticket“; ohne Wahl gilt die Konfiguration. */
  workflowTicketSession: v.optional(v.boolean()),
  /** Dasselbe in „Neuer Bug“. */
  workflowBugSession: v.optional(v.boolean()),
  /** Ordner, in denen der Hinweis „Projekt einrichten“ ausgeblendet ist. */
  setupHintDismissed: v.optional(listOf(v.string()), (): string[] => []),
  /** Ordner, denen der Dialog „Projekt einrichten“ schon von selbst angeboten wurde. */
  setupOffered: v.optional(listOf(v.string()), (): string[] => []),
  /** `false`: Der Dialog geht nie von selbst auf (etwa in den Testprofilen der E2E-Tests). Kein Menü. */
  setupAutoOffer: v.optional(v.boolean(), true)
}

export type SettingKey = keyof typeof SETTINGS
export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[]

/** Alle Einstellungen mit Wert, Vorgabe für alles, was nicht gesetzt ist. */
export const settingsSchema = v.object(SETTINGS)
export type SettingValues = v.InferOutput<typeof settingsSchema>
export type SettingValue<K extends SettingKey> = SettingValues[K]

/** Eine Änderung: Schlüssel und neuer Wert, über den Vertrag und im Hauptprozess. */
export type SettingChange = { [K in SettingKey]: { key: K; value: SettingValues[K] } }[SettingKey]

/** Die Vorgaben aller Einstellungen. */
export function settingDefaults(): SettingValues {
  return v.getDefaults(settingsSchema)
}

/**
 * Aus einer Liste oder einem Objekt je Ordner die passenden Einträge, auch
 * tiefer; anderes bleibt, wie es ist. So kostet ein einzelner fremder Eintrag
 * nicht die ganze Einstellung. Liest dafür die Teile des Schemas: `wrapped`
 * (optional), `item` (Liste), `key` und `value` (Objekt je Ordner).
 */
function salvage(schema: v.GenericSchema, raw: unknown): unknown {
  const inner = 'wrapped' in schema ? (schema.wrapped as v.GenericSchema) : schema
  if ('item' in inner && Array.isArray(raw)) {
    const item = inner.item as v.GenericSchema
    return raw.map((one) => salvage(item, one)).filter((one) => v.is(item, one))
  }
  if ('key' in inner && 'value' in inner && isRecord(raw)) {
    const key = inner.key as v.GenericSchema
    const value = inner.value as v.GenericSchema
    return Object.fromEntries(
      Object.entries(raw)
        .map(([name, one]) => [name, salvage(value, one)] as const)
        .filter(([name, one]) => v.is(key, name) && v.is(value, one))
    )
  }
  return raw
}

/**
 * Liest den Inhalt von `settings.json`: je Schlüssel der Wert nach seinem Schema,
 * sonst die Vorgabe. `invalid` nennt die Schlüssel, deren Wert nicht passte, fürs
 * Protokoll; fehlende Schlüssel zählen nicht, eine Liste, aus der nur einzelne
 * Einträge fielen, auch nicht. Unbekannte Schlüssel bleiben in der Datei.
 */
export function readSettings(stored: Readonly<Record<string, unknown>>): {
  values: SettingValues
  invalid: SettingKey[]
} {
  const values: Record<string, unknown> = settingDefaults()
  const invalid: SettingKey[] = []
  for (const key of SETTING_KEYS) {
    if (stored[key] === undefined) continue
    const read = v.safeParse(SETTINGS[key], salvage(SETTINGS[key], stored[key]))
    if (read.success) values[key] = read.output
    else invalid.push(key)
  }
  return { values: values as SettingValues, invalid }
}
