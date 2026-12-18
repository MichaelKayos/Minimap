/**
 * Die Routen der API v1 für Erweiterungen (erweiterungen/09, Q21, Vertrag `src/shared/contract/extension-api.ts`):
 * für Fenster (Renderer-Teile) und den Erweiterungs-Host (Haupt-Teile) dieselben Handler. Jede Anfrage nennt ihre
 * Umgebung; eine, die kein Fenster zeigt, ist `not-open`. Die Gurte (Q6) prüft `updateRefusal` vor dem Port am Text
 * des Eintrags und `blockedTarget` am Ziel nach Links; sie sind kein Sicherheitsrand. Was Tickets und Vorlagen lesen und schreiben, baut `extensionApiParts`
 * (`./extension-api-parts.ts`) aus dem Board, damit diese Datei nur Ports und Funktionen kennt.
 */
import { relative, sep } from 'node:path'
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
import { extensionApi } from '../../../shared/contract/extension-api'
import { allowedCommand, blockedWrite, updateRefusal } from '../../../shared/extension-api/guards'
import type { Session } from '../../../shared/session'
import type { TicketChange, Ticket, TicketWriteResult } from '../../../shared/workflow/model'
import type { SessionTemplate } from '../../../shared/workflow/templates'
import { publish } from '../../page/publish'
import type { AppData } from '../../ports/app-data'
import type { Connection, WindowConnection } from '../../ports/connection'
import type { Disposable } from '../../ports/disposable'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { Logger } from '../../ports/logger'
import type { AppCommands } from '../../ports/menu-host'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Sessions } from '../../sessions'
import type { AppRouter } from '../sender'
import { extensionStore } from './extension-api-store'

/** Was die Routen der API brauchen; `extensionApiParts` baut Tickets und Vorlagen aus dem Board. */
export interface ExtensionApiParts {
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusedPage' | 'environmentPages'>
  files: EnvironmentFiles
  sessions: Pick<Sessions, 'environmentList'>
  tickets: {
    /** Die Tickets des Boards, wie die Karten sie zeigen. */
    read(environment: AbsolutePath): Promise<readonly Ticket[]>
    /** Ändert ein Ticket über `writeTicket` (`updateTicket` im Board). */
    write(environment: AbsolutePath, path: EntryPath, hash: string, change: TicketChange): Promise<TicketWriteResult>
  }
  /** Die Session-Vorlagen der Umgebung, Repository und lokal zusammengeführt. */
  templates(environment: AbsolutePath): Promise<readonly SessionTemplate[]>
  commands: Pick<AppCommands, 'run'>
  appData: AppData
  log: Logger
}

const notOpen = { reason: 'not-open' } as const

/**
 * Zeigt `entry` nach dem Auflösen der Links auf etwas, das die Gurte sperren (Q6)? Etwa `docs/cfg/settings.json`,
 * wenn `docs/cfg` ein Link auf `.claude/` ist. Geprüft wird das Ziel, in das der Port schreiben würde, relativ
 * zur Umgebung: bei einer vorhandenen Datei ihr aufgelöstes Ziel, bei einer neuen der aufgelöste Ordner mit ihrem
 * Namen. Was der Port ohnehin abweist (draußen, Ordner fehlt, Link ins Leere), zählt hier nicht. Zwischen Prüfen
 * und Schreiben kann ein Link entstehen; die Gurte sind kein Sicherheitsrand.
 */
async function blockedTarget(files: EnvironmentFiles, environment: AbsolutePath, entry: EntryPath) {
  const found = await files.resolve(environment, entry)
  const target = found.kind === 'entry' ? found.target : found.kind === 'absent' ? found.path : undefined
  return target !== undefined && blockedWrite(relative(environment, target).split(sep).join('/'))
}

/** Der Status einer Session als Wort der API; ohne festgestellten Status `unknown`. */
const statusOf = (session: Pick<Session, 'status'>) => session.status ?? 'unknown'

export function routeExtensionApi(router: AppRouter, parts: ExtensionApiParts): Disposable {
  const { registry, files, log } = parts
  const store = extensionStore(parts)
  /** Das Fenster der Umgebung, wenn eines sie zeigt. */
  const pageOf = (environment: AbsolutePath): WindowConnection | undefined =>
    registry.environmentPages().find((open) => open.environment.path === environment)?.page
  /** Das Fenster des Absenders oder, für den Host, das mit dem Fokus. */
  const windowFor = (sender: Connection): WindowConnection | null =>
    sender.kind === 'window' ? (sender as WindowConnection) : registry.focusedPage()

  return router.area(extensionApi, {
    active: (_input, sender) => {
      const window = windowFor(sender)
      const environment = window && registry.environmentOf(window)
      return environment ? { environment: environment.path } : { reason: 'none' }
    },
    readFile: async ({ environment, entry }) => (pageOf(environment) ? files.readText(environment, entry) : notOpen),
    updateFile: async ({ environment, entry, text, expect }) => {
      const refused = updateRefusal(entry, expect)
      if (refused) return { reason: refused }
      if (!pageOf(environment)) return notOpen
      if (await blockedTarget(files, environment, entry)) return { reason: 'blocked' }
      const options = expect === 'absent' ? { expect, create: true } : { expect }
      const result = await files.update(environment, entry, () => text, options)
      return 'reason' in result ? result : { version: result.version }
    },
    sessions: async ({ environment }) => {
      if (!pageOf(environment)) return notOpen
      const { sessions } = await parts.sessions.environmentList(environment)
      return {
        sessions: sessions.map((session) => ({
          id: session.id,
          status: statusOf(session),
          ...(session.title === undefined ? {} : { title: session.title })
        }))
      }
    },
    startSession: async ({ environment, template: id }) => {
      const page = pageOf(environment)
      if (!page) return notOpen
      const template = (await parts.templates(environment)).find((candidate) => candidate.id === id)
      if (!template) return { reason: 'unknown-template' }
      publish(page, extensionApi.startAsked, { template })
      return { asked: true }
    },
    tickets: async ({ environment }) =>
      pageOf(environment) ? { tickets: [...(await parts.tickets.read(environment))] } : notOpen,
    writeTicket: async ({ environment, path, hash, change }) =>
      pageOf(environment) ? parts.tickets.write(environment, path, hash, change) : notOpen,
    runCommand: ({ id }, sender) => {
      if (!allowedCommand(id)) return { reason: 'not-allowed' }
      const window = windowFor(sender)
      if (!window) return { reason: 'no-window' }
      parts.commands.run(window, id)
      return { ran: true }
    },
    settings: ({ extension, environment }) =>
      store.settings(extension, environment && pageOf(environment) && environment),
    setSetting: async (input) => {
      if (input.scope === 'app') return store.setAppSetting(input.extension, input.key, input.value)
      if (!pageOf(input.environment)) return notOpen
      return store.setFolderSetting(input.environment, input.extension, input.key, input.value)
    },
    loadData: ({ extension }) => store.loadData(extension),
    saveData: ({ extension, data }) => store.saveData(extension, data),
    log: ({ extension, level, text }) => {
      const operation = `Erweiterung ${extension}`
      if (level === 'error') log.error(operation, text)
      else log[level](operation, { text })
    }
  })
}
