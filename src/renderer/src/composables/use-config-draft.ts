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
  saveEffect,
  savedRoot,
  shouldWrite
} from '../workflow/config-dialog'
import { isDirty } from '../workflow/config-form'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

/** Was der Entwurf liest und schreibt; der Abschnitt reicht Store und API herein. */
export interface ConfigDraftServices {
  /** Der Stand im Store; ein neuer, während der Abschnitt zu sehen ist, zählt als Ankunft (`arrivalOf`). */
  config: () => WorkflowConfig | undefined
  /** Die Spalten der Tickets, für den Namen einer neuen Spalte. */
  stages: () => string[]
  /** Prüft den Basisordner; `undefined`: Er passt. */
  checkRoot: (relative: string) => Promise<RootProblem | undefined>
  /** Schreibt, was der Aufruf aus der dann geltenden Konfiguration baut (nach allen Schreibvorgängen davor). */
  updateConfig: ReturnType<typeof useWorkflowStateStore>['updateConfig']
}

/**
 * Der Entwurf des Abschnitts „Workflow › Board“ (app-rahmen/90, früher der Dialog „Workflow konfigurieren“,
 * infrastructure/24). Geändert wird eine Kopie; `save` schreibt sie, wenn sie geändert und gültig ist
 * (`shouldWrite`). Ändert sich der Stand, während der Abschnitt zu sehen ist (von außen oder beim Speichern bemerkt),
 * lädt ein unveränderter Entwurf still neu; ein geänderter bleibt, bis du wählst (`conflict`, dann `reload` oder
 * `keepEditing`). Solange die Wahl offen ist, schreibt `save` nichts. Der eigene geschriebene Stand gilt nicht als
 * Änderung von außen. Wer `save` ruft, während ein Schreiben läuft, bekommt danach ein weiteres; kam dabei das
 * Verlassen, gilt es auch für das weitere. Der Basisordner wird geprüft, sobald er sich im Entwurf ändert; nur die
 * letzte Prüfung zählt. `unwritten` nennt, was ungeschrieben blieb.
 */
export function useConfigDraft(services: ConfigDraftServices) {
  const t = useMessages()
  const initial = services.config()
  const draft = shallowRef<WorkflowConfig | undefined>(initial && structuredClone(initial))
  /** Der Stand, von dem der Entwurf ausging: Gegen ihn zählt „geändert“. */
  const base = shallowRef<WorkflowConfig | undefined>(initial)
  const failure = ref<string>()
  const conflict = ref<'save' | 'outside'>()
  const rootProblem = ref<RootProblem>()
  const rootChecked = ref(false)
  const { busy, run } = createBusy()
  const dirty = computed(() => isDirty(draft.value, base.value))
  /** Ein eigenes Schreiben läuft: Ein neuer Stand in dieser Zeit ist keine Änderung von außen. */
  let writing = false
  /** `save` wurde gerufen, während ein Schreiben lief. */
  let again = false
  /** Der Abschnitt wird verlassen: gilt für jedes weitere Schreiben (Review: sonst vergäße es das zweite). */
  let left = false

  function change(next: WorkflowConfig): void {
    draft.value = next
  }

  watch(services.config, (next) => {
    // Kam die Konfiguration erst nach dem Einhängen, beginnt der Entwurf mit ihr.
    if (next && !draft.value) {
      draft.value = structuredClone(next)
      base.value = next
      return
    }
    const arrival = arrivalOf(next, base.value, dirty.value, writing)
    if (!next || arrival === 'ignore') return
    // Gleicher Inhalt, etwa nach „Im Repository speichern“ oder dem eigenen Schreiben: nichts zu entscheiden.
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
      // Ein ungültiger Pfad kommt ohne Warten zurück: Der Zustand steht gleich da.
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

  async function write(config: WorkflowConfig): Promise<void> {
    writing = true
    const effect = saveEffect(
      await services.updateConfig((current) => ({
        ...config,
        root: savedRoot(config.root),
        // Epics und Prioritätslisten ändern sich an anderer Stelle; es gilt der Stand, wenn das Speichern dran ist.
        epics: current?.epics ?? config.epics,
        looseFeatures: current?.looseFeatures ?? config.looseFeatures
      }))
    )
    if (effect.kind === 'rootProblem') rootProblem.value = effect.problem
    // Nichts geschrieben; der Store kennt jetzt den neuen Stand. Der Entwurf bleibt, bis du wählst.
    else if (effect.kind === 'conflict') conflict.value = 'save'
    else if (effect.kind === 'failure') failure.value = effect.message
    else saved(config, services.config() ?? config)
  }

  /** Geschrieben: Der Stand gilt als Basis; ein Entwurf ohne neue Eingabe nimmt ihn an, etwa den bereinigten Pfad. */
  function saved(config: WorkflowConfig, stored: WorkflowConfig): void {
    base.value = stored
    if (draft.value === config) draft.value = structuredClone(stored)
  }

  /** Schreibt den Entwurf, wenn er es soll (`shouldWrite`); `leaving`: Der Abschnitt wird gerade verlassen. */
  async function save(leaving = false): Promise<void> {
    left ||= leaving
    if (busy.value) return void (again = true)
    const config = draft.value
    const state = { base: base.value, conflict: !!conflict.value, problem: rootProblem.value }
    if (!config || !shouldWrite({ ...state, draft: config, rootChecked: rootChecked.value, leaving: left })) return
    failure.value = undefined
    try {
      await run(() => write(config))
    } catch (error) {
      failure.value = t.value.workflow.ticket.writeFailed(errorText(error))
    } finally {
      writing = false
    }
    if (!again) return
    again = false
    await save()
  }

  /** Was nach dem letzten Schreiben ungeschrieben blieb: der Fehler, eine offene Wahl oder ein ungültiger Wert. */
  function unwritten(): string | undefined {
    if (!dirty.value) return undefined
    if (failure.value) return failure.value
    return conflict.value ? 'conflict' : 'invalid'
  }

  return {
    draft,
    busy,
    failure,
    conflict,
    dirty,
    rootProblem,
    rootChecked,
    rootError,
    valid,
    change,
    reload,
    keepEditing,
    addColumn,
    save,
    unwritten
  }
}
