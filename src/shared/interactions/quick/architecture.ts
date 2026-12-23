/**
 * Kurztyp `architecture`: ein C4-Modell betrachten (agent-driven-interactions/50, specs/gestaltung-c4.md, Kurzformat
 * in specs/mcp/quick.mjs). Der Inhalt sind die Modellfelder aus Ticket 49 neben `type`; die Fachregeln prüft
 * `readC4Model`, ihre Regel kommt als Korrekturregel des Kurzformats (`C4_INPUT_RULES`) mit Pfad ab `/content`.
 *
 * Zweck `report`, Modus `informational` (`purposes.ts`): Betrachten, Zoomen und Navigieren durch die Ebenen sind
 * keine Antwort und zählen nicht. Darum gibt es keine Auswahl, keine Nutzlast und kein eigenes Nutzschema; der
 * Baustein bekommt das Modell über `frame` und hält Sicht, Auswahl und Zoom selbst.
 */
import * as v from 'valibot'
import { c4ModelEntries, type C4Model, type C4Rule } from '../c4/model'
import { readC4Model } from '../c4/read'
import { breach, type InputRule } from '../reasons'
import type { QuickType } from './quick-type'

const architectureContent = v.strictObject({ type: v.literal('architecture'), ...c4ModelEntries })

type ArchitectureContent = v.InferOutput<typeof architectureContent>

/**
 * Die Regel des C4-Modells als Korrekturregel des Kurzformats. Die genaue C4-Regel bleibt in Ticket 49; der Agent
 * bekommt die Stelle und eine Regel aus der geschlossenen Menge `INPUT_RULES`.
 */
export const C4_INPUT_RULES = {
  form: 'invalid_value',
  too_large: 'too_long',
  duplicate_id: 'unique_ids',
  unknown_parent: 'known_option',
  wrong_level: 'invalid_value',
  parent_cycle: 'invalid_value',
  missing_technology: 'required',
  invalid_source: 'pattern',
  instance_ref: 'known_option',
  unknown_endpoint: 'known_option',
  wrong_scope: 'invalid_value',
  missing_environment: 'required',
  duplicate_member: 'unique_ids',
  unknown_member: 'known_option',
  member_kind: 'allowed_value',
  outside_boundary: 'invalid_value',
  outside_environment: 'invalid_value',
  missing_focus: 'required',
  empty_flow: 'too_few',
  unknown_relation: 'known_option',
  hidden_link_end: 'invalid_value',
  repeated_link: 'unique_ids'
} as const satisfies Record<C4Rule, InputRule>

/** Das Modell ohne `type`, wie Ticket 49 es liest. */
const modelOf = ({ type: _type, ...model }: ArchitectureContent): C4Model => model

export const architectureType: QuickType<'architecture', ArchitectureContent> = {
  type: 'architecture',
  content: architectureContent,
  rules(content) {
    const read = readC4Model(modelOf(content))
    return 'reason' in read ? breach(`/content${read.path}`, C4_INPUT_RULES[read.rule]) : undefined
  },
  title: (content) => content.title.trim().slice(0, 200),
  // Eine Ansicht hat keine Antwort: Jede Nutzlast ist unzulässig.
  checkAnswer: (_content, _payload, base) => breach(base, 'invalid_value'),
  fitsSchema: () => false,
  frame: (content) => ({
    question: { id: 'architecture', text: content.title, options: [] },
    architecture: modelOf(content)
  }),
  answer: () => undefined
}
