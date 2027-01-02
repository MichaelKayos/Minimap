/**
 * Worauf ein Auslöser oder Warteknoten hört (architecture/129, Plan E2): je Art die Ereignisse des Katalogs mit einem
 * Filter `where` (`shared/contract/events/where.ts`). Ein Ereignis weckt, die Prüfung entscheidet: Wo eine Kurzform
 * einen Zustand meint (Ticket bereit, Stempel der Datei, HEAD), liest der Auslöser ihn danach einmal
 * (`main/workflows/triggers/`).
 *
 * | Art          | Ereignis                                              | `where`                               |
 * | ------------ | ----------------------------------------------------- | ------------------------------------- |
 * | `file`       | `files.changed`                                       | Ordner der Datei, auch `''` (alles)   |
 * | `feature`    | `files.changed`                                       | Ordner des Features, auch `''`        |
 * | `ticket`     | `ticket.created`, `ticket.moved`, `ticket.changed`    | `ticket` ist der Pfad                 |
 * | `git`        | `git.head-moved`, `git.branch-changed`                | `checkout: ''` (Hauptordner)          |
 * | `completion` | `workflow.run-ended`                                  | `outcome: 'completed'`                |
 * | `event`      | der genannte                                          | der eigene, dazu die Umgebung         |
 *
 * Jedes Ereignis mit einem Feld `environment` gilt nur für die eigene Umgebung.
 */
import * as v from 'valibot'
import { coreEventEntry, coreEventNames, type CoreEvent, type CoreEventName } from '../contract/events'
import { isExtEventName } from '../contract/events/extension'
import { matchesWhere, type WhereData } from '../contract/events/where'
import { labelKey } from '../pr-labels'
import { watchedEntry } from '../environment/watch-scope'
import { asObject } from '../util/as-object'
import { heardFrom } from './required-filter'
import { pullOriginSchema, type PullOrigin } from './pull-origin'
import type { ObservedWait, Trigger } from './triggers'

/** Ein Ereignis, das weckt, mit seinem Filter. */
interface Wake {
  readonly name: string
  readonly where: WhereData
  readonly project?: string
}

const ENVIRONMENT_FIELD = 'environment'

export function isCoreName(name: string): name is CoreEventName {
  return (coreEventNames as readonly string[]).includes(name)
}

/** Die Felder der Nutzlast des Ereignisses `name` mit ihrem Schema; eigene `ext.<id>.*` kennt nur ihre Erweiterung. */
export function payloadEntries(name: string): Record<string, unknown> {
  return isCoreName(name) ? asObject(asObject(coreEventEntry(name).payload)['entries']) : {}
}

function payloadFields(name: string): string[] {
  return Object.keys(payloadEntries(name))
}

/** Nur die Ereignisse der Workflow-Läufe bezeichnen mit run einen Eintrag im Laufjournal. */
export function carriesRun(name: string) {
  return name.startsWith('workflow.') && payloadFields(name).includes('run')
}

/** Ob ein Ereignis von einem Pull Request handelt: Seine Nutzlast nennt Nummer, Branch, Basis und Kopf. */
export function carriesPull(name: string): boolean {
  const fields = payloadFields(name)
  return ['number', 'branch', 'base', 'commit'].every((field) => fields.includes(field))
}

/** Der Pull Request eines Ereignisses (workflows/74): Nummer und Branch, nach dem Merge auch der Zielbranch, sein Commit nur auf Wunsch. */
export function pullOf(
  { name, payload }: Pick<CoreEvent, 'name' | 'payload'>,
  trigger?: Trigger
): PullOrigin | undefined {
  if (!isCoreName(name) || !carriesPull(name)) return undefined
  const { number, branch, base, commit } = asObject(payload)
  const { merged } = coreEventEntry(name)
  const exact = trigger?.kind === 'event' && trigger.pullCommit
  const pull = v.safeParse(pullOriginSchema, {
    number,
    branch,
    ...(merged && { mergedInto: base }),
    ...(exact && { commit })
  })
  return pull.success ? pull.output : undefined
}

/** Ob die Nutzlast des Ereignisses `name` die Umgebung nennt. */
function carriesEnvironment(name: string): boolean {
  return payloadFields(name).includes(ENVIRONMENT_FIELD)
}

/** Woher das Projekt die Werte eines Felds kennt: die Spalten des Boards oder die Labels der Pull Requests. */
export type ProjectValues = 'columns' | 'labels'

/** Ein Feld, nach dem ein Auslöser filtern kann. */
export interface FilterField {
  readonly name: string
  /** Die festen Wörter einer Auswahl. */
  readonly words?: readonly string[]
  readonly project?: ProjectValues
}

const PROJECT_BRANDS: ReadonlyMap<unknown, ProjectValues> = new Map([
  ['ColumnId', 'columns'],
  ['LabelName', 'labels']
])

/** Die Marken eines Schemas aus seinen Schritten. */
const brandsOf = (pipe: unknown) => (Array.isArray(pipe) ? pipe : []).map((step) => asObject(step)['name'])

/**
 * Ob das Feld `field` von `name` einen Text trägt, den irgendwer schrieb: einen Branch, sonst `text`, also ein Label oder
 * einen Wert eines eigenen Ereignisses einer Erweiterung, dessen Felder der Kern nicht kennt.
 */
export function foreignText(name: string, field: string): 'branch' | 'text' | undefined {
  if (isExtEventName(name)) return 'text'
  const brands = brandsOf(asObject(payloadEntries(name)[field])['pipe'])
  if (brands.includes('BranchName')) return 'branch'
  return brands.includes('LabelName') ? 'text' : undefined
}

/** Ein Feld, das kein Text ist (etwa ein Objekt), nimmt keinen Filter an und fehlt. */
function filterField(name: string, value: unknown): FilterField[] {
  const { type, wrapped, options, pipe } = asObject(value)
  if (type === 'optional' || type === 'exact_optional') return filterField(name, wrapped)
  if (type === 'picklist' && Array.isArray(options)) return [{ name, words: options.map(String) }]
  if (type !== 'string') return []
  const project = brandsOf(pipe)
    .map((brand) => PROJECT_BRANDS.get(brand))
    .find((source) => source)
  return [project ? { name, project } : { name }]
}

/** Die Felder, nach denen ein Auslöser auf `name` filtern kann; die Umgebung setzt er selbst. */
export const filterFields = (name: string): FilterField[] => filterFieldsOf(payloadEntries(name))

/** Dasselbe aus den Feldern einer Nutzlast mit ihrem Schema, auch denen eines eigenen Ereignisses einer Erweiterung. */
export function filterFieldsOf(entries: Readonly<Record<string, unknown>>): FilterField[] {
  return Object.entries(entries).flatMap(([field, schema]) =>
    field === ENVIRONMENT_FIELD ? [] : filterField(field, schema)
  )
}

/** Der Ordner eines Eintrags, wie `files.changed` ihn nennt; ein Eintrag der Wurzel liegt in `''`. */
function folderOf(path: string): string {
  return path.split('/').slice(0, -1).join('/')
}

function filesChanged(environment: string, path: string): Wake[] {
  const folder = folderOf(path)
  const all: Wake = { name: 'files.changed', where: { environment, folder: '' } }
  return folder ? [{ name: 'files.changed', where: { environment, folder } }, all] : [all]
}

/** Auch ein ausdrücklich gesetzter Filter darf die eigene Umgebung nur einschränken. */
function eventWakes(name: string, given: WhereData, environment: string): Wake[] {
  const own = heardFrom(name, given) ?? given
  if (name.startsWith('ext.')) return [{ name, where: own, project: environment }]
  if (!carriesEnvironment(name)) return [{ name, where: own }]
  const filter = own[ENVIRONMENT_FIELD]
  if (filter !== undefined && !matchesWhere({ environment }, { environment: filter })) return []
  return [{ name, where: { ...own, environment } }]
}

/** Worauf `trigger` in der Umgebung `environment` hört; ohne Ereignis (manuell, Zeitplan, Zeitgeber) nichts. */
export function wakesOf(trigger: Trigger | ObservedWait, environment: string): Wake[] {
  switch (trigger.kind) {
    case 'manual':
    case 'schedule':
    case 'timer':
      return []
    case 'file':
    case 'feature':
      return filesChanged(environment, trigger.path)
    case 'ticket':
      return ['ticket.created', 'ticket.moved', 'ticket.changed'].map((name) => ({
        name,
        where: { environment, ticket: trigger.path }
      }))
    case 'git':
      return ['git.head-moved', 'git.branch-changed'].map((name) => ({ name, where: { environment, checkout: '' } }))
    case 'completion':
      return [{ name: 'workflow.run-ended', where: { environment, outcome: 'completed' } }]
    case 'event':
      return [trigger.event, ...(('also' in trigger && trigger.also) || [])].flatMap((name) =>
        eventWakes(name, trigger.where ?? {}, environment)
      )
  }
}

/** Wie `matchesWhere`, nur Labels vergleicht es wie GitHub, ohne Groß- und Kleinschreibung. */
function matchesEvent(name: string, payload: unknown, where: WhereData): boolean {
  const names = filterFields(name).flatMap((field) => (field.project === 'labels' ? [field.name] : []))
  const given = { ...asObject(payload) }
  const wanted: Record<string, WhereData[string]> = { ...where }
  for (const field of names) {
    const [value, filter] = [given[field], wanted[field]]
    if (typeof value !== 'string' || filter === undefined) continue
    given[field] = labelKey(value)
    wanted[field] = typeof filter === 'string' ? labelKey(filter) : { prefix: labelKey(filter.prefix) }
  }
  return matchesWhere(given, wanted)
}

/** Ob unter `labels` noch eines ist, auf das der Auslöser hört; ohne Filter nach einem Label immer. */
export function stillLabelled(trigger: Trigger, labels: readonly string[]): boolean {
  if (trigger.kind !== 'event') return true
  const { event, where = {} } = trigger
  return filterFields(event).every(({ name, project }) => {
    const wanted = where[name]
    if (project !== 'labels' || wanted === undefined) return true
    return labels.some((label) => matchesEvent(event, { [name]: label }, { [name]: wanted }))
  })
}

/** Ob das Ereignis einen der Filter trifft. */
export function wakes(event: Pick<CoreEvent, 'name' | 'payload' | 'origin'>, list: readonly Wake[]): boolean {
  return list.some((wake) => {
    if (wake.name !== event.name) return false
    if (wake.project !== undefined) {
      const origin = event.origin
      if (origin?.version !== 1 || (origin.environment !== null && origin.environment !== wake.project)) return false
    }
    return matchesEvent(event.name, event.payload, wake.where)
  })
}

/**
 * Ob ein Auslöser einen Pfad nennt, den der Wächter der Umgebung nicht sieht: unter `.minimap/`, `.claude/`, `.git/`,
 * `node_modules/` oder tiefer als `ENVIRONMENT_DEPTH`. Er bekäme nie ein Ereignis.
 */
export function unwatchedPath(trigger: Trigger | ObservedWait): boolean {
  return (trigger.kind === 'file' || trigger.kind === 'feature') && !watchedEntry(trigger.path)
}
