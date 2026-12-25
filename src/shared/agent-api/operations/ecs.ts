/**
 * Das ECS im Katalog der Agenten-API (studio-ecs/33, D6, D12): registrierte Typen, Abfrage, Änderung einer Revision
 * und isolierte Simulation. Rein.
 *
 * - **Eine Fachlogik:** `ecs.list`, `ecs.simulate` und der öffentliche Teil von `ecs.inspect` nehmen Schemas und
 *   Auswerter aus `src/shared/studio/ecs-operations.ts`; der Studio-MCP-Server ruft dieselben. `ecs.explain` und
 *   `ecs.replay` stehen in `./ecs-decision.ts`.
 * - **Fassung:** Eingaben nehmen `version: 1`, jede Ausgabe nennt sie. Eine andere Fassung ist `invalid-input`.
 * - **Rechte:** Das Produktmodell der Umgebung verlangt „Sehen“, seine Änderung „Steuern“. Keine Operation erteilt
 *   einen Zugriff oder aktiviert eine Regel.
 * - **Ohne Fenster:** Jede zielt auf die Umgebung des Aufrufers und braucht kein Fenster. `list` und `simulate` lesen
 *   auch nichts aus der App (`needsApp: false`).
 */
import * as v from 'valibot'
import {
  ecsInspect as publicInspect,
  ecsList as publicList,
  ecsSimulate as publicSimulate
} from '../../studio/ecs-operations'
import { markingGapSchema } from '../../studio/marking-contract'
import { productViewSchema } from '../../studio/product-model'
import { defineOperation } from '../define-operation'
import { ECS_READ_REASONS, ECS_REASONS } from './ecs-reasons'

const useCase = 'understand-and-change-the-product-model'

/** Die Kennung des Produktmodells der Umgebung, neben den öffentlichen Definitionen. */
const ECS_MODEL_ID = 'studio:model'

const version = v.optional(v.literal(1))
const modelMeta = { version: v.literal(1), id: v.literal(ECS_MODEL_ID) }
const { expected, active, model } = productViewSchema.entries

export const ecsListOperation = defineOperation({
  id: 'ecs.list',
  useCase,
  access: 'view',
  effect: 'read',
  needsApp: false,
  input: publicList.input,
  output: publicList.output,
  reasons: {},
  description:
    'Lists the registered component and system definitions with their versions. Use an id with ecs_inspect. ' +
    'Works without a window.'
})

export const ecsInspectOperation = defineOperation({
  id: 'ecs.inspect',
  useCase,
  access: 'see',
  effect: 'read',
  needsApp: true,
  input: v.strictObject({
    ...publicInspect.input.entries,
    id: v.optional(v.picklist([...publicInspect.input.entries.id.wrapped.options, ECS_MODEL_ID]))
  }),
  output: v.union([...publicInspect.output.options, v.strictObject({ ...modelMeta, ...productViewSchema.entries })]),
  reasons: ECS_READ_REASONS,
  example: { id: ECS_MODEL_ID },
  description:
    'Inspects one definition: the standard decision table (default), a supplied draft in source, or the component ' +
    'studio:candidate. With id "studio:model" the product model of your environment: its content, the expected ' +
    'revision for ecs_edit and the active copy. Does not accept source with studio:model. Works without a window.'
})

export const ecsEditOperation = defineOperation({
  id: 'ecs.edit',
  useCase,
  access: 'control',
  effect: 'write',
  needsApp: true,
  // `expected` ist Pflicht: `null` nur, solange es noch kein Modell gibt. So wirkt ein doppelter Auftrag nie zweimal.
  input: v.strictObject({ version, expected, gap: markingGapSchema }),
  output: v.strictObject({ ...modelMeta, changed: v.boolean(), expected, copy: model.entries.copy, active }),
  reasons: ECS_REASONS,
  example: { expected: { revision: 3, version: '<version>' }, gap: 32 },
  description:
    'Saves a new minimum gap in the copy of the marking rule in the product model of your environment, as a new ' +
    'revision. Pass expected from ecs_inspect with id "studio:model" (null if there is no model yet); if the model ' +
    'changed since, nothing is written and the reason is revision-changed. Does not activate the copy. ' +
    'Every change keeps the whole model as a revision forever; once the history is full, nobody can save any more, ' +
    'not even the user (model-full). So try values with ecs_simulate and save only the final one. ' +
    'Works without a window.'
})

export const ecsSimulateOperation = defineOperation({
  id: 'ecs.simulate',
  useCase,
  access: 'view',
  effect: 'read',
  needsApp: false,
  input: publicSimulate.input,
  output: publicSimulate.output,
  reasons: {},
  example: { top: 95, second: 64, keyed: true },
  description:
    'Simulates the marking decision on the scores you pass, with the standard table or a draft in source, and ' +
    'returns the matching row with the ordered checks. ' +
    'second must not be greater than top; both take at most one decimal place. ' +
    'Isolated: reads no project and changes nothing. Works without a window.'
})
