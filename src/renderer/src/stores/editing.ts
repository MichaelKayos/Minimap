import { toLf } from '../../../shared/text-shape'
import type { DraftReference } from '../../../shared/markdown-draft'
import { defineStore } from 'pinia'
import { computed, shallowReactive, shallowRef } from 'vue'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import type { EditGuard, LeaveDecision } from '../explorer/edit-guard'
import { createParkedDrafts } from '../explorer/parked-drafts'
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
  /** Entwürfe in Feldern, deren Tab gerade hinten steht (Entscheidung 21): Ihr Wächter bleibt in `guards`. */
  const parked = createParkedDrafts(guards)
  /** Die Rückfrage, die gerade zu sehen ist. */
  const asking = shallowRef<Ask>()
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

  function askUnsaved(name: string): Promise<UnsavedChoice> {
    return askUnsavedWith(m().files.editing.unsaved(name))
  }

  async function askUnsavedWith(message: string): Promise<UnsavedChoice> {
    const text = m().files.editing
    return (await ask({
      message,
      detail: text.unsavedDetail,
      choices: [
        { id: 'save', label: text.save },
        { id: 'discard', label: text.discard },
        { id: 'cancel', label: text.cancel }
      ],
      cancelId: 'cancel'
    })) as UnsavedChoice
  }

  /** Eine Rückfrage für alle diese Dateien (Entscheidung 21): eine mit ihrem Namen, mehrere zusammen. */
  function askAllUnsaved(open: readonly EditGuard[]): Promise<UnsavedChoice> {
    const names = open.map(({ name }) => name)
    return names.length === 1 ? askUnsaved(names[0]!) : askUnsavedWith(m().files.editing.unsavedMany(names))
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
    return inScope(guards.keys(), panes).some((pane) => {
      const guard = guards.get(pane)
      return !!guard?.isDirty() && !parked.stale(guard)
    })
  }

  /** Die Wächter der Felder mit ungespeicherten Änderungen; was ein abgehängtes Feld nicht mehr hält, nicht. */
  function dirtyIn(panes: PaneScope): { pane: PaneId; guard: EditGuard }[] {
    parked.prune()
    return inScope(guards.keys(), panes).flatMap((pane) => {
      const guard = guards.get(pane)
      return guard?.isDirty() ? [{ pane, guard }] : []
    })
  }

  /**
   * Prüft vor einem Weg, der die Dateien der Felder verlässt, ob das geht. Ist
   * „Automatisch speichern“ an, speichert die App sofort und fragt nicht. Gelingt
   * es nicht, oder ist es aus, fragt sie einmal für alle übrigen Dateien. Erst wenn
   * entschieden ist, wird gespeichert und verworfen: Mit „Abbrechen“ bleibt
   * alles, wie es war.
   */
  async function confirmLeave(panes: PaneScope = 'all', drafts?: DraftReference[]): Promise<boolean> {
    const asking: EditGuard[] = []
    for (const { guard } of dirtyIn(panes)) {
      if (autoSave.value && guard.canAutoSave() && (await guard.autoSave())) continue
      asking.push(guard)
    }
    if (!asking.length) return true
    const choice = await askAllUnsaved(asking)
    if (choice === 'cancel') return false
    if (choice === 'save') return saveAll(asking)
    for (const guard of asking) {
      if (drafts) await rememberDiscard(guard, drafts)
      else guard.discardDraft?.()
    }
    return true
  }

  /** Speichert eine Datei nach der anderen; `false`, sobald eine scheitert. */
  async function saveAll(open: readonly EditGuard[]): Promise<boolean> {
    for (const guard of open) if (!(await guard.save())) return false
    return true
  }

  /**
   * Sammelt die Antworten, ohne sie auszuführen: eine Rückfrage für alle Dateien, die nicht von selbst speichern,
   * etwa beim Schließen eines Tabs (Entscheidung 21). Ein Schreibkonflikt bleibt im Editor lösbar.
   */
  async function prepareLeave(panes: readonly PaneId[], current: () => boolean): Promise<LeaveDecision[] | undefined> {
    if (!current()) return undefined
    const dirty = dirtyIn(panes)
    const saving = (pane: PaneId, guard: EditGuard): LeaveDecision => ({
      // Ein Konflikt nach der Rückfrage bricht den Wechsel ab, ohne eine Datei zu überschreiben.
      save: () => (guards.get(pane) === guard ? guard.autoSave() : Promise.resolve(false))
    })
    const automatic = dirty.filter(({ guard }) => autoSave.value && guard.canAutoSave())
    const asking = dirty.filter((entry) => !automatic.includes(entry))
    const decisions = automatic.map(({ pane, guard }) => saving(pane, guard))
    if (!asking.length) return decisions
    const choice = await askAllUnsaved(asking.map(({ guard }) => guard))
    if (choice === 'cancel' || !current() || asking.some(({ pane, guard }) => guards.get(pane) !== guard))
      return undefined
    for (const { pane, guard } of asking) {
      if (choice === 'save') decisions.push(saving(pane, guard))
      else if (guard.discardDraft) decisions.push({ finish: guard.discardDraft })
    }
    return decisions
  }

  /**
   * Neue Dateien, die es noch nicht gibt (native-agent-sessions/57, „Hinzufügen“): Ihr Feld zeigt einen leeren
   * Editor statt „fehlt“; geschrieben wird erst beim Speichern, und nur, solange die Datei weiter fehlt.
   */
  const newFiles = shallowReactive(new Set<string>())
  const startNewFile = (path: string) => void newFiles.add(path)
  const isNewFile = (path: string) => newFiles.has(path)
  const forgetNewFile = (path: string) => void newFiles.delete(path)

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

  return {
    autoSave,
    addLeaveCheck,
    asking,
    register,
    unregister,
    park: parked.park,
    takeParked: parked.take,
    adoptParked: parked.adopt,
    ask,
    askUnsaved,
    askOverwrite,
    hasUnsaved,
    confirmLeave,
    prepareLeave,
    exportDiagram,
    saveDocumentImage,
    savePreview,
    startNewFile,
    isNewFile,
    forgetNewFile,
    history: (request: Parameters<typeof api.preview.markdownHistory>[0]) => api.preview.markdownHistory(request),
    writeDraft: (change: Parameters<typeof api.preview.writeMarkdownDraft>[0]) =>
      api.preview.writeMarkdownDraft(change),
    currentReviews,
    matchesReviewSource,
    saveReviewNote,
    reviewRevision,
    follow
  }
})
