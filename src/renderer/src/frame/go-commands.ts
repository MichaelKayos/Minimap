/**
 * Was die Einträge unter „Gehe zu“ tun, auch über ihr Kürzel aus dem Terminal.
 * Reine Entscheidung ohne Vue: `planGo` nennt den Schritt, die Ansicht führt ihn aus.
 * Titel, Kürzel und wann sie wählbar sind, stehen im Register (`go-…` in
 * `shared/app-menu-commands.ts`, technik/140).
 */
import { appMenuCommands, type GoCommand, type GoCommandId } from '../../../shared/app-menu-commands'
import type { Session } from '../../../shared/session'
import type { Edge } from './layout'

/** Was das aktive Feld tut: vergrößern, schließen, teilen oder das Nachbarfeld in Richtung `edge` aktiv machen (app-rahmen/41). */
export type PaneAction = 'maximize' | 'close' | { split: 'right' | 'bottom' } | { focus: Edge }

/** Was die Ansicht jetzt tun soll. */
type GoPlan =
  /** Ein Dialog oder die Suche liegt darüber und behält die Tastatur. */
  | { do: 'nothing' }
  | { do: 'backToGrid' }
  | { do: 'features' }
  /** Der Reiter der Seitenleiste mit dem Fokus in seinem Baum (Strg+Umschalt+E/S). */
  | { do: 'sidebarTab'; tab: 'explorer' | 'sessions' }
  /** Öffnet die Session, im Vollbild über die gemeinsame Leiste, sonst über das Raster. */
  | { do: 'openSession'; session: Session }
  /** Ein Hinweis statt einer Aktion; `notice` ist der Schlüssel in `environment.view`. */
  | { do: 'notice'; notice: 'noneNeedsYou' | 'besideNeedsContent' }
  /** Am aktiven Feld: teilen (das neue Feld ist leer und aktiv, app-rahmen/38), vergrößern und wiederherstellen (app-rahmen/42), schließen oder das Nachbarfeld wählen (app-rahmen/41). */
  | { do: 'pane'; action: PaneAction }
  /** Das aktive Feld zeigt eine Shell: Schließen schließt sie wie ihr ✕, auch ohne Teilung (terminal/43, Entscheidung 21). */
  | { do: 'closeShell' }

export interface GoState {
  /** Dialog oder Dateisuche liegt darüber (technik/137). */
  covered: boolean
  /** Der Hauptbereich zeigt eine Anordnung von Feldern. */
  hasLayout: boolean
  /** Es gibt mehr als ein Feld: Nur dann lässt sich eines vergrößern. */
  multiplePanes: boolean
  /** Das aktive Feld zeigt eine Shell (terminal/43). */
  shellPane?: boolean
  /** Die Sessions des Rasters in der Folge ihrer Kacheln. */
  sessions: Session[]
  /** Die Session, die gerade im Vordergrund ist, falls es eine gibt. */
  currentId: string | undefined
  /** Ob die Session aufgeht, sobald ihr Ort bekannt ist (`canOpen` in `session-facts.ts`). */
  canOpen: (session: Session) => boolean
}

/** Die nächste Session, die dich braucht: reihum in der Folge des Rasters. */
export function nextNeedingYou(
  sessions: Session[],
  currentId: string | undefined,
  canOpen: (session: Session) => boolean
): Session | undefined {
  const waiting = sessions.filter((session) => session.id && session.status === 'needs-you' && canOpen(session))
  const current = waiting.findIndex(({ id }) => id === currentId)
  const next = waiting[(current + 1) % Math.max(waiting.length, 1)]
  return next && next.id !== currentId ? next : undefined
}

/** Die Befehle am aktiven Feld und was sie tun; sie brauchen alle mehr als ein Feld. */
const paneActions = {
  maximize: 'maximize',
  closePane: 'close',
  paneLeft: { focus: 'left' },
  paneRight: { focus: 'right' },
  paneUp: { focus: 'top' },
  paneDown: { focus: 'bottom' }
} as const satisfies Record<string, PaneAction>

/** Die Befehle unter „Gehe zu“ aus dem Register. */
const goCommands = Object.keys(appMenuCommands)
  .filter((id): id is GoCommandId => id.startsWith('go-'))
  .map((id) => id.slice('go-'.length) as GoCommand)

/** Die Tabelle der Handler für „Gehe zu“: jeder Eintrag führt `run` mit seinem Befehl aus. */
export function goHandlers(run: (command: GoCommand) => void): { [id in GoCommandId]: () => void } {
  return Object.fromEntries(goCommands.map((command) => [`go-${command}`, () => run(command)])) as {
    [id in GoCommandId]: () => void
  }
}

type PaneCommand = keyof typeof paneActions

/**
 * Am aktiven Feld: Zeigt es eine Shell, schließt Schließen sie wie ihr ✕, auch
 * ohne Teilung (terminal/43, Entscheidung 21); sonst braucht alles mehr als ein Feld.
 */
function planPane(command: PaneCommand, state: GoState): GoPlan {
  if (command === 'closePane' && state.shellPane) return { do: 'closeShell' }
  return state.multiplePanes ? { do: 'pane', action: paneActions[command] } : { do: 'nothing' }
}

export function planGo(command: GoCommand, state: GoState): GoPlan {
  if (state.covered) return { do: 'nothing' }
  switch (command) {
    case 'backToGrid':
      return { do: 'backToGrid' }
    case 'features':
      return { do: 'features' }
    case 'explorer':
    case 'sessions':
      return { do: 'sidebarTab', tab: command }
    case 'nextNeedsYou': {
      const next = nextNeedingYou(state.sessions, state.currentId, state.canOpen)
      return next ? { do: 'openSession', session: next } : { do: 'notice', notice: 'noneNeedsYou' }
    }
    case 'splitRight':
    case 'splitDown':
      return state.hasLayout
        ? { do: 'pane', action: { split: command === 'splitRight' ? 'right' : 'bottom' } }
        : { do: 'notice', notice: 'besideNeedsContent' }
    case 'maximize':
    case 'closePane':
    case 'paneLeft':
    case 'paneRight':
    case 'paneUp':
    case 'paneDown':
      return planPane(command, state)
  }
}
