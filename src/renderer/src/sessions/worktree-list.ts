/**
 * Was der Reiter „Worktrees“ und die Worktree-Ansicht zeigen
 * (worktree-management/09, Spec „Anzeige und Verwaltung“, Runde 3): die
 * Reihenfolge der Worktrees, die Sessions eines Worktrees und welche davon im
 * Reiter stehen. Reine Funktionen.
 */
import { listed } from '../../../shared/explorer-delete'
import { worktreeRootOf, type WorktreeOwner, type WorktreeView } from '../../../shared/git/worktrees'
import type { PathPlatform } from '../../../shared/path-containment'
import type { Session } from '../../../shared/session'
import { rasterRank } from './raster-tiles'

/** So viele Sessions stehen je Worktree im Reiter; den Rest nennt „+n“. */
const PREVIEW_SESSIONS = 2

/**
 * Neueste zuerst, nach der Zeit, zu der Minimap den Worktree zuerst sah; bei
 * gleicher Zeit wie Git sie nennt. Der Zustand ändert die Reihenfolge nie, nur
 * den Abschnitt: Zusammengeführte stehen gesammelt darunter
 * („Zusammengeführt (n)“).
 */
export function worktreeSections(worktrees: readonly WorktreeView[]): {
  open: WorktreeView[]
  merged: WorktreeView[]
} {
  const ordered = worktrees.toSorted((a, b) => b.since - a.since)
  return {
    open: ordered.filter(({ state }) => state?.kind !== 'merged'),
    merged: ordered.filter(({ state }) => state?.kind === 'merged')
  }
}

/**
 * Die Sessions, die im Worktree `path` arbeiten, ohne archivierte; `null` heißt
 * Hauptordner, ohne die aus entfernten Worktrees (worktree-management/11).
 */
export function sessionsIn(sessions: readonly Session[] | undefined, path: string | null): Session[] {
  return (sessions ?? []).filter(
    (session) => !session.archived && !session.worktreeRemoved && (session.worktree ?? null) === path
  )
}

/**
 * Die Terminals im Ordner `path` wie bei `sessionsIn`: Ein Terminal gehört zum
 * innersten Worktree seines Startordners (`roots`), sonst zum Hauptordner
 * (`null`). Solange sein Ordner noch nicht bekannt ist, gilt der Worktree, in
 * dem es starten soll (`worktree`, „Im Terminal öffnen“, worktree-management/22),
 * ohne ihn der Hauptordner.
 */
export function shellsIn<T extends { folder?: string | undefined; worktree?: string | undefined }>(
  shells: readonly T[],
  path: string | null,
  roots: readonly string[],
  platform: PathPlatform
): T[] {
  return shells.filter((shell) => {
    const folder = shell.folder ?? shell.worktree
    return (folder === undefined ? null : (worktreeRootOf(folder, roots, platform) ?? null)) === path
  })
}

/**
 * Die Sessions im Reiter: höchstens zwei, die dringendste zuerst wie im Raster,
 * bei gleichem Status die zuletzt aktive. `more`: so viele stehen nur in der
 * Ansicht des Worktrees.
 */
export function sessionPreview(sessions: readonly Session[]): { shown: Session[]; more: number } {
  const ordered = sessions.toSorted(
    (a, b) => rasterRank(a.status) - rasterRank(b.status) || b.lastActivity - a.lastActivity
  )
  return listed(ordered, PREVIEW_SESSIONS)
}

/**
 * Der Besitzer, wie der Reiter ihn nennt: das Feature mit seinem Titel, beim
 * Ticket dazu die Nummer wie am Board („#12“). `undefined` ohne Besitzer (freie Session).
 */
export function ownerParts(
  owner: WorktreeOwner,
  featureTitle: (id: string) => string | undefined
): { feature: string; number?: string } | undefined {
  if (owner.kind === 'none') return undefined
  const feature = featureTitle(owner.feature) || owner.feature
  return owner.kind === 'ticket' ? { feature, number: `#${owner.number}` } : { feature }
}

/**
 * Offene Worktrees, darunter „Zusammengeführt (n)“ mit Überschrift; leere Gruppen fehlen. Für Vorleser
 * gehören die offenen direkt zum Baum, die zusammengeführten bilden eine Gruppe mit der Überschrift als
 * Namen (worktree-management/33).
 */
export function worktreeGroups(worktrees: readonly WorktreeView[], merged: (count: number) => string) {
  const sections = worktreeSections(worktrees)
  return [
    { id: 'worktrees-open', heading: '', worktrees: sections.open, aria: { role: 'none' } },
    {
      id: 'worktrees-merged',
      heading: merged(sections.merged.length),
      worktrees: sections.merged,
      aria: { role: 'group', 'aria-labelledby': 'worktrees-merged' }
    }
  ].filter((group) => group.worktrees.length)
}

/**
 * Was eine Taste an einem Eintrag tut: wandern (wie auf der Startseite), die Ansicht öffnen
 * oder das Menü (Umschalt+F10, Kontextmenü-Taste); mit Umschalt sonst nichts.
 */
export function worktreeKeyAction(key: string, shift: boolean): 'move' | 'open' | 'menu' | undefined {
  if (key === 'ContextMenu' || (key === 'F10' && shift)) return 'menu'
  if (shift) return undefined
  return key === 'Enter' ? 'open' : 'move'
}

/** Der Schritt eines Worktrees, wie er feststeht: `{}` ohne Schritt; `undefined`, solange er es nicht tut. */
type SettledStep = { id?: string; label?: string } | undefined

/** Was die Ansicht eines Worktrees zuletzt zeigte: ihren Pfad (`null`: Hauptordner) und dessen Schritt. */
export interface ShownStep {
  path: string | null | undefined
  step: SettledStep
}

/**
 * Der Schritt, wie er feststeht (worktree-management/33): Ohne lesbaren Zustand steht er
 * nicht fest, bei einem Worktree mit Ticket auch nicht, solange das Board ungelesen ist.
 */
export function settledStep(
  worktree: WorktreeView | undefined,
  boardRead: boolean,
  stepOf: (worktree: WorktreeView) => { id: string; label: string } | undefined
): SettledStep {
  if (!worktree?.state || (worktree.owner.kind === 'ticket' && !boardRead)) return undefined
  const step = stepOf(worktree)
  return step ? { id: step.id, label: step.label } : {}
}

/**
 * Ob der Wechsel des Schritts angesagt wird (worktree-management/33, WCAG 4.1.3), und was
 * als letzter Stand gilt. Still bleiben das erste Lesen, der Wechsel des Worktrees, ein
 * kurz unbekannter Schritt (der alte gilt weiter), derselbe Schritt, der nur gesperrt oder
 * wieder frei ist, und alles, solange die Ansicht verborgen ist (`hidden`, nichts wird nachgeholt).
 */
export function stepChange(
  last: ShownStep | undefined,
  { path, step }: ShownStep,
  hidden: boolean
): { last: ShownStep; announce?: { path: string; label: string | undefined } } {
  const before = last && last.path === path ? last.step : undefined
  const next = { path, step: step ?? before }
  if (!path || !step || !before || before.id === step.id || hidden) return { last: next }
  return { last: next, announce: { path, label: step.label } }
}
