/**
 * Die Quelle „Aktionen“ (suche/02, Q3): Die Suche ist auch Befehlspalette. Die
 * Befehle kommen aus dem Register, mit Titel und Kürzel; gesperrte und solche, die
 * hier nichts bedeuten, stehen nicht da. Ein Befehl des Menüs läuft über den
 * Hauptprozess (`app.runCommand`) wie aus Menü und Kürzel, einer der Oberfläche
 * über seinen Handler.
 */
import {
  appMenuCommands,
  runnableCommandIds,
  type AppMenuCommandId,
  type AppMenuState,
  type RunnableCommandId
} from '../../../../shared/app-menu-commands'
import { keyLabel } from '../../../../shared/command-keys'
import { menuEntries, uiCommands, type UiCommandId } from '../../../../shared/commands'
import type { Messages } from '../../../../shared/i18n'
import { corePlugins } from '../../../../shared/plugins'
import { iconsOf } from '../../../../shared/plugins/registry'
import { queryPieces } from '../../explorer/fuzzy'
import type { SearchIcon } from '../../../../shared/search-icon'
import type { SearchHit, SearchSource } from '../app-search'
import { rankByMatch } from '../match'

/** Der Stand, nach dem Befehle frei sind; erst beim Suchen gelesen. */
export interface ActionState {
  messages: Messages
  /** Wie das Menü des Fensters den Stand sieht; danach sind Befehle frei oder gesperrt. */
  state: AppMenuState
  /** Ob im aktiven Feld eine Datei offen ist; sonst tut „Speichern“ nichts. */
  fileOpen: boolean
  /** Die Befehle der Oberfläche, die sich von hier starten lassen, mit ihrem Handler. */
  ui: Partial<Record<UiCommandId, () => void>>
  /** Die Befehle der Erweiterungen, die gerade nicht laufen (`stoppedCommands`, erweiterungen/07). */
  stopped?: ReadonlySet<string>
  /** Befehle und Seiten der Nutzer-Erweiterungen, die laufen (erweiterungen/10), mit Titel aus ihrem Katalog. */
  extensions?: readonly { id: string; title: string; run(): void }[]
}

interface ActionSourceInput {
  /**
   * Der Stand jetzt. Gelesen bei jeder Suche, nicht beim Anlegen: Eine Änderung
   * (Claude Code geprüft, eine Datei offen) beginnt die offene Suche nicht neu.
   */
  read(): ActionState
  /** Führt einen Befehl des Menüs aus; in der App über den Hauptprozess (`stores/app-commands.ts`). */
  run(id: RunnableCommandId): void
}

/** „Datei suchen …“ ist die Suche selbst. Sprache und Häkchen nimmt `app.runCommand` nicht (`isRunnable`). */
const NOT_HERE: ReadonlySet<AppMenuCommandId> = new Set(['file-search'])

/** „Speichern“ nur mit offener Datei, „Startseite“ nur außerhalb von ihr (Klickdummy), keine abgeschaltete Erweiterung. */
function meaningful(id: AppMenuCommandId, { state, fileOpen, stopped }: ActionState): boolean {
  if (stopped?.has(id)) return false
  if (id === 'save') return fileOpen
  if (id === 'start-page') return state.inEnvironment
  return true
}

/** Ohne Eingabe oben unter „Alle“ (Q4). */
const QUICK: readonly string[] = ['new-session', 'new-terminal', 'open-folder', 'go-features']
/** Dasselbe auf der Startseite: nur „Ordner öffnen …“, der Rest unter „Aktionen“ (suche/02, Entscheidung 2026-12-13). */
const START_QUICK: readonly string[] = ['open-folder']

const ICONS: Partial<Record<AppMenuCommandId | UiCommandId, SearchIcon>> = {
  // Die Symbole der Befehle der Kern-Erweiterungen (erweiterungen/03).
  ...iconsOf(corePlugins),
  'new-session': 'plus',
  'new-session-dialog': 'plus',
  'new-terminal': 'terminalPlus',
  'open-folder': 'folder',
  'project-setup': 'settings',
  save: 'save',
  'start-page': 'history',
  'sidebar-toggle': 'panel',
  'zoom-reset': 'settings',
  'zoom-in': 'settings',
  'zoom-out': 'settings',
  'go-backToGrid': 'cards',
  'go-features': 'board',
  'go-explorer': 'folder',
  'go-sessions': 'app',
  'go-workspace': 'layers',
  'go-workflows': 'play',
  'go-workContexts': 'layers',
  'go-worktrees': 'branch',
  'go-projectMap': 'cards',
  'go-settings': 'settings',
  'go-splitRight': 'panel',
  'go-splitDown': 'panel',
  'go-maximize': 'panel',
  'go-closePane': 'close',
  'go-newTab': 'plus',
  'go-closeTab': 'close',
  about: 'app',
  'log-folder': 'folder',
  'restart-without-extensions': 'play',
  'diagnostics-start': 'play',
  'diagnostics-stop': 'stop',
  'diagnostics-folder': 'folder',
  'diagnostics-crash-folder': 'folder',
  'diagnostics-devtools': 'code',
  'workspace-switcher': 'cards',
  // Kein Symbol einer Tastatur im Satz: die Übersicht als Liste.
  'key-overview': 'list'
}

interface Action {
  id: string
  title: string
  keys: string | undefined
  run(): void
}

const isRunnable = (id: string): id is RunnableCommandId => (runnableCommandIds as readonly string[]).includes(id)

function actionsOf(input: ActionState, run: ActionSourceInput['run']): Action[] {
  const { messages, state, ui } = input
  const menu = menuEntries(appMenuCommands, messages, state, state.host).flatMap(({ id, enabled, label, keys }) =>
    enabled && !NOT_HERE.has(id) && isRunnable(id) && meaningful(id, input)
      ? [{ id, title: label, keys, run: () => run(id) }]
      : []
  )
  const own = (Object.keys(ui) as UiCommandId[]).flatMap((id) => {
    const handler = ui[id]
    if (!handler) return []
    const entry = menuEntries({ [id]: uiCommands[id] }, messages, undefined, state.host)[0]
    return entry ? [{ id, title: entry.label, keys: entry.keys, run: handler }] : []
  })
  const extensions = (input.extensions ?? []).map(({ id, title, run: start }) => ({
    id,
    title,
    keys: undefined,
    run: start
  }))
  return [...menu, ...own, ...extensions]
}

export function actionSource(input: ActionSourceInput): Omit<SearchSource, 'search'> & {
  search(query: string, signal?: AbortSignal): SearchHit[]
  quick(): SearchHit[]
} {
  const actions = (): { list: Action[]; state: ActionState } => {
    const state = input.read()
    return { list: actionsOf(state, input.run), state }
  }
  const hitOf = (action: Action, parts: SearchHit['parts']): SearchHit => ({
    id: action.id,
    source: 'actions',
    parts,
    icon: ICONS[action.id as AppMenuCommandId] ?? 'arrow',
    keys: action.keys && keyLabel(action.keys)
  })
  const plain = (action: Action): SearchHit => hitOf(action, [{ text: action.title, match: false }])
  return {
    id: 'actions',
    search: (query) =>
      rankByMatch(actions().list, ({ title }) => title, queryPieces(query)).map(({ item, match }) =>
        hitOf(item, match.parts)
      ),
    open: (hit) =>
      actions()
        .list.find(({ id }) => id === hit.id)
        ?.run(),
    quick: () => {
      const { list, state } = actions()
      const quick = state.state.inEnvironment ? QUICK : START_QUICK
      return list.filter(({ id }) => quick.includes(id)).map(plain)
    }
  }
}
