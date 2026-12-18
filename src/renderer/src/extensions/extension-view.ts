/**
 * Was die Oberfläche von einer Erweiterung kennt (erweiterungen/06, 07, Spec Q11, Q16, Q18, Q22, Q23): reine Daten und
 * Logik ohne Vue, aus dem Entwurf des Clickdummys. Die Einträge der Kern-Erweiterungen baut `./core-entries.ts`; die
 * der Nutzer-Erweiterungen `./user-entries.ts` (Lader, erweiterungen/10); die Vertrauensfrage stellt der Store
 * `extension-trust` (erweiterungen/11).
 */
import type { Language } from '../../../shared/i18n'
import type { FailureReason } from '../../../shared/plugins/failure'
import type { PluginState } from '../../../shared/plugins/order'
import { m } from '../composables/use-i18n'

/** Woher eine Erweiterung kommt (Q16): eingebaut, aus den Nutzerdaten (für alle Ordner) oder aus `.minimap/extensions/`. */
export const EXTENSION_ORIGINS = ['core', 'user', 'folder'] as const
export type ExtensionOrigin = (typeof EXTENSION_ORIGINS)[number]

/** Der Zustand, den die Liste als Wort zeigt. */
export type ExtensionState =
  | { kind: 'on' }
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
  /** Für die Vertrauensfrage: neu im Ordner oder seit dem letzten Vertrauen geändert (Q7). */
  change?: 'new' | 'changed'
  settings?: SettingField[]
  /** Im Entwicklungsordner bei Entwicklermodus (erweiterungen/13, Q36): mit „Neu laden“. */
  development?: true
}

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
    case 'fixed':
    case 'on':
      return words.on
    case 'off':
    case 'untrusted':
      return words[state.kind]
  }
}

/** Ob die Liste einen Schalter zeigt: feste Kernteile, nicht vertraute und im abgesicherten Start keinen. */
export const isSwitchable = (state: ExtensionState): boolean =>
  !['fixed', 'untrusted', 'safe-mode'].includes(state.kind)

/** Ob der Schalter an steht: auch „braucht X“ ist eingeschaltet, nur nicht gestartet. */
export const isEnabled = (state: ExtensionState): boolean => state.kind === 'on' || state.kind === 'needs'

/** Die Erweiterungen eines Orts, in der Reihenfolge der Liste: Schaltbare vor festen, dann nach Name. */
export function ofOrigin(entries: readonly ExtensionEntry[], origin: ExtensionOrigin): ExtensionEntry[] {
  return entries
    .filter((entry) => entry.origin === origin)
    .toSorted((a, b) => Number(a.state.kind === 'fixed') - Number(b.state.kind === 'fixed') || a.id.localeCompare(b.id))
}

/** Wie viele fehlgeschlagen sind: die ruhige Summenzeile über der Liste (Abnahme 06). */
export const failedCount = (entries: readonly ExtensionEntry[]): number =>
  entries.filter((entry) => entry.state.kind === 'failed').length

/** Die Erweiterungen, nach denen die Vertrauensfrage fragt. */
export const awaitingTrust = (entries: readonly ExtensionEntry[]): ExtensionEntry[] =>
  entries.filter((entry) => entry.origin === 'folder' && entry.state.kind === 'untrusted')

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
