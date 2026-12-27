/** Teams und ihre Backlogs, wie `az devops team list` und `az devops invoke` sie nennen (azure-devops/14). */
import * as v from 'valibot'
import { teamIdSchema } from '../../../shared/azure-devops/teams'

export const teamsAnswer = v.array(v.object({ id: teamIdSchema, name: v.string() }))

/** `null`: Das Projekt trennt seine Teams über ein eigenes Feld; das steht in keiner Datei. */
export const teamAreasAnswer = v.pipe(
  v.object({
    field: v.object({ referenceName: v.string() }),
    values: v.array(v.object({ value: v.string(), includeChildren: v.boolean() }))
  }),
  v.transform(({ field, values }) =>
    field.referenceName.toLowerCase() === 'system.areapath'
      ? values.map(({ value, includeChildren }) => ({ path: value, children: includeChildren }))
      : null
  )
)

/** Der Pfad steht ohne das Projekt da: leer für dessen oberste Iteration, sonst etwa `\Iteration 1`. */
export const teamIterationAnswer = v.pipe(
  v.object({ backlogIteration: v.object({ path: v.string() }) }),
  v.transform(({ backlogIteration }) => backlogIteration.path.replace(/^\\/, ''))
)
