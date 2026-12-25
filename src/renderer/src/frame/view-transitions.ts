import type { PaneId } from '../../../shared/pane'
import type { LeaveDecision } from '../explorer/edit-guard'
import type { Layout } from './layout'
import { leavingOf } from './content-queries'
import { advance, heldLayoutsOf, viewOf, workspaceFrame, type Frame, type NavigationStep, type Step } from './main-view'
import type { View } from './view-history'

interface NavigationHost {
  frameNow(): Frame
  /** `workspace`: Ein Workspace kam in seinen Tab, ein Eintrag in dessen Verlauf, auch wenn die Tabs gleich blieben. */
  commit(after: Frame, workspace?: boolean, edited?: boolean): void
  restored(): void
  moved(): void
  guards: {
    confirmPage?(next: View): Promise<boolean> | undefined
    /** Könnte eine Seite beim Verlassen fragen oder sichern? */
    pageGuarded?(): boolean
    hasUnsaved(panes: readonly PaneId[]): boolean
    confirm(panes: readonly PaneId[]): Promise<boolean>
    prepare(panes: readonly PaneId[], current: () => boolean): Promise<LeaveDecision[] | undefined>
  }
}

/**
 * Ein Wechsel ohne den Nutzer (ein Agent zeigt etwas, agenten-zugriff/10): Er fragt nie und sichert nie. Müsste er das,
 * oder darf `mayShow` die Ansicht nicht, bleibt alles, und `refused` sagt es, statt dass es wie ein Fehlschlag aussieht.
 */
interface QuietSwitch {
  /** Darf die Ansicht `next` jetzt von selbst nach vorn? Gefragt unmittelbar vor dem Wechsel. */
  mayShow(next: View): boolean
  refused(): void
}

/** Wie ein Wechsel geschieht, soweit es seinen Aufrufer angeht. */
export interface NavigateHow {
  /** Gilt der Wunsch noch? Gefragt unmittelbar vor dem Wechsel. */
  valid?: () => boolean
  /** Läuft, sobald der neue Stand steht: ohne Rückfrage noch vor dem Ende des Aufrufs. */
  onCommit?: () => void
  quiet?: QuietSwitch
}

type TransitionHow = NavigateHow & { ask?: boolean }

function exactRestore(step: Step): boolean {
  return step.type === 'restore' && step.view.kind === 'open' && !!step.view.restoreShares
}

interface WorkspaceSwitch {
  /** Der Entwurf, zu dem der Workspace-Tab danach gehört (app-rahmen/93). */
  workspaceId?: string
  valid?: () => boolean
  onCommit?: () => void
}

/**
 * Die Felder, die ein Plan verlassen: deren Inhalt danach in keinem Tab des Fensters mehr steht, montiert oder nicht,
 * etwa beim Schließen eines Tabs (app-rahmen/93). Ein Wechsel des Tabs verlässt nichts und fragt nie (Entscheidung 21):
 * Ein Feld, das dabei abgehängt wird, behält seinen Entwurf (`editing.park`).
 */
function leavingPlan(before: Frame, planned: Frame): PaneId[] {
  return leavingOf(heldLayoutsOf(before), heldLayoutsOf(planned))
}

function sameFrame(a: Frame, b: Frame): boolean {
  return a.tabs === b.tabs && a.maximized === b.maximized && a.paneCount === b.paneCount
}

/**
 * Fragt für Felder, die gehen, wie beim Schließen einer geänderten Datei (Speichern, Verwerfen, Abbrechen) und führt
 * die Antworten aus, sobald alle feststehen; `false`: abgebrochen, ein Speichern scheiterte oder `current` gilt nicht
 * mehr. Auch vor dem Abschalten einer Erweiterung, deren Felder dann schließen (erweiterungen/08).
 */
export async function finishPanes(
  guards: Pick<NavigationHost['guards'], 'prepare'>,
  leaving: readonly PaneId[],
  current: () => boolean
): Promise<boolean> {
  const decisions = await guards.prepare(leaving, current)
  if (!decisions) return false
  for (const decision of decisions) {
    if (!current() || (decision.save && !(await decision.save()))) return false
  }
  if (!current()) return false
  for (const decision of decisions) decision.finish?.()
  return true
}

/** Plant zusammengehörige Schritte und bestätigt Abgänge, bevor der Store den neuen Stand übernimmt. */
export function createViewTransitions({ frameNow, commit, guards, restored, moved }: NavigationHost) {
  /**
   * Der eine Weg, die Ansicht zu ändern. Mehrere Schritte gelten als ein
   * Wechsel: Der Verlauf sieht nur das Ergebnis, etwa „zurück zum Raster, dann
   * das Board“. Geht dabei ein Feld mit ungespeicherten Änderungen (Datei oder
   * Canvas), fragt erst sein Wächter; mit „Abbrechen“ bleibt alles (`false`).
   * Sonst wirkt der Wechsel sofort, noch vor dem Ende des Aufrufs.
   * `ask: false` für Wege, die von selbst geschehen (gelöschte Datei, beendete
   * Session, `/clear`): Sie fragen nicht. Mit `quiet` fragt er auch nicht, bleibt aber, wo er fragen müsste.
   */
  function navigate(steps: NavigationStep | readonly NavigationStep[], how: TransitionHow = {}): Promise<boolean> {
    return navigateWithIntent(steps, how, how.ask !== false)
  }

  /** Ginge der Plan ohne Rückfrage und ohne Sichern? Die Wächter selbst laufen dabei nicht. */
  function staysQuiet(before: Frame, planned: Frame, quiet: QuietSwitch): boolean {
    return !guards.pageGuarded?.() && !guards.hasUnsaved(leavingPlan(before, planned)) && quiet.mayShow(viewOf(planned))
  }

  /** Übernimmt den Plan. */
  function take(list: readonly Step[], before: Frame, planned: Frame, edited: boolean, how: TransitionHow): void {
    commit(planned, false, edited)
    if (list.some(({ type }) => type === 'restore')) restored()
    if (viewOf(before) !== viewOf(planned) && list.some(({ type }) => type === 'move')) moved()
    how.onCommit?.()
  }

  function navigateWithIntent(
    steps: NavigationStep | readonly NavigationStep[],
    how: TransitionHow,
    edited: boolean,
    pageChecked = false
  ): Promise<boolean> {
    if (how.valid?.() === false) return Promise.resolve(false)
    const list: readonly Step[] = Array.isArray(steps) ? steps : [steps as NavigationStep]
    const before = frameNow()
    const planned = list.reduce(advance, before)
    if (how.quiet) {
      if (!staysQuiet(before, planned, how.quiet)) {
        how.quiet.refused()
        return Promise.resolve(false)
      }
      take(list, before, planned, edited, how)
      return Promise.resolve(true)
    }
    if (how.ask !== false && list.some(exactRestore)) {
      return confirmWorkspace(
        before,
        planned,
        () => {
          commit(planned, false, edited)
          restored()
          how.onCommit?.()
        },
        how.valid
      )
    }
    if (!pageChecked && how.ask !== false) {
      const answer = guards.confirmPage?.(viewOf(planned))
      if (answer)
        return answer.then((ok) =>
          ok && sameFrame(before, frameNow()) ? navigateWithIntent(steps, how, edited, true) : false
        )
    }
    const leaving = leavingPlan(before, planned)
    if (how.ask === false || !guards.hasUnsaved(leaving)) {
      take(list, before, planned, edited, how)
      return Promise.resolve(true)
    }
    return guards.confirm(leaving).then((allowed) => {
      if (allowed) return navigateWithIntent(list as readonly NavigationStep[], { ...how, ask: false }, edited)
      return false
    })
  }

  /** Wechselt den Workspace erst, wenn derselbe Plan noch gilt und alle Abgänge bestätigt sind. */
  async function switchWorkspace(target: Layout | undefined, options: WorkspaceSwitch = {}): Promise<boolean> {
    const before = frameNow()
    const shown = viewOf(before)
    if (shown.kind === 'starting') return false
    const after = workspaceFrame(before, target, options.workspaceId)
    return confirmWorkspace(
      before,
      after,
      () => {
        options.onCommit?.()
        commit(after, true, false)
        restored()
      },
      options.valid
    )
  }

  async function confirmWorkspace(
    before: Frame,
    after: Frame,
    accept: () => void,
    valid?: () => boolean
  ): Promise<boolean> {
    const current = (): boolean => sameFrame(before, frameNow()) && (valid?.() ?? true)
    const leaving = leavingPlan(before, after)
    if (!current()) return false
    const answer = guards.confirmPage?.(viewOf(after))
    if (answer && (!(await answer) || !current())) return false
    if (guards.hasUnsaved(leaving) && !(await finishPanes(guards, leaving, current))) return false
    accept()
    return true
  }

  return { navigate, switchWorkspace }
}
