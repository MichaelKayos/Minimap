/**
 * Die Entscheidung der Markierungsregel im Katalog der Agenten-API (studio-ecs/35): `ecs.explain` erklärt sie zu
 * übergebenen Werten, `ecs.replay` prüft eine aufgezeichnete. Beide lesen wie `ecs.simulate` (`./ecs.ts`) nichts aus
 * der App, ändern nichts und verlangen „Ansicht“; Schemas und Auswerter kommen aus
 * `src/shared/studio/ecs-operations.ts`. Rein.
 */
import { markingExplain, markingReplay } from '../../studio/ecs-operations'
import { defineOperation } from '../define-operation'
import { ECS_REPLAY_REASONS } from './ecs-reasons'

const useCase = 'understand-and-change-the-product-model'

export const ecsExplainOperation = defineOperation({
  id: 'ecs.explain',
  useCase,
  access: 'view',
  effect: 'read',
  needsApp: false,
  input: markingExplain.input,
  output: markingExplain.output,
  reasons: {},
  example: { top: 95, second: null, keyed: false },
  description:
    'Explains the marking decision on the scores you pass: the matching row and the ordered checks, with the ' +
    'standard table or a draft in source. second must not be greater than top; both take at most one decimal place. ' +
    'Isolated: reads no project and changes nothing. Works without a window.'
})

export const ecsReplayOperation = defineOperation({
  id: 'ecs.replay',
  useCase,
  access: 'view',
  effect: 'read',
  needsApp: false,
  input: markingReplay.input,
  output: markingReplay.output,
  reasons: ECS_REPLAY_REASONS,
  example: { record: '<trace>' },
  description:
    'Verifies a recorded marking decision (record, the trace exported by the studio as JSON text) using only its ' +
    'saved inputs. The reason is record-mismatch if the decision differs today. Isolated: reads no project and ' +
    'changes nothing. Works without a window.'
})
