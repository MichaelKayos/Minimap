/**
 * Der Abschnitt „Workflow › Board“ der Seite Einstellungen (app-rahmen/90, Entscheidungen 4 und 11): der Entwurf der
 * Konfiguration (`use-config-draft.ts`), geschrieben nach der Frist und beim Verlassen des Abschnitts sofort
 * (`useSaveSoon`), nur wenn er gültig ist. Den Pfad im Ordner übernimmt der Entwurf erst beim Verlassen des Feldes
 * oder mit Enter (`commitRoot`), nicht nach jeder Tipp-Pause; geschrieben wird er nach seiner Prüfung. Eine offene
 * Wahl zwischen „Neu laden“ und „Weiter bearbeiten“ hält das Schreiben auf; „Weiter bearbeiten“ schreibt danach.
 *
 * Das Zustandswort: der Fehler des letzten Schreibens, sonst „Nicht gespeichert“, solange ein ungültiger Wert eine
 * Änderung aufhält, und „Nicht geladen“ ohne Konfiguration. Was beim Verlassen ungeschrieben bleibt (Fehlschlag,
 * offene Wahl, ungültiger Wert), zeigt kein Abschnitt mehr: Es steht im Protokoll (`useSaveSoon`).
 */
import { computed, ref, watch } from 'vue'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useEnvironmentStore } from '../stores/environment'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { boardStateOf } from '../workflow/config-dialog'
import { useConfigDraft } from './use-config-draft'
import { useMessages } from './use-i18n'
import { useSaveSoon } from './use-save-soon'

const OPERATION = 'Workflow-Konfiguration speichern'

export function useBoardSection() {
  const board = useWorkflowStateStore()
  const t = useMessages()
  const form = useConfigDraft({
    config: () => board.config,
    stages: () => board.tickets.map(({ stage }) => stage),
    checkRoot: (relative) => api.workflow.checkRoot(relative).then((problem) => problem ?? undefined),
    updateConfig: (build) => board.updateConfig(build)
  })

  const saver = useSaveSoon((leaving) => form.save(leaving), {
    operation: OPERATION,
    unwritten: form.unwritten
  })
  watch(form.draft, () => saver.soon())
  // Kam die Frist vor dem Ende der Prüfung des Ordners, schreibt die Prüfung nach.
  watch(form.rootChecked, (checked) => checked && form.dirty.value && saver.soon())
  // Solange der Abschnitt zu sehen ist; danach meldet `useSaveSoon`.
  watch(form.failure, (failure) => failure && reportError(OPERATION, failure))

  function keepEditing(): void {
    form.keepEditing()
    saver.soon()
  }

  /** Den getippten Pfad übernehmen: beim Verlassen des Feldes oder mit Enter. */
  function commitRoot(value: string): void {
    const current = form.draft.value
    const root = value.trim()
    if (current && root !== current.root) form.change({ ...current, root })
  }

  const environmentName = ref('')
  void useEnvironmentStore()
    .load()
    .then((environment) => (environmentName.value = environment?.name ?? ''))

  const state = computed(() =>
    form.draft.value === undefined
      ? { word: t.value.settingsPage.notLoaded, failed: false }
      : boardStateOf(
          {
            failure: form.failure.value,
            dirty: form.dirty.value,
            draft: form.draft.value,
            rootChecked: form.rootChecked.value,
            problem: form.rootProblem.value
          },
          t.value.settingsPage
        )
  )

  return { ...form, keepEditing, commitRoot, environmentName, state }
}
