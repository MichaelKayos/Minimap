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
import { coreEventEntry, coreEventNames, type CoreEvent, type CoreEventName } from '../contract/events'
import { matchesWhere, type WhereData } from '../contract/events/where'
import { watchedEntry } from '../environment/watch-scope'
import type { ObservedWait, Trigger } from './triggers'

/** Ein Ereignis, das weckt, mit seinem Filter. */
interface Wake {
  readonly name: string
  readonly where: WhereData
  readonly project?: string
}

const ENVIRONMENT_FIELD = 'environment'

function isCoreName(name: string): name is CoreEventName {
  return (coreEventNames as readonly string[]).includes(name)
}

/** Die Felder der Nutzlast des Ereignisses `name`; eigene `ext.<id>.*` kennt nur ihre Erweiterung. */
function payloadFields(name: string): string[] {
  if (!isCoreName(name)) return []
  return Object.keys((coreEventEntry(name).payload as unknown as { entries?: Record<string, unknown> }).entries ?? {})
}

/** Nur die Ereignisse der Workflow-Läufe bezeichnen mit run einen Eintrag im Laufjournal. */
export function carriesRun(name: string) {
  return name.startsWith('workflow.') && payloadFields(name).includes('run')
}

/** Ob die Nutzlast des Ereignisses `name` die Umgebung nennt. */
function carriesEnvironment(name: string): boolean {
  return payloadFields(name).includes(ENVIRONMENT_FIELD)
}

/** Die Felder, nach denen ein Auslöser auf `name` filtern kann; die Umgebung setzt er selbst. */
export function filterFields(name: string): string[] {
  return payloadFields(name).filter((field) => field !== ENVIRONMENT_FIELD)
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
function eventWakes(name: string, own: WhereData, environment: string): Wake[] {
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
      return eventWakes(trigger.event, trigger.where ?? {}, environment)
  }
}

/** Ob das Ereignis einen der Filter trifft. */
export function wakes(event: Pick<CoreEvent, 'name' | 'payload' | 'origin'>, list: readonly Wake[]): boolean {
  return list.some((wake) => {
    if (wake.name !== event.name) return false
    if (wake.project !== undefined) {
      const origin = event.origin
      if (origin?.version !== 1 || (origin.environment !== null && origin.environment !== wake.project)) return false
    }
    return matchesWhere(event.payload, wake.where)
  })
}

/**
 * Ob ein Auslöser einen Pfad nennt, den der Wächter der Umgebung nicht sieht: unter `.minimap/`, `.claude/`, `.git/`,
 * `node_modules/` oder tiefer als `ENVIRONMENT_DEPTH`. Er bekäme nie ein Ereignis.
 */
export function unwatchedPath(trigger: Trigger | ObservedWait): boolean {
  return (trigger.kind === 'file' || trigger.kind === 'feature') && !watchedEntry(trigger.path)
}
