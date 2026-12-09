/**
 * Welche Abschnitte des Feature Backlogs eingeklappt sind, je Umgebung
 * (workflow-board/49, Entscheidung 5). Wie der Reiter der Seitenleiste
 * (`sidebar-tabs.ts`) gilt es für alle Fenster und bleibt über einen Neustart,
 * in `userData/settings.json` unter `backlogCollapsed` (technik/144).
 */
import * as v from 'valibot'
import { asObject } from '../../shared/util/as-object'
import { BACKLOG_SECTIONS, type BacklogSection } from '../../shared/workflow/backlog'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'

const KEY = 'backlogCollapsed'
const sectionSchema = v.picklist(BACKLOG_SECTIONS)

/** Die Abschnitte, einmal im Zusammenbau angelegt. Sie lesen die Datei erst, wenn jemand fragt. */
export function createBacklogSections(appData: AppData, log: Pick<Logger, 'error'>) {
  let current: Record<string, BacklogSection[]> | undefined

  /** Die gemerkten Abschnitte; ungültige Einträge fallen weg. */
  function fromFile(): Record<string, BacklogSection[]> {
    const stored = Object.entries(asObject(asObject(appData.read(APP_FILES.settings))[KEY]))
    const valid = stored.flatMap(([environment, sections]): [string, BacklogSection[]][] =>
      Array.isArray(sections) ? [[environment, [...new Set(sections.filter((one) => v.is(sectionSchema, one)))]]] : []
    )
    return Object.fromEntries(valid)
  }

  /** Alle gemerkten eingeklappten Abschnitte, je Umgebung. Ohne Wahl ist es leer. */
  function backlogCollapsed(): Record<string, BacklogSection[]> {
    if (current === undefined) {
      try {
        current = fromFile()
      } catch (error) {
        log.error('backlog-sections.read', error)
        current = {}
      }
    }
    return { ...current }
  }

  /** Merkt die eingeklappten Abschnitte dieser Umgebung. Andere Umgebungen und Einstellungen bleiben. */
  function setBacklogCollapsed(environment: string, sections: readonly BacklogSection[]): void {
    const before = backlogCollapsed()
    const wanted = [...new Set(sections)]
    const old = before[environment] ?? []
    if (old.length === wanted.length && old.every((one) => wanted.includes(one))) return
    const next = { ...before, [environment]: wanted }
    current = next
    try {
      appData.setKey(APP_FILES.settings, KEY, next)
    } catch (error) {
      // Bis zum Beenden gilt die Wahl trotzdem.
      log.error('backlog-sections.write', error)
    }
  }

  return { backlogCollapsed, setBacklogCollapsed }
}

/** Die Abschnitte, wie `createBacklogSections` sie anlegt. */
export type BacklogSections = ReturnType<typeof createBacklogSections>
