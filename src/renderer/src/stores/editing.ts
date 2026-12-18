import { toLf } from '../../../shared/text-shape'
import type { DraftReference } from '../../../shared/markdown-draft'
import { defineStore } from 'pinia'
import { computed, shallowReactive, shallowRef } from 'vue'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import type { EditGuard, HeldDraft, LeaveDecision } from '../explorer/edit-guard'
import { inScope, type PaneId, type PaneScope } from '../../../shared/pane'
import { useSettingsStore } from './settings'

interface AskChoice {
  id: string
  label: string
}

export interface Ask {
  /** Jede Rückfrage hat eine neue Nummer, damit sich ihr Dialog neu aufbaut. */
  id: number
  message: string
  /** Zeilen bleiben Zeilen. */
  detail?: string
  /** Eine eigene, deutliche Warnung unter dem Text, etwa vor dem Löschen von `.git`. */
  warning?: string
  choices: AskChoice[]
  /** Der vorgewählte Knopf. Ohne Angabe der erste. */
  defaultId?: string
  /** Esc und das Schließen des Dialogs wählen dies. */
  cancelId: string
  resolve(id: string): void
}

/** Rückfrage „Speichern, Verwerfen, Abbrechen“. */
type UnsavedChoice = 'save' | 'discard' | 'cancel'

async function rememberDiscard(guard: EditGuard, drafts: DraftReference[]) {
  const revision = await guard.draftRevision?.()
  if (revision) drafts.push({ path: guard.path, revision })
}

/**
 * Die Dateien im Editor und was beim Verlassen mit ihren ungespeicherten
 * Änderungen geschieht. Jede offene Datei meldet sich mit der ID ihres Feldes an.
 */
export const useEditingStore = defineStore('editing', () => {
  const settings = useSettingsStore()
  /** „Automatisch speichern“, für die ganze App (Menü Datei). */
  const autoSave = computed(() => settings.values.autoSave)
  const guards = shallowReactive(new Map<PaneId, EditGuard>())
  /** Die Rückfrage, die gerade zu sehen ist. */
  const asking = shallowRef<Ask>()
  const held = new Map<string, HeldDraft>()
  let queue: Promise<unknown> = Promise.resolve()
  let askCount = 0
  /** Weitere Ansichten, die vor dem Schließen gefragt werden, etwa eine Canvas (`terminals.registerLeaveGuard`). */
  type LeaveCheck = (revoke: () => void, acknowledge: () => void) => Promise<boolean>
  const leaveChecks = new Set<LeaveCheck>()

  /** Fragt `check` vor dem Schließen des Fensters und dem Beenden, vor den Dateien im Editor. */
  function addLeaveCheck(check: LeaveCheck): () => void {
    leaveChecks.add(check)
    return () => leaveChecks.delete(check)
  }

  /** Fenster schließen, App beenden: erst die weiteren Ansichten, dann die Dateien im Editor. */
  async function confirmWindowLeave(drafts: DraftReference[], revoke: () => void, requestId: number): Promise<boolean> {
    for (const check of leaveChecks)
      if (!(await check(revoke, () => api.app.checkingLeave({ requestId })))) return false
    return confirmLeave('all', drafts)
  }

  function register(pane: PaneId, guard: EditGuard): void {
    guards.set(pane, guard)
  }

  /** Nur wenn noch `guard` eingetragen ist, nicht die Datei, die inzwischen im Feld steht. */
  function unregister(pane: PaneId, guard: EditGuard): void {
    if (guards.get(pane) === guard) guards.delete(pane)
  }

  /** Die Änderungen, die für die Datei warten. */
  function take(path: string): HeldDraft | undefined {
    const draft = held.get(path)
    held.delete(path)
    return draft
  }

  /** Eine Rückfrage nach der anderen: Zwei Dialoge zugleich gäbe es nicht. */
  function ask(question: Omit<Ask, 'id' | 'resolve'>): Promise<string> {
    const shown = new Promise<string>((resolve) => {
      queue = queue.then(
        () =>
          new Promise<void>((done) => {
            asking.value = {
              ...question,
              id: ++askCount,
              resolve(id) {
                asking.value = undefined
                resolve(id)
                done()
              }
            }
            // Eine Rückfrage zu einem Fenster im Hintergrund soll man sehen.
            api.app.focusWindow()
          })
      )
    })
    return shown
  }

  async function askUnsaved(name: string): Promise<UnsavedChoice> {
    const text = m().files.editing
    return (await ask({
      message: text.unsaved(name),
      detail: text.unsavedDetail,
      choices: [
        { id: 'save', label: text.save },
        { id: 'discard', label: text.discard },
        { id: 'cancel', label: text.cancel }
      ],
      cancelId: 'cancel'
    })) as UnsavedChoice
  }

  /** Die Datei ist nicht mehr, wie der Editor sie geladen hat. `true`: Überschreiben. */
  async function askOverwrite(name: string): Promise<boolean> {
    const text = m().files.editing
    return (
      (await ask({
        message: text.changedOutside(name),
        detail: text.changedOutsideDetail,
        choices: [
          { id: 'overwrite', label: text.overwrite },
          { id: 'cancel', label: text.cancel }
        ],
        cancelId: 'cancel'
      })) === 'overwrite'
    )
  }

  /** Ob in einem der Felder ungespeicherte Änderungen stehen. */
  function hasUnsaved(panes: PaneScope = 'all'): boolean {
    return inScope(guards.keys(), panes).some((pane) => guards.get(pane)?.isDirty())
  }

  /**
   * Prüft vor einem Weg, der die Dateien der Felder verlässt, ob das geht. Ist
   * „Automatisch speichern“ an, speichert die App sofort und fragt nicht. Gelingt
   * es nicht, oder ist es aus, fragt sie für jede Datei. Erst wenn alle
   * entschieden sind, wird gespeichert und verworfen: Mit „Abbrechen“ bleibt
   * alles, wie es war.
   */
  async function confirmLeave(panes: PaneScope = 'all', drafts?: DraftReference[]): Promise<boolean> {
    const open = inScope(guards.keys(), panes).flatMap((pane) => {
      const guard = guards.get(pane)
      return guard?.isDirty() ? [guard] : []
    })
    const toSave: EditGuard[] = []
    const discarded: EditGuard[] = []
    for (const guard of open) {
      if (autoSave.value && guard.canAutoSave() && (await guard.autoSave())) continue
      const choice = await askUnsaved(guard.name)
      if (choice === 'cancel') return false
      if (choice === 'save') toSave.push(guard)
      else if (drafts) await rememberDiscard(guard, drafts)
      else discarded.push(guard)
    }
    for (const guard of toSave) if (!(await guard.save())) return false
    for (const guard of discarded) guard.discardDraft?.()
    return true
  }

  /** Sammelt Rückfragen, ohne sie auszuführen. Ein Schreibkonflikt bleibt im Editor lösbar. */
  async function prepareLeave(panes: readonly PaneId[], current: () => boolean): Promise<LeaveDecision[] | undefined> {
    const decisions: LeaveDecision[] = []
    for (const pane of panes) {
      if (!current()) return undefined
      const guard = guards.get(pane)
      if (!guard?.isDirty()) continue
      const choice = autoSave.value && guard.canAutoSave() ? 'save' : await askUnsaved(guard.name)
      if (choice === 'cancel' || guards.get(pane) !== guard) return undefined
      // Ein Konflikt nach der Rückfrage bricht den Wechsel ab, ohne eine Datei zu überschreiben.
      if (choice === 'save')
        decisions.push({ save: () => (guards.get(pane) === guard ? guard.autoSave() : Promise.resolve(false)) })
      else if (guard.discardDraft) decisions.push({ finish: guard.discardDraft })
    }
    return decisions
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    // Fenster schließen und App beenden: Der Hauptprozess wartet auf die Antwort.
    api.app.onLeaveRequested((requestId) => {
      const drafts: DraftReference[] = []
      let revoked = false
      let approved = false
      function revoke() {
        revoked = true
        if (approved) api.app.answerLeave({ requestId, allowed: false })
      }
      void confirmWindowLeave(drafts, revoke, requestId)
        .catch(() => false)
        .then((result) => {
          approved = result && !revoked
          api.app.answerLeave({ requestId, allowed: approved, ...(approved && drafts.length ? { drafts } : {}) })
        })
    })
  ])

  function exportDiagram(request: Parameters<typeof api.preview.exportDiagram>[0]) {
    return api.preview.exportDiagram(request)
  }

  function saveDocumentImage(request: Parameters<typeof api.preview.saveDocumentImage>[0]) {
    return api.preview.saveDocumentImage(request)
  }

  /** Speichert eine Datei aus dem Editor; Argumente und Antwort gehen unverändert durch. */
  function savePreview(request: Parameters<typeof api.preview.save>[0]): ReturnType<typeof api.preview.save> {
    return api.preview.save(request)
  }

  /** Die Freigabe gilt für diese Umgebung bis zum Schließen des Fensters. */
  let reviewsConfirmed = false
  const reviewRevision = shallowRef(0)
  async function saveReviewNote(
    change: Parameters<typeof api.preview.saveReviewNote>[0],
    current: () => boolean = () => true
  ) {
    const text = m().files.editing
    if (!reviewsConfirmed) {
      const choice = await ask({
        message: text.reviewTitle,
        detail: text.reviewGit,
        choices: [
          { id: 'save', label: text.save },
          { id: 'cancel', label: text.cancel }
        ],
        defaultId: 'cancel',
        cancelId: 'cancel'
      })
      if (choice !== 'save') return { reason: 'cancelled' } as const
      reviewsConfirmed = true
    }
    if (!current()) return { reason: 'changed' } as const
    const saved = await api.preview.saveReviewNote(change)
    if (saved && 'note' in saved) reviewRevision.value++
    return saved
  }

  /** Auch ungesicherte Änderungen zwischen Tastendruck und nächster Entwurfssicherung beachten. */
  function matchesReviewSource(path: string, source: string) {
    const text = toLf(source)
    const previous = held.get(path)
    if (previous && toLf(previous.draft) !== text) return false
    for (const guard of guards.values()) {
      if (guard.path !== path) continue
      const state = guard.snapshot()
      if (state && toLf(state.draft) !== text) return false
    }
    return true
  }
  async function currentReviews(path: string, notes: { id: string; version: string }[]) {
    if (!notes.length) return true
    const result = await api.preview.reviewNotes(path).catch(() => undefined)
    if (!result || 'reason' in result) return false
    const revisions = new Map(
      result.notes
        .filter(({ note }) => note.path === path && note.status === 'open')
        .map(({ note, version }) => [note.id, version])
    )
    return notes.every(({ id, version }) => revisions.get(id) === version)
  }

  /** Speichert eine Canvas; Argumente und Antwort gehen unverändert durch. */
  function saveCanvas(request: Parameters<typeof api.canvas.save>[0]): ReturnType<typeof api.canvas.save> {
    return api.canvas.save(request)
  }

  return {
    autoSave,
    addLeaveCheck,
    asking,
    register,
    unregister,
    take,
    ask,
    askUnsaved,
    askOverwrite,
    hasUnsaved,
    confirmLeave,
    prepareLeave,
    exportDiagram,
    saveDocumentImage,
    savePreview,
    history: (request: Parameters<typeof api.preview.markdownHistory>[0]) => api.preview.markdownHistory(request),
    writeDraft: (change: Parameters<typeof api.preview.writeMarkdownDraft>[0]) =>
      api.preview.writeMarkdownDraft(change),
    currentReviews,
    matchesReviewSource,
    saveReviewNote,
    reviewRevision,
    saveCanvas,
    follow
  }
})
