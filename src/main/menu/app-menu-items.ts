/**
 * Was `menu.ts` an den Einträgen des App-Menüs nachschaltet, abgeleitet aus dem
 * Befehls-Register (`shared/app-menu-commands.ts`, user-interface/05). Die Kennungen
 * sind die `id` der Einträge; der Port `MenuHost` schaltet sie danach.
 */
import { appMenuCommands, type AppMenuCommandId, type AppMenuState } from '../../shared/app-menu-commands'
import type { Command } from '../../shared/commands'
import { corePlugins } from '../../shared/plugins'
import { stoppedCommands } from '../../shared/plugins/registry'

/** „Ansicht → Seitenleiste“: Häkchen heißt „Seitenleiste ist zu sehen“ (app-rahmen/31). */
export const SIDEBAR_MENU_ID: AppMenuCommandId = 'sidebar-toggle'
/** „Datei → Automatisch speichern“: Häkchen heißt `autoSave` an (app-rahmen/75). */
export const AUTO_SAVE_MENU_ID: AppMenuCommandId = 'auto-save'

const ready: AppMenuState = { host: 'linux', inEnvironment: true, claudeReady: true, recording: false }
const commandOf = (id: AppMenuCommandId): Command<AppMenuState> => appMenuCommands[id]
const enabledIn = (id: AppMenuCommandId, state: AppMenuState): boolean => commandOf(id).enabled?.(state) ?? true
const appMenuIds = Object.keys(appMenuCommands) as AppMenuCommandId[]
/** Was nur geht, solange der Zustand `change` nicht gilt; aus dem Register abgeleitet. */
const offWhen = (change: Partial<AppMenuState>): readonly AppMenuCommandId[] =>
  appMenuIds.filter((id) => enabledIn(id, ready) && !enabledIn(id, { ...ready, ...change }))

/** Was eine neue Session startet: aus, bis Claude Code bereit ist (app-rahmen/32). */
export const NEEDS_CLAUDE: readonly string[] = offWhen({ claudeReady: false })

/**
 * Die Einträge, die nur im Fenster einer Umgebung etwas tun können. Im Fenster
 * der Startseite sind sie aus (U14).
 */
export const ENVIRONMENT_ONLY: readonly string[] = offWhen({ inEnvironment: false })

/** Die Befehle der Kern-Erweiterungen: aus, solange ihre Erweiterung nicht läuft (erweiterungen/07, Q11). */
export const PLUGIN_COMMANDS: readonly string[] = [
  ...stoppedCommands(
    corePlugins,
    corePlugins.map(({ id }) => id)
  )
]
