/**
 * Was die Einträge unter „Gehe zu“ tun, auch über ihr Kürzel aus dem Terminal.
 * Reine Entscheidung ohne Vue: `planGo` nennt den Schritt, die Ansicht führt ihn aus.
 * Titel, Kürzel und wann sie wählbar sind, stehen im Register (`go-…` in
 * `shared/app-menu-commands.ts`, user-interface/05).
 */
import { appMenuCommands, type GoCommand, type GoCommandId } from '../../../shared/app-menu-commands'
import {
  isCoreRibbonArea,
  isRibbonArea,
  pluginRibbonArea,
  type CoreRibbonArea,
  type RibbonArea
} from '../../../shared/ribbon-areas'
import type { PluginAreaInfo } from '../../../shared/plugins/registry'
import type { Session } from '../../../shared/session'
import type { Edge } from './layout'
import { isTabCommand, tabActionOf, type TabAction } from './tab-keys'

/** Was das aktive Feld tut: vergrößern, schließen, teilen oder das Nachbarfeld in Richtung `edge` aktiv machen (app-rahmen/41). */
export type PaneAction = 'maximize' | 'close' | { split: 'right' | 'bottom' } | { focus: Edge }

/** Was ein Ribbon-Bereich unter „Gehe zu“ außer dem Wählen zeigt. */
interface AreaStep {
  /** Seine Übersichtsseite im Hauptbereich. */
  overview: boolean
  /** Der Fokus in seinen Baum oder seine Liste in der Seitenleiste. */
  focus: boolean
}

/**
 * Was „Gehe zu“ je Ribbon-Bereich zeigt (app-rahmen/65): Jeder wird im Ribbon gewählt. Nur
 * wer den Fokus in die Seitenleiste bringt, klappt sie aus (`reveal` folgt `focus` in
 * `use-ribbon-areas.ts`): Dateien bringt den Fokus in seinen Baum wie früher der Reiter
 * (Strg+Umschalt+E); Arbeitsstände und Studio zeigen Seite und Liste. Feature Backlog
 * (Strg+Umschalt+F), Workspace und Workflows zeigen nur ihre Seite und lassen die
 * Seitenleiste, wie sie ist. „Gehe zu › Sessions“ (Strg+Umschalt+S) und „Gehe zu › Worktrees“
 * stehen unten bei `FORMER_STEPS`.
 */
const AREA_STEPS: Record<CoreRibbonArea, AreaStep> = {
  workspace: { overview: true, focus: false },
  features: { overview: true, focus: false },
  workflows: { overview: true, focus: false },
  explorer: { overview: false, focus: true },
  // Arbeitsstände zeigen ihre Übersicht und die Liste (M15, Ticket 53), wie Studio.
  workContexts: { overview: true, focus: true },
  projectMap: { overview: true, focus: false }
}

/** Ein Abschnitt in der Seitenleiste eines Bereichs, der früher ein eigener Bereich war. */
export type AreaSection = 'sessions' | 'worktrees'

/** Der Schritt eines Bereichs: im Kern aus `AREA_STEPS`, bei einer Erweiterung aus ihren Daten (erweiterungen/18). */
function areaStep(area: RibbonArea, users: readonly PluginAreaInfo[] = []): AreaStep {
  if (isCoreRibbonArea(area)) return AREA_STEPS[area]
  const plugin = pluginRibbonArea(area, users)
  return { overview: plugin?.overview === true, focus: plugin?.focus === true }
}

/**
 * „Gehe zu“ eines Bereichs einer Nutzer-Erweiterung (erweiterungen/29): Ihr Befehl heißt `<id>.go-<bereich>`
 * (`command` in `users`) und kommt über das App-Menü; der Schritt steht in ihrem Manifest. Ein fremder Name, ein
 * Dialog oder die Suche darüber: nichts.
 */
export function planUserGo(command: string, users: readonly PluginAreaInfo[], covered: boolean): GoPlan {
  const area = users.find((one) => one.command === command)
  if (covered || !area) return { do: 'nothing' }
  return { do: 'area', area: area.id as RibbonArea, ...areaStep(area.id as RibbonArea, users) }
}

/**
 * Die früheren Bereiche behalten ihren Befehl. Wie früher behalten sie die Seite im Hauptbereich
 * und bringen den Fokus in ihre Liste (Entscheidung 16: Kürzel bleiben, wie sie sind).
 * „Gehe zu › Sessions“ (Strg+Umschalt+S): Der Session-Baum steht im Workspace. „Gehe zu ›
 * Worktrees“: Die Worktrees stehen als aufgeklappte Gruppe unter Arbeitsstände (M15, D46, Ticket 74).
 */
const FORMER_STEPS = {
  sessions: { area: 'workspace', overview: false, focus: true, section: 'sessions' },
  worktrees: { area: 'workContexts', overview: false, focus: true, section: 'worktrees' }
} as const

/** Was die Ansicht jetzt tun soll. */
type GoPlan =
  /** Ein Dialog oder die Suche liegt darüber und behält die Tastatur. */
  | { do: 'nothing' }
  | { do: 'backToGrid' }
  /** Ein Ribbon-Bereich wählen (app-rahmen/64, 65) und zeigen, was er unter „Gehe zu“ mitbringt. */
  | ({ do: 'area'; area: RibbonArea; section?: AreaSection } & AreaStep)
  /** Die Seite „Einstellungen“ (app-rahmen/75, Entscheidung 27). */
  | { do: 'settings' }
  /** Öffnet die Session, im Vollbild über die gemeinsame Leiste, sonst über das Raster. */
  | { do: 'openSession'; session: Session }
  /** Ein Hinweis statt einer Aktion; `notice` ist der Schlüssel in `environment.view`. */
  | { do: 'notice'; notice: 'noneNeedsYou' | 'besideNeedsContent' }
  /** Am aktiven Feld: teilen (das neue Feld ist leer und aktiv, app-rahmen/38), vergrößern und wiederherstellen (app-rahmen/42), schließen oder das Nachbarfeld wählen (app-rahmen/41). */
  | { do: 'pane'; action: PaneAction }
  /** An den Tabs (app-rahmen/98): wechseln, öffnen, schließen, verschieben. */
  | { do: 'tab'; action: TabAction }

export interface GoState {
  /** Dialog oder Dateisuche liegt darüber (user-interface/03). */
  covered: boolean
  /** Der Hauptbereich zeigt eine Anordnung von Feldern. */
  hasLayout: boolean
  /** Es gibt mehr als ein Feld: Nur dann lässt sich eines vergrößern. */
  multiplePanes: boolean
  /** Das aktive Feld lässt sich auch allein schließen (`canClosePane`): Es bleibt leer stehen. */
  closablePane?: boolean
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

/** Die Befehle am aktiven Feld und was sie tun. */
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
 * Ein Feld mit Inhalt lässt sich auch ohne Teilung schließen. Die übrigen Aktionen
 * brauchen mehr als ein Feld.
 */
function planPane(command: PaneCommand, state: GoState): GoPlan {
  const available = state.multiplePanes || (command === 'closePane' && state.closablePane)
  return available ? { do: 'pane', action: paneActions[command] } : { do: 'nothing' }
}

export function planGo(command: GoCommand, state: GoState): GoPlan {
  if (state.covered) return { do: 'nothing' }
  if (isRibbonArea(command)) return { do: 'area', area: command, ...areaStep(command) }
  // Die Tabs (app-rahmen/98) aus ihrer Tabelle, damit die Weiche schmal bleibt.
  if (isTabCommand(command)) return { do: 'tab', action: tabActionOf(command) }
  switch (command) {
    case 'sessions':
    case 'worktrees':
      return { do: 'area', ...FORMER_STEPS[command] }
    case 'backToGrid':
      return { do: 'backToGrid' }
    case 'settings':
      return { do: 'settings' }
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
