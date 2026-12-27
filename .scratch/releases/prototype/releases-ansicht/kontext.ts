/** Der eine Zustand des Clickdummys für alle seine Komponenten: Planung, Texte und was gerade offen ist. */
import { computed, reactive } from 'vue'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'
import { useClickdummy } from '@clickdummy/kit'
import { cancelledRelease, epics, features, invalidRelease, loadReleases, releases } from './daten'
import { createPlanning, type Planning } from './planung'
import { textsFor, type Texts } from './texte'

export type Tab = 'scope' | 'readiness' | 'pipeline' | 'notes' | 'followUp'
export type Dialog =
  | { kind: 'diff' }
  | { kind: 'ticket'; version: string }
  | { kind: 'release' }
  | { kind: 'publish'; version: string }

interface View {
  /** Die Seite eines Releases; ohne die Planungsfläche. */
  page: string | undefined
  /** Statt der Bahnen die Liste der veröffentlichten und abgesagten Releases. */
  closed: boolean
  tab: Tab
  dialog: Dialog | undefined
  unplannedOnly: boolean
  query: string
  /** Aufgeklappte Knoten des Backlogs und Karten der Bahnen. */
  expanded: Set<string>
  menu: { entry: { kind: 'epic' | 'feature' | 'ticket'; id: string }; from?: string; x: number; y: number } | undefined
}

let planning: Planning | undefined
let view: View | undefined

export function useDraft(): { planning: Planning; view: View; t: Texts; record: (what: string, payload: unknown) => void } {
  const workbench = useClickdummy()
  if (!planning) {
    const list = workbench.isOn('leer') ? [] : workbench.load ? loadReleases() : releases()
    if (workbench.isOn('ueberfaellig') && list[0]) list[0].planned = '2026-12-18'
    if (workbench.isOn('abgesagt')) list.push(cancelledRelease())
    if (workbench.isOn('ungueltig')) list.push(invalidRelease())
    planning = createPlanning(epics, features(), list)
  }
  view ??= reactive<View>({
    page: undefined,
    closed: false,
    tab: 'scope',
    dialog: undefined,
    unplannedOnly: false,
    query: '',
    expanded: new Set(['epic:releasing-and-publishing']),
    menu: undefined
  })
  const record = (what: string, payload: unknown): void => workbench.record({ channel: `releases:${what}`, payload })
  return { planning, view, t: textsFor(currentLanguage()), record }
}

/** Das Datum in der Schreibweise der Sprache, etwa 15.01.2027. */
export function useDates(): (date: string) => string {
  const format = computed(
    () => new Intl.DateTimeFormat(currentLanguage() === 'en' ? 'en-GB' : 'de-DE', { dateStyle: 'medium' })
  )
  return (date) => format.value.format(new Date(`${date}T12:00:00`))
}
