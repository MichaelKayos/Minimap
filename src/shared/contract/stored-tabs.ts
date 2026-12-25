/**
 * Die gemerkten Tabs einer Umgebung (app-rahmen/95, Plan `.scratch/app-rahmen/specs/tabs.md`, Entscheidungen 7
 * und 17): alle Tabs des Fensters in ihrer Reihenfolge, der vordere, der zuletzt benutzte Workspace-Tab und je Tab
 * seine Art und was er zeigt. Ein unbenannter Workspace-Tab trägt seine Anordnung samt leerer Felder und seine Zahl
 * („Workspace 2“); ein gespeicherter die ID seines Workspace in `workspace-library.json`, die seine Anordnung merkt,
 * und daneben, was er zuletzt zeigte (`layout`): Was die Regel „ein Zuhause“ in einen anderen Tab zog, steht dort leer
 * (app-rahmen/94). Ohne sie, oder ist sie kaputt, gilt die der Bibliothek. Der Verlauf je Tab (app-rahmen/96) wird
 * nicht gemerkt.
 *
 * Steht als Eintrag der Fassung 2 je Umgebung in `layouts.json`, an der Stelle der früheren einen Anordnung
 * (`stored-layout.ts`, Fassung 1 ohne `version` im Eintrag). `rememberedTabs` liest beide: Ein alter Eintrag wird
 * ein unbenannter Workspace-Tab hinter dem Raster, wie bisher beim Start; ein kaputter Tab fällt weg, ein kaputter
 * oder unbekannter Eintrag gilt als nicht lesbar. Damit eine ältere App den neuen Eintrag ohne Absturz liest, steht
 * daneben die Anordnung eines unbenannten Workspace-Tabs in der alten Form (`legacyMirror`): Das alte Schema
 * übergeht die übrigen Felder.
 */
import * as v from 'valibot'
import type { SessionId } from '../brands'
import { isRecord } from '../util/as-object'
import { MAX_STORED_PANES, storedLayout, type StoredLayout, type StoredNode } from './stored-layout'
import { schemaOf } from './define'
import { MAX_PATH } from './values'

/** Die Fassung des Eintrags je Umgebung; Fassung 1 ist die eine Anordnung ohne `version`. */
const TABS_VERSION = 2

/** So viele Tabs merkt die App höchstens; zusammen haben sie höchstens `MAX_STORED_PANES` Felder. */
export const MAX_STORED_TABS = MAX_STORED_PANES

/**
 * Eine Seite eines losen oder festen Tabs, wie `View` in `renderer/src/frame/view-history.ts` ohne Anordnung: die
 * Art und ihre Angaben. Welche Arten es gibt, weiß nur die Oberfläche; eine unbekannte fällt dort weg.
 */
export interface StoredPage {
  kind: string
  path?: string | null
  epic?: string
  releases?: 'open' | 'closed'
  release?: string
  feature?: string
  id?: string
  definition?: string
  run?: string
  create?: true
  scope?: { kind: 'epic' | 'feature' | 'ticket' | 'session'; id: string } | { kind: 'without-ticket' }
}

type StoredTabView<Id = SessionId> = { kind: 'layout'; layout: StoredLayout<Id> } | { kind: 'page'; page: StoredPage }

/** Ein gemerkter Tab; `saved` ist ein gespeicherter Workspace-Tab, nur mit der ID seines Workspace. */
export type StoredWindowTab<Id = SessionId> =
  | { kind: 'loose' | 'kept'; view: StoredTabView<Id> }
  | { kind: 'workspace'; layout: StoredLayout<Id>; number?: number }
  | { kind: 'saved'; workspace: string; layout?: StoredLayout<Id> }

export interface StoredTabs<Id = SessionId> {
  version: typeof TABS_VERSION
  tabs: StoredWindowTab<Id>[]
  /** Der vordere Tab, als Stelle in `tabs`. */
  front: number
  /** Der zuletzt benutzte Workspace-Tab (Entscheidung 20), als Stelle in `tabs`. */
  workspace?: number
}

/** Was aus `layouts.json` gelesen wurde; `legacy`: Es war ein alter Eintrag der Fassung 1. */
export interface RememberedTabs {
  tabs: StoredTabs
  legacy?: true
}

const text = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))
const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

const page = schemaOf<StoredPage>()(
  v.object({
    kind: v.pipe(v.string(), v.regex(/^[a-zA-Z][a-zA-Z0-9.-]*$/), v.maxLength(64)),
    path: v.exactOptional(v.nullable(text)),
    epic: v.exactOptional(name),
    releases: v.exactOptional(v.picklist(['open', 'closed'])),
    release: v.exactOptional(name),
    feature: v.exactOptional(name),
    id: v.exactOptional(name),
    definition: v.exactOptional(name),
    run: v.exactOptional(name),
    create: v.exactOptional(v.literal(true)),
    scope: v.exactOptional(
      v.variant('kind', [
        v.object({ kind: v.picklist(['epic', 'feature', 'ticket', 'session']), id: text }),
        v.object({ kind: v.literal('without-ticket') })
      ])
    )
  })
)

const tabView = schemaOf<StoredTabView>()(
  v.variant('kind', [
    v.object({ kind: v.literal('layout'), layout: storedLayout }),
    v.object({ kind: v.literal('page'), page })
  ])
)

/** Ein gemerkter Tab, wie die Datei und der Vertrag ihn annehmen. */
export const storedTab = schemaOf<StoredWindowTab>()(
  v.variant('kind', [
    v.object({ kind: v.picklist(['loose', 'kept']), view: tabView }),
    v.object({
      kind: v.literal('workspace'),
      layout: storedLayout,
      number: v.exactOptional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(MAX_STORED_TABS)))
    }),
    v.object({
      kind: v.literal('saved'),
      workspace: v.pipe(v.string(), v.uuid()),
      layout: v.exactOptional(storedLayout)
    })
  ])
)

const place = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MAX_STORED_TABS - 1))

const countPanes = (node: StoredNode): number =>
  node.kind === 'pane' ? 1 : node.children.reduce((sum, child) => sum + countPanes(child), 0)

/** Die Felder eines gemerkten Tabs; ein gespeicherter zählt die, die er zuletzt zeigte. */
function storedTabPanes(tab: StoredWindowTab): number {
  const layout =
    tab.kind === 'saved' || tab.kind === 'workspace'
      ? tab.layout
      : tab.view.kind === 'layout'
        ? tab.view.layout
        : undefined
  return layout ? countPanes(layout.root) : 0
}

/** Gemerkte Tabs, wie der Vertrag sie annimmt: mindestens einer, die Stellen in der Liste, Felder in der Grenze. */
export const storedTabs = schemaOf<StoredTabs>()(
  v.pipe(
    v.object({
      version: v.literal(TABS_VERSION),
      tabs: v.pipe(v.array(storedTab), v.minLength(1), v.maxLength(MAX_STORED_TABS)),
      front: place,
      workspace: v.exactOptional(place)
    }),
    v.check(
      ({ tabs, front, workspace }) =>
        front < tabs.length &&
        (workspace === undefined || workspace < tabs.length) &&
        tabs.reduce((sum, tab) => sum + storedTabPanes(tab), 0) <= MAX_STORED_PANES
    )
  )
)

/** Ein alter Eintrag (Fassung 1): das Raster vorn, dahinter die eine Anordnung als unbenannter Workspace-Tab. */
function fromLegacy(layout: StoredLayout): StoredTabs {
  return {
    version: TABS_VERSION,
    tabs: [
      { kind: 'loose', view: { kind: 'page', page: { kind: 'grid' } } },
      { kind: 'workspace', layout }
    ],
    front: 0,
    workspace: 1
  }
}

const envelope = v.object({
  version: v.literal(TABS_VERSION),
  tabs: v.pipe(v.array(v.unknown()), v.maxLength(MAX_STORED_TABS)),
  front: place,
  workspace: v.exactOptional(place)
})

/**
 * Die Stelle `at` nach dem Wegfallen der Tabs, die `kept` (die alten Stellen der bleibenden, aufsteigend) nicht
 * enthält: sie selbst, sonst ihr rechter, sonst ihr linker Nachbar. Beim Lesen (`rememberedTabs`) und beim Merken
 * (`toStoredTabs` in `renderer/src/frame/tab-memory.ts`).
 */
export function placeAfter(kept: readonly number[], at: number): number {
  const right = kept.findIndex((old) => old >= at)
  return right >= 0 ? right : kept.length - 1
}

/** Ein Tab, der allein mehr als `MAX_STORED_PANES` Felder hat, passt nie in den Vertrag. */
export const tooLargeAlone = (tab: StoredWindowTab): boolean => storedTabPanes(tab) > MAX_STORED_PANES

/**
 * Die Stellen der Tabs, die in die Grenzen des Vertrags passen: der Reihe nach höchstens `MAX_STORED_TABS`; ein Tab,
 * mit dem die Felder zusammen über `MAX_STORED_PANES` kämen, fällt weg. Beim Lesen und beim Merken dieselbe Regel,
 * damit ein Fenster mit sehr vielen Tabs nicht den ganzen Eintrag verliert.
 */
export function fittingTabs(tabs: readonly StoredWindowTab[]): number[] {
  const kept: number[] = []
  let panes = 0
  tabs.forEach((tab, at) => {
    const more = storedTabPanes(tab)
    if (kept.length >= MAX_STORED_TABS || panes + more > MAX_STORED_PANES) return
    panes += more
    kept.push(at)
  })
  return kept
}

/** Ein gemerkter Tab; ein gespeicherter mit kaputter Anordnung bleibt ohne sie, mit der seines Workspace. */
function parsedTab(candidate: unknown) {
  const tab = v.safeParse(storedTab, candidate)
  if (tab.success || !isRecord(candidate) || candidate['kind'] !== 'saved') return tab
  const { layout: _broken, ...rest } = candidate
  return v.safeParse(storedTab, rest)
}

/**
 * Liest einen Eintrag aus `layouts.json`: Fassung 2 mit den gültigen Tabs (ein kaputter fällt weg, die Grenze der
 * Felder schneidet hinten ab), Fassung 1 als ein unbenannter Workspace-Tab. Ein kaputter oder unbekannter Eintrag und
 * einer ohne gültigen Tab ergeben `undefined`.
 */
export function rememberedTabs(raw: unknown): RememberedTabs | undefined {
  if (!isRecord(raw)) return undefined
  if (!Object.hasOwn(raw, 'version')) {
    const legacy = v.safeParse(storedLayout, raw)
    return legacy.success ? { tabs: fromLegacy(legacy.output), legacy: true } : undefined
  }
  const parsed = v.safeParse(envelope, raw)
  if (!parsed.success) return undefined
  const valid = parsed.output.tabs.flatMap((candidate, at) => {
    const tab = parsedTab(candidate)
    return tab.success ? [{ at, tab: tab.output }] : []
  })
  const fit = fittingTabs(valid.map(({ tab }) => tab)).map((index) => valid[index]!)
  const kept = fit.map(({ at }) => at)
  const tabs = fit.map(({ tab }) => tab)
  if (!tabs.length) return undefined
  const { front, workspace } = parsed.output
  const last = workspace === undefined ? -1 : kept.indexOf(workspace)
  return {
    tabs: { version: TABS_VERSION, tabs, front: placeAfter(kept, front), ...(last >= 0 && { workspace: last }) }
  }
}

/**
 * Die Anordnung, die eine ältere App aus dem Eintrag liest: die des zuletzt benutzten unbenannten Workspace-Tabs,
 * sonst des ersten. Ohne unbenannten Workspace-Tab keine; die ältere App findet dann einen nicht lesbaren Eintrag,
 * zeigt nichts und überschreibt ihn nicht.
 */
export function legacyMirror(stored: StoredTabs): StoredLayout | undefined {
  const last = stored.workspace === undefined ? undefined : stored.tabs[stored.workspace]
  const unnamed = last?.kind === 'workspace' ? last : stored.tabs.find((tab) => tab.kind === 'workspace')
  return unnamed?.kind === 'workspace' ? unnamed.layout : undefined
}
