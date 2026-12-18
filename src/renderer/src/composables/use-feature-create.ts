import { computed, ref } from 'vue'
import type { CreateResult } from '../../../shared/workflow/model'
import { errorText } from '../errors/readable-error'
import type { useWorkflowBoardStore } from '../stores/workflow-board'
import type { useWorkflowWritesStore } from '../stores/workflow-writes'
import {
  canCreateFeature,
  createFeatureRequest,
  featureFailureText,
  featureStartRequest,
  offersComplete,
  type FeatureFields
} from '../workflow/new-feature-form'
import type { TemplateChoice } from '../workflow/template-picker'
import { createBusy } from './use-busy'
import { useMessages } from './use-i18n'

type FeatureStart = Parameters<ReturnType<typeof useWorkflowBoardStore>['startFeatureSession']>[0]

/** Was „Anlegen“ schreibt und öffnet; der Dialog reicht Stores, Epic und `emit` herein. */
export interface FeatureCreateServices {
  /** Die ID des gewählten Epics; „Neues Epic …“ wird dafür angelegt (`useMadeEpic().chosenId`). */
  chosenEpic: () => Promise<{ ok: true; id: string } | { ok: false; message: string }>
  /** Ein nach einem Fehler angelegtes, nicht mehr gewähltes Epic geht wieder (`useMadeEpic().settle`). */
  settleEpic: (epicId: string) => void
  write: ReturnType<typeof useWorkflowWritesStore>['writeFeature']
  close: () => void
  openCreated: (slug: string) => void
  startSession: (feature: FeatureStart) => Promise<unknown>
}

interface FeatureCreateInputs {
  fields: () => FeatureFields
  /** Das Feld „Epic“ reicht für das Anlegen (`epicChoiceReady`). */
  epicReady: () => boolean
  /** Mit dem Haken „Gleich eine Session starten“. */
  startNow: () => boolean
  /** Der Ordnername, wie er entsteht. */
  slug: () => string
  /** Die Vorlage für die Session (`useCreateStart().choiceOf`). */
  choiceOf: (picked?: TemplateChoice) => FeatureStart['choice']
}

/**
 * „Anlegen“ im Dialog „Neues Feature“ (infrastructure/24): legt ein gewähltes neues Epic an, schreibt
 * das Feature, schließt, öffnet es und startet mit Haken eine Session daran. Scheitert es, steht
 * der Grund im Dialog (`problem`); nach einem Teilzustand bietet er an, Fehlendes zu ergänzen
 * (`offerComplete`). Ein Feld „Epic“, das nicht reicht, wird erst nach einem Versuch rot.
 */
export function useFeatureCreate(inputs: FeatureCreateInputs, services: FeatureCreateServices) {
  const t = useMessages()
  const problem = ref<string>()
  const offerComplete = ref(false)
  const epicInvalid = ref(false)
  const { busy, run } = createBusy()
  const canCreate = computed(() => canCreateFeature(inputs.fields(), busy.value))

  function describe(result: Exclude<CreateResult, { kind: 'created' }>): string {
    return featureFailureText(result, {
      ...t.value.workflow.newFeature,
      writeFailed: t.value.workflow.ticket.writeFailed
    })
  }

  async function write(complete: boolean, choice: FeatureStart['choice']): Promise<void> {
    problem.value = undefined
    const chosen = await services.chosenEpic()
    if (!chosen.ok) {
      problem.value = chosen.message
      return
    }
    const fields = inputs.fields()
    const result = await services.write(createFeatureRequest(fields, complete, inputs.startNow(), chosen.id))
    if (result.kind !== 'created') {
      problem.value = describe(result)
      offerComplete.value = offersComplete(result)
      return
    }
    // Hat man nach dem Fehler ein anderes Epic gewählt, bleibt das angelegte leer: raus damit.
    services.settleEpic(chosen.id)
    services.close()
    services.openCreated(inputs.slug())
    void services.startSession(featureStartRequest(fields, result, inputs.startNow(), choice))
  }

  /**
   * `picked` kommt aus der Auswahl der Vorlage; ohne sie startet (mit Haken) die Standard-Vorlage.
   * Ein unveränderter Text wird erst mit den wirklichen Pfaden gefüllt, ein geänderter gilt wörtlich.
   */
  async function create(complete = false, picked?: TemplateChoice): Promise<void> {
    const choice = inputs.choiceOf(picked)
    if (!canCreate.value) return
    if (!inputs.epicReady()) {
      epicInvalid.value = true
      return
    }
    try {
      await run(() => write(complete, choice))
    } catch (error) {
      problem.value = t.value.workflow.ticket.writeFailed(errorText(error))
    }
  }

  return { busy, problem, offerComplete, epicInvalid, canCreate, create }
}
