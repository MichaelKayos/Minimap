import { computed, ref, shallowRef, watch } from 'vue'
import type { RootProblem, WorkflowConfig } from '../../../shared/workflow/model'
import { errorText } from '../errors/readable-error'
import type { useWorkflowStateStore } from '../stores/workflow-state'
import { latest } from '../util/latest'
import {
  addColumnTo,
  arrivalOf,
  canSaveConfig,
  checkedRoot,
  isRootError,
  saveBlocker,
  saveEffect,
  savedRoot
} from '../workflow/config-dialog'
import { blockerNote, footerNote, isDirty } from '../workflow/config-form'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

/** Was der Entwurf liest und schreibt; der Dialog reicht Store, API und `emit` herein. */
export interface ConfigDraftServices {
  /** Der Stand im Store; ein neuer, während der Dialog offen ist, zählt als Ankunft (`arrivalOf`). */
  config: () => WorkflowConfig | undefined
  /** Die Spalten der Tickets, für den Namen einer neuen Spalte. */
  stages: () => string[]
  /** Prüft den Basisordner; `undefined`: Er passt. */
  checkRoot: (relative: string) => Promise<RootProblem | undefined>
  saveConfig: ReturnType<typeof useWorkflowStateStore>['saveConfig']
  saved: (text: string) => void
  close: () => void
}

/**
 * Der Entwurf im Reiter „Workflow“ von „Workflow konfigurieren“ (infrastructure/24). Geändert wird
 * eine Kopie; erst `save` schreibt. Ändert sich der Stand, während der Dialog offen ist (von außen
 * oder beim Speichern bemerkt), lädt ein unveränderter Entwurf still neu; ein geänderter bleibt,
 * bis du wählst (`conflict`, dann `reload` oder `keepEditing`). Der Basisordner wird beim Tippen
 * geprüft; nur die letzte Prüfung zählt. Schließen mit geändertem Entwurf fragt erst (`confirming`).
 */
export function useConfigDraft(services: ConfigDraftServices) {
  const t = useMessages()
  const initial = services.config()
  const draft = shallowRef<WorkflowConfig | undefined>(initial && structuredClone(initial))
  /** Der Stand, von dem der Entwurf ausging: Gegen ihn zählt „geändert“. */
  const base = shallowRef<WorkflowConfig | undefined>(initial)
  const failure = ref<string>()
  const confirming = ref(false)
  const conflict = ref<'save' | 'outside'>()
  const rootProblem = ref<RootProblem>()
  const rootChecked = ref(false)
  const { busy, run } = createBusy()
  const dirty = computed(() => isDirty(draft.value, base.value))

  function change(next: WorkflowConfig): void {
    draft.value = next
    confirming.value = false
  }

  watch(services.config, (next) => {
    const arrival = arrivalOf(next, base.value, dirty.value)
    if (!next || arrival === 'ignore') return
    // Gleicher Inhalt, etwa nach „Im Repository speichern“: nichts zu entscheiden.
    if (arrival === 'rebase') return void (base.value = next)
    if (arrival === 'reload') {
      draft.value = structuredClone(next)
      base.value = next
      return
    }
    conflict.value ??= 'outside'
  })

  /** „Neu laden“: der neue Stand, die Änderungen im Entwurf sind verworfen. */
  function reload(): void {
    const config = services.config()
    if (!config) return
    draft.value = structuredClone(config)
    base.value = config
    conflict.value = undefined
    confirming.value = false
    failure.value = undefined
  }

  /** „Weiter bearbeiten“: Der Entwurf bleibt und gilt als Änderung am neuen Stand. */
  function keepEditing(): void {
    base.value = services.config()
    conflict.value = undefined
  }

  const nextCheck = latest()
  watch(
    () => draft.value?.root,
    async (root) => {
      rootChecked.value = false
      if (root === undefined) return
      const isLatest = nextCheck()
      // Ein ungültiger Pfad kommt ohne Warten zurück: Der Hinweis steht gleich da.
      const pending = checkedRoot(root, services.checkRoot)
      const found = typeof pending === 'string' ? pending : await pending
      if (!isLatest()) return
      rootProblem.value = found
      rootChecked.value = true
    },
    { immediate: true }
  )

  function addColumn(): void {
    if (draft.value) change(addColumnTo(draft.value, services.stages(), t.value.workflow.config.newColumn))
  }

  /** Einen fehlenden Ordner legt „Neues Feature“ an; er hält das Speichern nicht auf. */
  const rootError = computed(() => isRootError(rootProblem.value))
  const valid = computed(() => canSaveConfig(draft.value, rootChecked.value, rootProblem.value))
  /**
   * Hinweis oder Grund neben „Übernehmen“. Nur Anzeige: Die Regeln stehen in `valid`. Während der
   * Prüfung des Ordners schweigt der Grund, sonst flackert er beim Tippen.
   */
  const note = computed(() =>
    footerNote(
      failure.value,
      blockerNote(saveBlocker(draft.value, rootChecked.value, rootProblem.value), t.value.workflow.config)
    )
  )

  async function write(config: WorkflowConfig): Promise<void> {
    const effect = saveEffect(
      await services.saveConfig({
        ...config,
        root: savedRoot(config.root),
        epics: services.config()?.epics ?? config.epics
      })
    )
    if (effect.kind === 'rootProblem') rootProblem.value = effect.problem
    // Nichts geschrieben; der Store kennt jetzt den neuen Stand. Der Entwurf bleibt, bis du wählst.
    else if (effect.kind === 'conflict') conflict.value = 'save'
    else if (effect.kind === 'failure') failure.value = effect.message
    else {
      services.saved(t.value.workflow.config.saved)
      services.close()
    }
  }

  async function save(): Promise<void> {
    const config = draft.value
    if (!config || !valid.value || busy.value) return
    failure.value = undefined
    // Wer trotz Hinweis speichert, hat sich für den Entwurf entschieden.
    if (conflict.value) keepEditing()
    try {
      await run(() => write(config))
    } catch (error) {
      failure.value = t.value.workflow.ticket.writeFailed(errorText(error))
    }
  }

  return {
    draft,
    busy,
    failure,
    confirming,
    conflict,
    dirty,
    rootProblem,
    rootChecked,
    rootError,
    valid,
    note,
    change,
    reload,
    keepEditing,
    addColumn,
    save
  }
}
