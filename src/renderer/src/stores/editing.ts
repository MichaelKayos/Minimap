import { defineStore } from 'pinia'
import { ref, shallowReactive, shallowRef } from 'vue'
import { api } from '../app/api'
import { m } from '../i18n'
import { inScope, type PaneId, type PaneScope } from '../../../shared/pane'

/** Was eine offene Datei dem Fenster für die Rückfragen verrät. */
export interface EditGuard {
  /** Die Datei, relativ zur Umgebung. */
  path: string
  /** Der Name der Datei für die Rückfrage. */
  name: string
  /** Es gibt ungespeicherte Änderungen. */
  isDirty(): boolean
  /** Das automatische Speichern darf es versuchen: Es steht keine Entscheidung zur Änderung von außen aus. */
  canAutoSave(): boolean
  /** `true`: Nichts ist mehr ungespeichert. Meldungen zeigt die Datei selbst. */
  save(): Promise<boolean>
  /** Wie `save`, doch ohne Rückfrage: Hat sich die Datei geändert, bleibt es beim Hinweis. */
  autoSave(): Promise<boolean>
  /** Die Änderungen, falls es welche gibt, so wie eine neue Ansicht der Datei sie übernimmt. */
  snapshot(): HeldDraft | undefined
}

/** Die Änderungen einer Ansicht, die ohne Rückfrage weichen musste, bis die Datei wieder aufgeht. */
interface HeldDraft {
  draft: string
  base: { text: string | undefined; hash: string | null }
}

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

/**
 * Die Dateien im Editor und was beim Verlassen mit ihren ungespeicherten
 * Änderungen geschieht. Jede offene Datei meldet sich mit der ID ihres Feldes an.
 */
export const useEditingStore = defineStore('editing', () => {
  /** „Automatisch speichern“, für die ganze App. */
  const autoSave = ref(false)
  const guards = shallowReactive(new Map<PaneId, EditGuard>())
  /** Die Rückfrage, die gerade zu sehen ist. */
  const asking = shallowRef<Ask>()
  const held = new Map<string, HeldDraft>()
  let queue: Promise<unknown> = Promise.resolve()
  let askCount = 0
  let following = false
  /** Weitere Ansichten, die vor dem Schließen gefragt werden, etwa eine Canvas (`terminals.registerLeaveGuard`). */
  const leaveChecks = new Set<() => Promise<boolean>>()

  /** Fragt `check` vor dem Schließen des Fensters und dem Beenden, vor den Dateien im Editor. */
  function addLeaveCheck(check: () => Promise<boolean>): () => void {
    leaveChecks.add(check)
    return () => leaveChecks.delete(check)
  }

  /** Fenster schließen, App beenden: erst die weiteren Ansichten, dann die Dateien im Editor. */
  async function confirmWindowLeave(): Promise<boolean> {
    for (const check of leaveChecks) if (!(await check())) return false
    return confirmLeave()
  }

  function register(pane: PaneId, guard: EditGuard): void {
    guards.set(pane, guard)
  }

  /** Nur wenn noch `guard` eingetragen ist, nicht die Datei, die inzwischen im Feld steht. */
  function unregister(pane: PaneId, guard: EditGuard): void {
    if (guards.get(pane) === guard) guards.delete(pane)
  }

  /**
   * Die Datei eines Feldes bekommt eine neue Ansicht, etwa weil das Feld an den
   * Platz des anderen rückt, das schließt. Ihre Änderungen warten, bis die neue
   * Ansicht sie übernimmt.
   */
  function carry(pane: PaneId): void {
    const guard = guards.get(pane)
    const snapshot = guard?.isDirty() ? guard.snapshot() : undefined
    if (!guard || !snapshot) return
    held.set(guard.path, snapshot)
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
  async function confirmLeave(panes: PaneScope = 'all'): Promise<boolean> {
    const open = inScope(guards.keys(), panes).flatMap((pane) => {
      const guard = guards.get(pane)
      return guard?.isDirty() ? [guard] : []
    })
    const toSave: EditGuard[] = []
    for (const guard of open) {
      if (autoSave.value && guard.canAutoSave() && (await guard.autoSave())) continue
      const choice = await askUnsaved(guard.name)
      if (choice === 'cancel') return false
      if (choice === 'save') toSave.push(guard)
    }
    for (const guard of toSave) if (!(await guard.save())) return false
    return true
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  function follow(): void {
    if (following) return
    following = true
    void api.preview.autoSave().then((on) => (autoSave.value = on))
    api.preview.onAutoSaveChanged((on) => (autoSave.value = on))
    // Fenster schließen und App beenden: Der Hauptprozess wartet auf die Antwort.
    api.app.onLeaveRequested((requestId) => {
      void confirmWindowLeave()
        .catch(() => false)
        .then((allowed) => api.app.answerLeave({ requestId, allowed }))
    })
  }

  return {
    autoSave,
    addLeaveCheck,
    asking,
    register,
    unregister,
    carry,
    take,
    ask,
    askOverwrite,
    hasUnsaved,
    confirmLeave,
    follow
  }
})
