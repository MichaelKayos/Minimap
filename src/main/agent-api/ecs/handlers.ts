/**
 * Die Handler des ECS (studio-ecs/33): `ecs.list`, `ecs.simulate` und die öffentlichen Definitionen antworten mit dem
 * Auswerter, den auch der Studio-MCP-Server ruft; das Produktmodell der Umgebung kommt über den Port `EcsModel`. Jede
 * zielt auf die Umgebung des Aufrufers (`callerScope`), nie auf eine aus der Eingabe, und läuft ohne Fenster. Der
 * Zugriff ist geprüft, bevor hier etwas gelesen wird (`../gate.ts`).
 */
import type {
  ecsEditOperation,
  ecsInspectOperation,
  ecsListOperation,
  ecsSimulateOperation
} from '../../../shared/agent-api/operations/ecs'
import {
  ecsInspect as publicInspect,
  ecsList as publicList,
  ecsSimulate as publicSimulate
} from '../../../shared/studio/ecs-operations'
import type { EcsModel, EcsModelReason } from '../../ports/ecs-model'
import { callerScope, type OperationHandler } from '../gate'

export interface EcsHandlerParts {
  /** Das Produktmodell; `undefined`, solange das Design-Studio aus ist. Gefragt bei jedem Aufruf. */
  ecsModel: () => EcsModel | undefined
}

const invalidInput = { reason: 'invalid-input' } as const
const unavailable = { reason: 'unavailable' } as const

/** Die Gründe des Studios in den Wörtern des Katalogs. */
const READ_REASONS = {
  unavailable: 'unavailable',
  invalid: 'model-invalid',
  // Beim Lesen gibt das Studio diese drei nie.
  conflict: 'unavailable',
  incompatible: 'unavailable',
  full: 'unavailable'
} as const satisfies Record<EcsModelReason, string>
const EDIT_REASONS = {
  unavailable: 'unavailable',
  invalid: 'model-invalid',
  conflict: 'revision-changed',
  incompatible: 'incompatible-version',
  full: 'model-full'
} as const satisfies Record<EcsModelReason, string>

const meta = { version: 1, id: 'studio:model' } as const

export function ecsHandlers({ ecsModel }: EcsHandlerParts) {
  const list: OperationHandler<typeof ecsListOperation> = {
    scope: callerScope,
    async run({ input }) {
      const answer = publicList.call(input)
      return 'reason' in answer ? invalidInput : { ok: true, value: answer.result }
    }
  }

  const inspect: OperationHandler<typeof ecsInspectOperation> = {
    scope: callerScope,
    async run({ caller, input }) {
      if (input.id !== 'studio:model') {
        const answer = publicInspect.call(input)
        return 'reason' in answer ? invalidInput : { ok: true, value: answer.result }
      }
      if (input.source) return invalidInput
      const view = await ecsModel()?.read(caller.environment)
      if (!view) return unavailable
      return 'reason' in view ? { reason: READ_REASONS[view.reason] } : { ok: true, value: { ...meta, ...view } }
    }
  }

  const edit: OperationHandler<typeof ecsEditOperation> = {
    scope: callerScope,
    async run({ caller, input: { expected, gap } }) {
      const saved = await ecsModel()?.setGap(caller.environment, { expected, gap })
      if (!saved) return unavailable
      if ('reason' in saved) return { reason: EDIT_REASONS[saved.reason] }
      const { view, changed } = saved
      return {
        ok: true,
        value: { ...meta, changed, expected: view.expected, copy: view.model.copy, active: view.active }
      }
    }
  }

  const simulate: OperationHandler<typeof ecsSimulateOperation> = {
    scope: callerScope,
    async run({ input }) {
      const answer = publicSimulate.call(input)
      return 'reason' in answer ? invalidInput : { ok: true, value: answer.result }
    }
  }

  return { 'ecs.list': list, 'ecs.inspect': inspect, 'ecs.edit': edit, 'ecs.simulate': simulate } as const
}
