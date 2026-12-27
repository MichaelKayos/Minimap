/**
 * Wie „Aufräumen“ und „Worktree entfernen …“ in Reiter, Menü ⋯ und Kopf der
 * Worktree-Ansicht dastehen (worktree-management/18, Spec Q38, Q39): als
 * Aktion, gesperrt mit dem Wort, warum („Aufräumen · 1 Session läuft“), oder gar
 * nicht; bei „zusammengeführt“ neben der Basis statt „Aufräumen“ „Worktree
 * entfernen …“. Dazu, was davon der eine Schritt ist und was Werkzeug (worktree-management/28).
 * Die Regeln stehen in `src/shared/git/`; hier nur, was die Oberfläche zeigt.
 * Reine Funktionen.
 */
import type { TicketProgress } from '../../../shared/git/worktree-preselect'
import {
  heldBy,
  worktreeOffers,
  worktreeStep,
  type Held,
  type WorktreeOffers,
  type WorktreeStepId
} from '../../../shared/git/worktree-step'
import type { WorktreeView } from '../../../shared/git/worktrees'
import { menuEntries, type MenuEntry } from '../../../shared/commands'
import {
  mainFolderCommands,
  worktreeMenuCommands,
  type WorktreeMenuCommandId,
  type WorktreeMenuState
} from '../../../shared/worktree-menu-commands'
import type { Messages } from '../../../shared/i18n'
import type { Session } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { sessionsIn } from './worktree-list'

/** Was sperrt, als Wort in der Sprache der App; leer, wenn nichts sperrt. */
export function heldWord({ sessions, terminals, lockedByOther }: Held): string {
  const words = m().sidebar.worktreeList.held
  return [
    sessions ? words.sessions(sessions) : '',
    terminals ? words.terminals(terminals) : '',
    lockedByOther ? m().environment.worktree.states.lockedElsewhere : ''
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Was den Eintrag `id` sperrt, als Wort; leer, wenn er nicht gesperrt ist. Die
 * eine Regel „gesperrt → Name mit Wort“ für Menü ⋯, Reiter und Kopf der Ansicht.
 */
export function heldOf(id: string, offers: WorktreeOffers): string {
  const held = heldBy(id, offers)
  return held ? heldWord(held) : ''
}

/**
 * Die Einträge des Menüs ⋯ mit dem Wort, warum „Aufräumen“, „Worktree
 * entfernen …“ oder „Vorbereiten“ gesperrt ist: „Aufräumen · 1 Session läuft“
 * (Q38). Nie stumm gesperrt, und kein Tooltip.
 */
export function heldLabels<Id extends string>(entries: MenuEntry<Id>[], offers: WorktreeOffers): MenuEntry<Id>[] {
  return entries.map((entry) => {
    const held = heldOf(entry.id, offers)
    return held ? { ...entry, label: `${entry.label} · ${held}` } : entry
  })
}

/** Was das Menü ⋯ und der Kopf der Ansicht über einen Worktree wissen, aus seinen Angeboten. */
export function worktreeMenuState(
  worktree: Pick<WorktreeView, 'state' | 'lockedByOther'>,
  offers: WorktreeOffers,
  features: WorktreeMenuState['offers'],
  host: WorktreeMenuState['host']
): WorktreeMenuState {
  const missing = worktree.state?.kind === 'missing'
  return {
    host,
    missing,
    merged: worktree.state?.kind === 'merged',
    cleanable: offers.cleanUp === 'offered',
    cleanUpHeld: offers.cleanUp === 'blocked',
    removable: missing && !worktree.lockedByOther,
    folderRemovable: offers.remove === 'offered',
    removeHeld: offers.remove === 'blocked',
    unprepared: offers.prepare !== 'none',
    preparable: offers.prepare === 'offered',
    offers: features
  }
}

/** Die Einträge eines Worktrees, aufgeteilt in den einen Schritt und alles andere. */
export interface WorktreeActions {
  /** Alle Einträge in der Folge des Menüs ⋯: der Schritt zuerst, dann die des Registers. */
  entries: MenuEntry<WorktreeMenuCommandId>[]
  /** Der Schritt mit seinem Namen, gesperrt mit dem Wort, warum; fehlt er, ist nichts hervorgehoben (Q45). */
  step: MenuEntry<WorktreeMenuCommandId> | undefined
  /** Die Werkzeuge neben dem Schritt: alle anderen Einträge. */
  tools: MenuEntry<WorktreeMenuCommandId>[]
}

/**
 * Der Schritt als erster Eintrag (worktree-management/32), darunter ein Strich und
 * der Rest wie im Register. Der Strich vor dem Schritt geht auf den Eintrag über,
 * der ihm folgte; sonst verlöre dessen Abschnitt seinen.
 */
function stepFirst(
  entries: MenuEntry<WorktreeMenuCommandId>[],
  step: MenuEntry<WorktreeMenuCommandId> | undefined
): MenuEntry<WorktreeMenuCommandId>[] {
  if (!step) return entries
  const at = entries.indexOf(step)
  const rest = entries.toSpliced(at, 1).map((entry, index) => {
    const inherited = index === at && step.separated
    return { ...entry, separated: index === 0 || entry.separated || inherited }
  })
  return [{ ...step, separated: false }, ...rest]
}

/**
 * Teilt die Einträge des Menüs ⋯ (`heldLabels`) in Schritt und Werkzeuge
 * (worktree-management/28). Was zum Zustand nicht passt, fehlt schon im Register.
 */
export function splitStep(
  entries: MenuEntry<WorktreeMenuCommandId>[],
  step: WorktreeStepId | undefined
): WorktreeActions {
  const first = entries.find(({ id }) => id === step)
  return {
    entries: stepFirst(entries, first),
    step: first,
    tools: entries.filter(({ id }) => id !== step)
  }
}

/** Woraus Menü ⋯ und Kopf der Ansicht entstehen; die Hülle reicht Stores und `api.host` als Werte herein. */
export interface WorktreeMenuSources {
  messages: Messages
  host: WorktreeMenuState['host']
  /** Was die App an Worktrees überhaupt anbietet (`useWorktreesStore().offers`). */
  features: WorktreeMenuState['offers']
}

/** Was an einem Worktree hängt: die Sessions im Raster, seine offenen Terminals und das Ticket im Board. */
interface WorktreeHolders {
  inRaster: readonly Session[] | undefined
  openShells: number
  progress: TicketProgress | undefined
}

/**
 * Die Einträge eines Worktrees für Kopf der Ansicht und Menü ⋯ (worktree-management/18, 28):
 * aus dem Register, mit dem Wort, warum einer gesperrt ist, aufgeteilt in den einen Schritt
 * und die Werkzeuge.
 */
export function worktreeActions(
  worktree: WorktreeView,
  holders: WorktreeHolders,
  sources: WorktreeMenuSources
): WorktreeActions {
  const offers = worktreeOffers(worktree, sessionsIn(holders.inRaster, worktree.path), holders.openShells)
  const state = worktreeMenuState(worktree, offers, sources.features, sources.host)
  const entries = heldLabels(menuEntries(worktreeMenuCommands, sources.messages, state, sources.host), offers)
  return splitStep(entries, worktreeStep(worktree, offers, holders.progress))
}

/** Beim Hauptordner nur die Werkzeuge (worktree-management/31): kein Schritt, nichts zum Aufräumen. */
export function mainFolderTools({ messages, host, features }: WorktreeMenuSources): WorktreeActions['tools'] {
  const state = { missing: false, merged: false, cleanable: false, removable: false, host, offers: features }
  return menuEntries(mainFolderCommands, messages, state, host)
}
