/**
 * Wie der Nutzer Boards sieht: „Nur offene“ und Board oder Liste, dazu die
 * letzte Wahl „Danach gleich eine Session starten“ in „Neues Ticket“ und
 * „Neuer Bug“ (workflow-board/39). Gilt für alle Boards und Fenster und bleibt
 * über einen Neustart, in `settings.json`.
 */
import { workflow } from '../../shared/contract/workflow'
import type { BoardPreferences } from '../../shared/workflow/model'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Broadcast } from '../page/publish'
import type { Logger } from '../ports/logger'

const KEYS = {
  openOnly: 'workflowOpenOnly',
  layout: 'workflowLayout',
  ticketSession: 'workflowTicketSession',
  bugSession: 'workflowBugSession'
} as const

/** Die Wahl, einmal im Zusammenbau angelegt. Sie liest die Datei erst, wenn jemand fragt. */
export function createBoardPreferences({
  appData,
  broadcast,
  log
}: {
  appData: AppData
  broadcast: Broadcast
  log: Pick<Logger, 'error'>
}) {
  let current: BoardPreferences | undefined

  function boardPreferences(): BoardPreferences {
    if (!current) {
      let stored: Record<string, unknown> = {}
      try {
        stored = asObject(appData.read(APP_FILES.settings))
      } catch (error) {
        log.error('workflow.preferences.read', error)
      }
      const choice = (value: unknown): boolean | undefined => (typeof value === 'boolean' ? value : undefined)
      current = {
        openOnly: stored[KEYS.openOnly] === true,
        layout: stored[KEYS.layout] === 'list' ? 'list' : 'board',
        ticketSession: choice(stored[KEYS.ticketSession]),
        bugSession: choice(stored[KEYS.bugSession])
      }
    }
    return current
  }

  /** Merkt sich die Wahl und sagt es allen Fenstern. */
  function setBoardPreferences(change: { [K in keyof BoardPreferences]?: BoardPreferences[K] | undefined }): void {
    const before = boardPreferences()
    const next: BoardPreferences = {
      openOnly: change.openOnly ?? before.openOnly,
      layout: change.layout ?? before.layout,
      ticketSession: change.ticketSession ?? before.ticketSession,
      bugSession: change.bugSession ?? before.bugSession
    }
    const keys = Object.keys(KEYS) as (keyof typeof KEYS)[]
    if (keys.every((key) => next[key] === before[key])) return
    current = next
    try {
      // Ein Schreibvorgang für alle vier. Andere Einstellungen in der Datei bleiben.
      // Eine Wahl, die es noch nicht gibt, kommt nicht in die Datei.
      appData.update(APP_FILES.settings, (stored) => {
        const file = asObject(stored)
        for (const key of keys) if (next[key] !== undefined) file[KEYS[key]] = next[key]
        return file
      })
    } catch (error) {
      // Bis zum Beenden gilt die Wahl trotzdem.
      log.error('workflow.preferences.write', error)
    }
    broadcast(workflow.preferencesChanged, next)
  }

  return { boardPreferences, setBoardPreferences }
}

/** Die Wahl, wie `createBoardPreferences` sie anlegt. */
export type BoardPreferencesStore = ReturnType<typeof createBoardPreferences>
