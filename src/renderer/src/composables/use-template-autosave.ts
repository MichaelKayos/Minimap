/**
 * Sofort speichern im Abschnitt „Workflow › Vorlagen“ der Einstellungen (app-rahmen/90, Entscheidung 4; Critique
 * Runde 2, F2): Eine geänderte Vorlage schreibt sich nach der Frist in ihre Datei, beim Verlassen des Abschnitts
 * sofort (`useSaveSoon`). Eine eingebaute wird dabei zur eigenen Datei; vor der ersten Datei überhaupt fragt der
 * Abschnitt, ob die übrigen Vorgaben mitkommen. Wer den Abschnitt verlässt, solange die Frage offen ist, speichert nur
 * diese Vorlage („Nein“); nach „Abbrechen“ speichert das Verlassen nichts, bis die Frage wieder steht (Entscheidung 18).
 *
 * Eine neue Vorlage wartet, bis ihr Namensfeld verlassen ist (`nameCommitted`): Bis dahin folgt ihre ID dem Namen.
 * Wer eine andere Vorlage wählt oder eine neue anlegt, schreibt die offene erst; nur was sich nicht schreiben lässt,
 * fragt vor dem Verwerfen. Ein Schreiben, das während eines anderen fällig wird, folgt ihm, auch nach Löschen oder dem
 * Anlegen der Vorgaben. Was beim Verlassen ungeschrieben bleibt, steht im Protokoll.
 */
import { computed, effectScope, ref, watch, type Ref } from 'vue'
import type { SessionTemplate } from '../../../shared/workflow/templates'
import { autosaveReady, heldWord } from '../workflow/template-drafts'
import type { SeedChoice } from '../workflow/template-form'
import { useMessages } from './use-i18n'
import { useSaveSoon } from './use-save-soon'
import type { useTemplateDrafts } from './use-template-drafts'

type Drafts = ReturnType<typeof useTemplateDrafts>

/** Bis `busy` endet; auch nach dem Aushängen, darum in einem eigenen Scope. */
function idle(busy: Ref<boolean>): Promise<void> {
  if (!busy.value) return Promise.resolve()
  const scope = effectScope(true)
  return new Promise((resolve) =>
    scope.run(() =>
      watch(busy, (now) => {
        if (now) return
        scope.stop()
        resolve()
      })
    )
  )
}

export function useTemplateAutosave(drafts: Drafts) {
  const t = useMessages()
  /** Eine neue Vorlage, deren Namensfeld noch nicht verlassen ist. */
  const naming = ref(false)
  /** Der Abschnitt wird verlassen: gilt für jedes weitere Schreiben. */
  let left = false
  /** Ein eigenes Schreiben läuft; `again`: Ein weiteres folgt ihm. */
  let writing = false
  let again = false
  /** „Abbrechen“ auf die Frage nach den Vorgaben: Bis sie wieder steht, speichert das Verlassen nichts. */
  let declined = false

  const ready = (): boolean =>
    autosaveReady(
      {
        dirty: drafts.dirty.value,
        problem: drafts.problem.value,
        conflict: !!drafts.conflict.value,
        asking: !!drafts.seedAsk.value,
        naming: naming.value
      },
      left
    )

  /** Einmal schreiben, wenn es soll; beim Verlassen beantwortet „Nein“ eine offene Frage nach den Vorgaben. */
  async function writeOnce(): Promise<void> {
    if (declined && left) return
    if (ready()) {
      declined = false
      await drafts.save()
    }
    if (left && drafts.seedAsk.value) await drafts.save('no')
  }

  /** Schreibt, wenn es soll; läuft schon ein Schreiben, folgt dieses ihm, läuft Löschen oder Anlegen, wartet es. */
  async function write(leaving = false): Promise<void> {
    left ||= leaving
    if (writing) return void (again = true)
    writing = true
    try {
      await idle(drafts.busy)
      await writeOnce()
    } finally {
      writing = false
    }
    if (!again) return
    again = false
    await write()
  }

  /** Was nach dem letzten Schreiben ungeschrieben blieb; nach „Abbrechen“ nichts, das war die Wahl. */
  function unwritten(): string | undefined {
    if (declined || !drafts.dirty.value) return undefined
    if (drafts.failure.value) return drafts.failure.value
    if (drafts.conflict.value) return 'conflict'
    return drafts.problem.value ? 'invalid' : undefined
  }

  const saver = useSaveSoon((leaving) => write(leaving), { operation: 'Vorlage speichern', unwritten })
  watch(drafts.draft, () => drafts.dirty.value && saver.soon())
  watch(drafts.selected, () => (declined = false))

  /** Das Namensfeld einer neuen Vorlage ist verlassen: Ab jetzt steht ihre ID fest. */
  function nameCommitted(): void {
    naming.value = false
    if (drafts.dirty.value) saver.soon()
  }

  /** Die Antwort auf die Frage nach den Vorgaben; was währenddessen fällig wird, wartet auf sie (`write`). */
  async function answer(choice: SeedChoice): Promise<void> {
    saver.cancel()
    declined = false
    await drafts.save(choice)
  }

  /** „Abbrechen“: Die Frage schließt, nichts wird gespeichert, bis eine neue Eingabe sie wieder stellt. */
  function decline(): void {
    saver.cancel()
    drafts.seedAsk.value = undefined
    declined = true
  }

  /** Erst die offene Vorlage schreiben, dann `action`; was offen bleibt, fragt `request` vor dem Verwerfen. */
  async function afterWrite(action: () => void): Promise<void> {
    saver.cancel()
    if (ready()) await write()
    // Das Schreiben stellte die Frage nach den Vorgaben: erst sie beantworten.
    if (!drafts.seedAsk.value) action()
  }

  function choose(template: SessionTemplate): void {
    void afterWrite(() => drafts.choose(template))
  }

  function openNew(): void {
    void afterWrite(() =>
      drafts.request(() => {
        drafts.openNew()
        naming.value = true
      })
    )
  }

  const held = computed(() => heldWord(drafts.dirty.value, drafts.problem.value, t.value.settingsPage.notSaved))

  return { nameCommitted, answer, decline, choose, openNew, held }
}
