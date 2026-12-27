/**
 * Kurztyp `budget`: Tagesplanung (agent-driven-interactions/43, specs/mcp/README.md „Zeit verteilen“). Eingabe
 * `minutes` und `tasks` mit `id`, `label` und Dauer; Ergebnis `minutes` und die geordneten `taskIds`, keine
 * Doppelung, nichts über dem Budget. Der Nutzer darf das Budget ändern: `minutes` der Antwort ist sein Wert,
 * ohne Änderung der des Agenten; der Inhalt behält das ursprüngliche Budget.
 *
 * Im App-Rahmen ist budget ein Compose-Baum aus zwei Blättern mit den Feldnamen der Antwort als IDs: ein Slider
 * `minutes` (optional: ohne ihn gilt das Budget des Agenten) und ein Plan `taskIds` mit dem Budget als
 * Zeitrahmen. So laufen Entwurf, Checkpoint, Senden und Vorschau über die Werte aus Ticket 11. Die Beschriftungen
 * im Baum sind nur IDs; Wörter kommen erst in der Oberfläche dazu (`BudgetBlock.vue`). Kein Start eines Auftrags.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { filledText, localIdSchema } from '../ids'
import { breach } from '../reasons'
import { firstRepeat } from './choice'
import { PLAN_MINUTES, planLimitOf } from './compose-plan'
import { answerPathProblem, composePayloadOf, leafOf, type ComposeNode } from './compose-tree'
import type { QuickType } from './quick-type'

const minutes = v.pipe(v.number(), v.safeInteger(), v.minValue(PLAN_MINUTES.min), v.maxValue(PLAN_MINUTES.max))

const budgetContent = v.strictObject({
  type: v.literal('budget'),
  minutes,
  tasks: v.pipe(
    v.array(v.strictObject({ id: localIdSchema, label: filledText(200), minutes })),
    v.minLength(1),
    v.maxLength(50)
  )
})

type BudgetContent = v.InferOutput<typeof budgetContent>

/** Die Blatt-IDs des Baums, zugleich die Felder der Antwort. */
export const BUDGET_FIELDS = { minutes: 'minutes', tasks: 'taskIds' } as const

/** Der Baum, den der Baustein zeigt: Budget als Slider, Aufgaben als Plan mit dem Budget als Zeitrahmen. */
const budgetTreeOf = (content: Pick<BudgetContent, 'minutes' | 'tasks'>): ComposeNode[] => [
  {
    kind: 'slider',
    id: BUDGET_FIELDS.minutes,
    label: BUDGET_FIELDS.minutes,
    min: PLAN_MINUTES.min,
    max: PLAN_MINUTES.max,
    optional: true
  },
  {
    kind: 'plan',
    id: BUDGET_FIELDS.tasks,
    label: BUDGET_FIELDS.tasks,
    items: content.tasks.map(({ id, label, minutes: duration }) => ({ id, label, minutes: duration })),
    limit: { minutes: content.minutes, leafId: BUDGET_FIELDS.minutes }
  }
]

/**
 * Die Antwort zu einem Entwurf: das gewählte oder ursprüngliche Budget und die geordneten Aufgaben; `undefined`,
 * solange keine Aufgabe gewählt ist oder die Auswahl über dem Budget liegt. Dieselbe Rechnung im Host, im Rahmen
 * und in der Vorschau.
 */
export function budgetPayloadOf(
  nodes: readonly ComposeNode[],
  values: unknown
): { minutes: number; taskIds: string[] } | undefined {
  const payload = composePayloadOf(nodes, values)
  const plan = leafOf(nodes, BUDGET_FIELDS.tasks)
  const taskIds = payload?.[BUDGET_FIELDS.tasks]
  if (!payload || plan?.kind !== 'plan' || !Array.isArray(taskIds)) return undefined
  const limit = planLimitOf(plan, payload)
  return limit === undefined ? undefined : { minutes: limit, taskIds }
}

export const budgetType: QuickType<'budget', BudgetContent> = {
  type: 'budget',
  content: budgetContent,
  rules(content) {
    const twice = firstRepeat(content.tasks.map((task) => task.id))
    return twice === undefined ? undefined : breach(`/content/tasks/${twice}/id`, 'unique_ids')
  },
  title: () => undefined,
  checkAnswer(content, payload, base) {
    if (!Object.hasOwn(payload, BUDGET_FIELDS.minutes)) return breach(`${base}/${BUDGET_FIELDS.minutes}`, 'required')
    const problem = answerPathProblem(budgetTreeOf(content), payload, base)
    return problem && breach(problem.path, problem.rule)
  },
  fitsSchema: () => false,
  frame: (content) => ({ question: { id: 'values', options: [] }, compose: budgetTreeOf(content) }),
  answer: (content, selection) =>
    isRecord(selection) ? budgetPayloadOf(budgetTreeOf(content), selection['values']) : undefined
}
