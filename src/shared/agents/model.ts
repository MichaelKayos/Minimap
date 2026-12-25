/**
 * Das Verhalten eines Minimap-Agenten als Daten (agents-actors-and-personas/71, M2, E152): ein Baum aus dem
 * geschlossenen Satz von sieben Knoten und einer geschlossenen Liste von Prädikaten. Kein Code, keine Ausdrücke. Rein.
 *
 * - **Tatsache oder Ereignis:** Eine Tatsache steht im Weltbild, ein Ereignis gilt nur in seinem Takt. Weil jeder Takt
 *   den Baum von oben auswertet, liefe ein Ast mit einem Ereignis vor `read` oder `think` nie weiter; `readBehavior`
 *   lehnt ihn ab.
 * - **Kennung:** Jeder Knoten mit Wirkung hat eine feste `id`. Mit der Nachricht, um die es geht, ergibt sie den
 *   Schlüssel seiner Wirkung (`tick.ts`), unabhängig von seinem Platz im Baum.
 */
import * as v from 'valibot'
import { AGENT_OPERATIONS } from '../agent-api/catalog'
import { AGENT_PREDICATES, type AgentPredicate } from '../contract/minimap-agents'
import { profileIdSchema } from '../agent-profiles/model'

/** Je Prädikat, ob es eine Tatsache des Weltbilds ist oder ein Ereignis nur dieses Takts. */
const PREDICATE_KINDS: Readonly<Record<AgentPredicate, 'fact' | 'event'>> = {
  'message-received': 'event',
  'message-unanswered': 'fact',
  'brain-connected': 'fact',
  'thought-ended': 'fact',
  'thought-succeeded': 'fact'
}

/** Die Vorlagen für `reply`; ihre Texte stehen im Katalog (`agentMessages.shipped.replies`). */
export const REPLY_TEMPLATES = ['view-and-offer', 'offer', 'answer', 'thought-failed'] as const
export type ReplyTemplate = (typeof REPLY_TEMPLATES)[number]

/** Was `read` lesen darf: die lesenden Operationen der Agenten-API ohne Bild. */
const readable: readonly string[] = AGENT_OPERATIONS.filter(({ effect, image }) => effect === 'read' && !image).map(
  ({ id }) => id
)

export type BehaviorNode =
  | { type: 'selector' | 'sequence'; children: BehaviorNode[] }
  | { type: 'fact'; predicate: AgentPredicate; negate?: boolean | undefined }
  | { type: 'read'; id: string; operation: string }
  | { type: 'reply'; id: string; template: ReplyTemplate }
  | { type: 'think'; id: string }
  | { type: 'wait' }

const control = (type: 'selector' | 'sequence') =>
  v.strictObject({
    type: v.literal(type),
    children: v.pipe(v.array(v.lazy(() => nodeSchema)), v.minLength(1), v.maxLength(100))
  })

const nodeSchema: v.GenericSchema<BehaviorNode> = v.variant('type', [
  control('selector'),
  control('sequence'),
  v.strictObject({
    type: v.literal('fact'),
    predicate: v.picklist(AGENT_PREDICATES),
    negate: v.optional(v.boolean())
  }),
  v.strictObject({
    type: v.literal('read'),
    id: profileIdSchema,
    operation: v.pipe(
      v.string(),
      v.check((name) => readable.includes(name))
    )
  }),
  v.strictObject({ type: v.literal('reply'), id: profileIdSchema, template: v.picklist(REPLY_TEMPLATES) }),
  v.strictObject({ type: v.literal('think'), id: profileIdSchema }),
  v.strictObject({ type: v.literal('wait') })
])

function nodesOf(node: BehaviorNode): BehaviorNode[] {
  return 'children' in node ? [node, ...node.children.flatMap(nodesOf)] : [node]
}

const isEvent = (node: BehaviorNode) => node.type === 'fact' && PREDICATE_KINDS[node.predicate] === 'event'

/** Steht in einer Sequenz ein Ereignis vor einem Ast, der über den Takt hinaus wartet? */
function waitsAfterEvent(node: BehaviorNode): boolean {
  if (node.type !== 'sequence') return false
  const first = node.children.findIndex((child) => nodesOf(child).some(isEvent))
  return first >= 0 && node.children.slice(first).some((child) => nodesOf(child).some(isLasting))
}
const isLasting = ({ type }: BehaviorNode) => type === 'read' || type === 'think'

/**
 * Prüft den ganzen Baum, auch Äste, die kein Ereignis je erreicht. Ein unbekannter Knoten ist ein sichtbarer Fehler
 * („Verhalten fehlerhaft“), nie stille Untätigkeit.
 */
export function readBehavior(tree: unknown): BehaviorNode | { reason: 'behavior-invalid' } {
  const parsed = v.safeParse(nodeSchema, tree)
  if (!parsed.success) return { reason: 'behavior-invalid' }
  const nodes = nodesOf(parsed.output)
  const ids = nodes.flatMap((node) => ('id' in node ? [node.id] : []))
  const invalid = new Set(ids).size < ids.length || nodes.some(waitsAfterEvent)
  return invalid ? { reason: 'behavior-invalid' } : parsed.output
}

/** Ein Agent, wie die Laufzeit ihn bekommt. */
export interface AgentDefinition {
  readonly id: string
  readonly name: string
  /** `shipped`: im Paket der App, ab Werk aktiv (M10); `project`: aus Projektdateien, erst nach der Aktivierung. */
  readonly origin: 'shipped' | 'project'
  /** Das Profil, wie die Aktivierung es deckt; beim mitgelieferten leer. */
  readonly profile?: string | undefined
  /** Der Baum, ungeprüft. */
  readonly tree: unknown
}
