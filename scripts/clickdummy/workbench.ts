/**
 * Die Steuerung eines Clickdummys (user-interface/15), die das Panel „Prototyp“ zeigt und der Clickdummy über
 * `useClickdummy()` liest. Zustand und Panel stehen im Hash und wechseln ohne Neuladen. Lastdaten und Randfälle ändern
 * die Antworten des falschen Transports, die nur beim Einhängen gelten; sie schreiben darum den Hash und laden neu,
 * ebenso System und Sprache der App (user-interface/17) und „Zurücksetzen“, das dazu localStorage und das Protokoll leert.
 */
import { reactive, ref, watch, type Ref } from 'vue'
import type { createSampleTransport } from '@tests/web/sample-data'
import type { Language } from '@src/shared/i18n'
import { readHash, writeHash, type HashView, type HostId } from './hash'
import type { WriteEntry } from './write-log'

/** Der falsche Transport mit den Beispieldaten; `answer` ersetzt eine Antwort, `emit` löst ein Ereignis aus. */
export type SampleTransport = ReturnType<typeof createSampleTransport>

/** Die eigenen Daten eines Clickdummys: ergänzt oder ersetzt Antworten der Beispieldaten mit `sample.answer`. */
export type ClickdummyData = (sample: SampleTransport) => void

/** Ein Randfall: ein Schalter im Panel, ein Teil des Hashs und, wenn nötig, eigene Daten. */
export interface EdgeCase {
  label: string
  data?: ClickdummyData
}

export interface WorkbenchOptions {
  /** Benannte Zustände mit ihrer Beschriftung im Panel; der erste gilt ohne Hash. */
  states?: Record<string, string>
  edgeCases?: Record<string, EdgeCase>
  /** Der zweite Datensatz für Last, erreichbar über `#last`; ergänzt `data`. */
  loadData?: ClickdummyData
  /** System und Sprache ohne `host=` und `lang=` im Hash; Vorgabe Linux (wie tests/web/) und Deutsch. */
  host?: HostId
  language?: Language
  /** Wie man den Clickdummy durchklickt, oben im Panel; gehört nie in die App-Fläche (Skill `ui-clickdummy`). */
  hint?: string
}

export interface Workbench {
  /** Der Zustand des Clickdummys; ein Wechsel schreibt den Hash. Ohne angemeldete Zustände leer. */
  readonly state: Ref<string>
  readonly panel: Ref<boolean>
  /** Ob die Lastdaten gelten; wechselt nur mit Neuladen. */
  readonly load: boolean
  /** Die eingeschalteten Randfälle; wechseln nur mit Neuladen. */
  readonly edgeCases: readonly string[]
  /** System und Sprache der App; wechseln nur mit Neuladen. */
  readonly host: HostId
  readonly language: Language
  /** Die Schreibzugriffe, der jüngste zuerst. */
  readonly log: readonly WriteEntry[]
  readonly options: WorkbenchOptions
  isOn(edgeCase: string): boolean
  record(entry: WriteEntry): void
  setLoad(on: boolean): void
  setEdgeCase(name: string, on: boolean): void
  setHost(host: HostId): void
  setLanguage(language: Language): void
  reset(): void
  /** Meldet die Steuerung vom Hash ab. */
  stop(): void
}

export function createWorkbench(options: WorkbenchOptions, reload: () => void = () => location.reload()): Workbench {
  const names = { states: Object.keys(options.states ?? {}), edgeCases: Object.keys(options.edgeCases ?? {}) }
  const first = readHash(location.hash, names)
  const fallback = names.states[0] ?? ''
  const state = ref(first.state ?? fallback)
  const panel = ref(first.panel)
  const log = reactive<WriteEntry[]>([])

  const view = (): HashView => ({
    state: state.value || undefined,
    edgeCases: first.edgeCases,
    load: first.load,
    panel: panel.value,
    host: first.host,
    language: first.language
  })
  const replaceHash = (hash: string): void =>
    history.replaceState(null, '', hash || location.pathname + location.search)
  const reloadWith = (next: HashView): void => {
    replaceHash(writeHash(next))
    reload()
  }
  const stopWatch = watch([state, panel], () => replaceHash(writeHash(view())), { flush: 'sync' })

  const follow = (): void => {
    const next = readHash(location.hash, names)
    const sameData =
      next.load === first.load &&
      next.host === first.host &&
      next.language === first.language &&
      next.edgeCases.join('&') === first.edgeCases.join('&')
    if (!sameData) return reload()
    state.value = next.state ?? fallback
    panel.value = next.panel
  }
  window.addEventListener('hashchange', follow)

  return {
    state,
    panel,
    load: first.load,
    edgeCases: first.edgeCases,
    host: first.host ?? options.host ?? 'linux',
    language: first.language ?? options.language ?? 'de',
    log,
    options,
    isOn: (edgeCase) => first.edgeCases.includes(edgeCase),
    record: (entry) => log.unshift(entry),
    setLoad: (on) => reloadWith({ ...view(), load: on }),
    setEdgeCase: (name, on) =>
      reloadWith({
        ...view(),
        edgeCases: names.edgeCases.filter((known) => (known === name ? on : first.edgeCases.includes(known)))
      }),
    setHost: (host) => reloadWith({ ...view(), host }),
    setLanguage: (language) => reloadWith({ ...view(), language }),
    reset: () => {
      localStorage.clear()
      log.splice(0)
      reloadWith({ state: undefined, edgeCases: [], load: first.load, panel: panel.value })
    },
    stop: () => {
      stopWatch()
      window.removeEventListener('hashchange', follow)
    }
  }
}
