/**
 * Was die Oberfläche von einer Erweiterung kennt (erweiterungen/06, 07, Spec Q11, Q16, Q18, Q22, Q23): reine Daten und
 * Logik ohne Vue, aus dem Entwurf des Clickdummys. Die Einträge der Kern-Erweiterungen baut `./core-entries.ts`; die
 * der Nutzer-Erweiterungen `./user-entries.ts` (Lader, erweiterungen/10); die Vertrauensfrage stellt der Store
 * `extension-trust` (erweiterungen/11).
 */
import type { PluginLifecycle } from '../../../shared/plugins/lifecycle'
import type { Language } from '../../../shared/i18n'
import type { ExtensionPlace } from '../../../shared/extension-api/discover'
import type { FailureReason } from '../../../shared/plugins/failure'
import type { PluginState } from '../../../shared/plugins/order'
import { m } from '../composables/use-i18n'

/** Woher eine Erweiterung kommt (Q16): eingebaut, aus den Nutzerdaten (für alle Ordner) oder aus `.minimap/extensions/`. */
export const EXTENSION_ORIGINS = ['core', 'user', 'folder'] as const
export type ExtensionOrigin = (typeof EXTENSION_ORIGINS)[number]

/** Der Zustand, den die Liste als Wort zeigt. */
export type ExtensionState =
  | { kind: 'on' }
  /** An, aber eine frühere der Liste bietet dieselbe Fähigkeit an (erweiterungen/26, Entscheidung 5). */
  | { kind: 'standing-by' }
  | { kind: 'off' }
  | { kind: 'fixed' }
  | { kind: 'needs'; dependency: string }
  | { kind: 'failed'; reason: FailureReason }
  | { kind: 'untrusted' }
  | { kind: 'safe-mode' }

/** Welche Teile eine Erweiterung mitbringt (Q5, Q9): nur Dateien, Oberfläche, Oberfläche mit Node-Teil. */
type ExtensionParts = 'files' | 'renderer' | 'main'

/** Ein Text einer Erweiterung in ihren Sprachen; fehlt Deutsch, gilt Englisch (Q19). */
export interface Localized {
  en: string
  de?: string
}

/** Eine Einstellung aus dem Schema der Erweiterung (Q18). */
export type SettingField =
  | { key: string; label: Localized; kind: 'boolean'; value: boolean }
  | { key: string; label: Localized; kind: 'choice'; value: string; options: { value: string; label: Localized }[] }
  | { key: string; label: Localized; kind: 'text'; value: string }
  | { key: string; label: Localized; kind: 'number'; value: number; min?: number; max?: number }

export interface ExtensionEntry {
  id: string
  name: Localized
  /** Fehlt bei Kern-Erweiterungen: Sie haben die Version der App. */
  version?: string
  origin: ExtensionOrigin
  state: ExtensionState
  parts: ExtensionParts
  /** Kennung der Ordnerinstanz und getrennte Startzustände ihrer beiden Teile (erweiterungen/49). */
  instance?: string
  mainState?: PluginLifecycle
  rendererState?: PluginLifecycle
  /** Für die Vertrauensfrage: seit dem letzten Vertrauen neu am Ort oder geändert (Q7). */
  change?: 'new' | 'changed'
  settings?: SettingField[]
  /** Im Entwicklungsordner bei Entwicklermodus (erweiterungen/13, Q36): mit „Neu laden“. */
  development?: true
  /** Eine feste Kern-Erweiterung (architecture/130): nie mit Schalter, auch nicht, wenn ihr Start fehlschlug. */
  fixed?: true
  /** Sie greift vor Lauf oder Aufgabe in Workflows ein (architecture/136): erklärt in `intercepts`. */
  intercepts?: true
  /** Endungen ihrer Inhaltsarten, die eine frühere laufende schon zeigt (erweiterungen/24): „.count vergeben“. */
  endingsTaken?: readonly string[]
  /** Ihre Kürzel, die nicht gelten, weil der Kern oder eine frühere sie hat (erweiterungen/28), beschriftet. */
  keysTaken?: readonly string[]
  /**
   * Sie kündigt im Manifest einen eigenen Abschnitt in den Einstellungen an (`contributes.settingsSection`,
   * erweiterungen/29): Der Knopf „Einstellungen“ steht auch ohne Felder; der Abschnitt lädt beim Aufklappen.
   */
  section?: true
  /** Sie läuft nicht, aber dieses Fenster hat ihren Code geladen (erweiterungen/96): Er endet erst mit dem Neuladen. */
  codeStays?: true
}

/** Ob eine Erklärung `intercepts` eine Ebene nennt. */
export const declaresIntercepts = (intercepts: object | undefined): boolean =>
  Object.values(intercepts ?? {}).some((level) => level !== undefined)

/** Der Text in der Sprache des Fensters und die Sprache, in der er wirklich steht (für `lang`). */
export function localized(text: Localized, language: Language): { text: string; lang: Language } {
  return language === 'de' && text.de !== undefined ? { text: text.de, lang: 'de' } : { text: text.en, lang: 'en' }
}

/** Der Status als Wort aus dem Katalog (Q11, Q22, Q23, Q7), bei einem Fehlschlag mit seinem Grund. */
export function stateWord(state: ExtensionState): string {
  const { state: words, reasons } = m().extensions
  switch (state.kind) {
    case 'needs':
      return words.needs(state.dependency)
    case 'failed':
      return `${words.failed} · ${reasons[state.reason]}`
    case 'safe-mode':
      return words.safeMode
    case 'standing-by':
      return words.standingBy
    case 'on':
    case 'off':
    case 'fixed':
    case 'untrusted':
      return words[state.kind]
  }
}

/** Ob die Liste einen Schalter zeigt: feste Kernteile, nicht vertraute und im abgesicherten Start keinen. */
export const isSwitchable = (state: ExtensionState): boolean =>
  !['fixed', 'untrusted', 'safe-mode'].includes(state.kind)

/** Ob die Zeile einen Schalter zeigt: nach dem Zustand, und nie für eine feste Kern-Erweiterung. */
export const hasSwitch = (entry: Pick<ExtensionEntry, 'state' | 'fixed'>): boolean =>
  !entry.fixed && isSwitchable(entry.state)

/** Ob der Schalter an steht: auch „braucht X“ und „steht zurück“ sind eingeschaltet. */
export const isEnabled = (state: ExtensionState): boolean =>
  state.kind === 'on' || state.kind === 'needs' || state.kind === 'standing-by'

/** Ein Eintrag, der an ist und bei einer Fähigkeit hinter einer früheren steht, zeigt „steht zurück“. */
export const withStandingBy = (entry: ExtensionEntry, standingBy: ReadonlyMap<string, unknown>): ExtensionEntry =>
  entry.state.kind === 'on' && standingBy.has(entry.id) ? { ...entry, state: { kind: 'standing-by' } } : entry

/** Ein Eintrag, dessen Endungen eine frühere laufende schon belegt (`paneKindConflicts`), nennt sie (erweiterungen/24). */
export function withEndingsTaken(
  entry: ExtensionEntry,
  conflicts: ReadonlyMap<string, readonly string[]>
): ExtensionEntry {
  const taken = entry.origin === 'core' ? undefined : conflicts.get(entry.id)
  return taken ? { ...entry, endingsTaken: taken } : entry
}

/** Die Erweiterungen eines Orts, in der Reihenfolge der Liste: Schaltbare vor festen, dann nach Name. */
export function ofOrigin(entries: readonly ExtensionEntry[], origin: ExtensionOrigin): ExtensionEntry[] {
  return entries
    .filter((entry) => entry.origin === origin)
    .toSorted((a, b) => Number(a.state.kind === 'fixed') - Number(b.state.kind === 'fixed') || a.id.localeCompare(b.id))
}

/** Wie viele fehlgeschlagen sind: die ruhige Summenzeile über der Liste (Abnahme 06). */
export const failedCount = (entries: readonly ExtensionEntry[]): number =>
  entries.filter((entry) => entry.state.kind === 'failed').length

/** Die Erweiterungen eines Orts, nach denen die Vertrauensfrage fragt; je Ort eine eigene (erweiterungen/97). */
export const awaitingTrust = (entries: readonly ExtensionEntry[], origin: ExtensionPlace): ExtensionEntry[] =>
  entries.filter((entry) => entry.origin === origin && entry.state.kind === 'untrusted')

/**
 * Der Zustand nach dem Schalter: an, wartet auf eine Abhängigkeit oder aus. Im Kreis nennt er den nächsten im Kreis
 * (bei Kern-Erweiterungen scheitert ein Kreis schon beim Übersetzen).
 */
export function switchedState(switched: PluginState | undefined, name: (id: string) => string): ExtensionState {
  switch (switched?.state) {
    case 'ready':
      return { kind: 'on' }
    case 'needs':
      return { kind: 'needs', dependency: name(switched.missing[0] ?? '') }
    case 'cycle':
      return { kind: 'needs', dependency: name(switched.cycle[1] ?? '') }
    case 'off':
    case undefined:
      return { kind: 'off' }
  }
}
