/**
 * Eigene Vorlagen lesen und prüfen (agent-driven-interactions/23; Q48, sicherheit.md „Auch lokale Teamvorlagen und
 * importierte Artefakte sind fremder Code“). Persönliche und Projektvorlagen aus den App-Daten und Teamvorlagen aus
 * dem Repository gehen bei jedem Lesen durch dieselbe Prüfung, beim Auflisten wie bei der Verwendung; eine Datei
 * im Repository kann sich jederzeit ändern. Rein, ohne Dateisystem.
 *
 * Die Prüfung: Form der Vorlage (Valibot), Herkunft und ID passen zum Ort (`team.…` nur aus dem Repository), Inhalt
 * wie bei create_interaction (`readContent`, Kurztyp, Zweck und Modus), ersetzbare Felder im Inhalt, dann die
 * Fachdaten wie in der Veröffentlichungsprüfung (`checkContentModel`) mit einem Bericht in derselben Form (12). Ein
 * Kurztyp hat weder Paket noch Gast (Q89): Pfade, Ressourcen, Antwortweg und Prüflauf stehen als `not_applicable`
 * darin. Eine Custom-Seite und eine Komponente sind als Vorlage `unsupported`.
 */
import * as v from 'valibot'
import { EVENT_KINDS } from '../events'
import { counterSchema, filledText } from '../ids'
import { readContent } from '../interaction'
import { checkContentModel } from '../model-check'
import { blocksPublication, publicationReport, type PublicationReport } from '../publication-report'
import { defaultPurpose, resolveFraming, WAIT_MODES } from '../purposes'
import { quickTypeOf } from '../quick'
import { inputBreach, refuse, type Refusal } from '../reasons'
import { templateBlockOf } from './clean'
import { TEMPLATE_GOALS, USER_TEMPLATE_SCOPES, type InteractionTemplate, type UserTemplateScope } from './template'

/** Höchstens so viele eigene Vorlagen je Herkunft. */
export const MAX_USER_TEMPLATES = 100

/** Die ID einer eigenen Vorlage: Herkunft, Punkt, Name aus `slugOf`; so trifft sie nie eine der App. */
const USER_ID = /^(personal|project|team)\.[a-z0-9][a-z0-9-]{0,39}$/

const userTemplateSchema = v.strictObject({
  id: v.pipe(v.string(), v.regex(USER_ID)),
  version: counterSchema,
  origin: v.picklist(USER_TEMPLATE_SCOPES),
  goal: v.picklist(TEMPLATE_GOALS),
  title: filledText(200),
  useCase: filledText(500),
  keywords: v.pipe(v.array(v.pipe(v.string(), v.maxLength(40))), v.maxLength(20)),
  mode: v.picklist(WAIT_MODES),
  content: v.unknown(),
  fields: v.pipe(v.array(v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))), v.maxLength(50)),
  returns: v.strictObject({
    kind: v.picklist(EVENT_KINDS.filter((kind) => kind === 'answer' || kind === 'quiz_result' || kind === 'request')),
    fields: v.pipe(v.string(), v.maxLength(2_000)),
    example: v.record(v.string(), v.unknown())
  })
})

type TemplateCheck =
  | { template: InteractionTemplate; report: PublicationReport }
  | Refusal<'invalid_input' | 'unsupported' | 'limit_exceeded' | 'check_failed'>

/** Prüft eine gelesene Vorlage für den Ort `origin`; nur ein bestandener Bericht ergibt eine Vorlage. */
export function checkTemplate(raw: unknown, origin: UserTemplateScope): TemplateCheck {
  const read = v.safeParse(userTemplateSchema, raw)
  if (!read.success) return inputBreach(read.issues)
  const stored = read.output
  if (stored.origin !== origin) return refuse('invalid_input', '/origin')
  if (!stored.id.startsWith(`${origin}.`)) return refuse('invalid_input', '/id')
  const content = readContent(stored.content)
  if (!('content' in content)) return content
  // Wie beim Speichern (`clean.ts`): Eine Komponente trüge ihre Definition aus einer anderen Umgebung mit (I5).
  if (!quickTypeOf(content.content.type) || templateBlockOf(content.content.type))
    return refuse('unsupported', '/content/type')
  const framing = resolveFraming({ purpose: stored.goal, mode: stored.mode }, content.content.type)
  if ('reason' in framing) return framing
  // Wie im Controller: Typen mit eigenem Zweck nur mit ihm und informierend, alle anderen sind Entscheidungen.
  const own = defaultPurpose(content.content.type)
  if (framing.purpose !== own) return refuse('unsupported', '/goal')
  if (own !== 'decision' && framing.mode !== 'informational') return refuse('unsupported', '/mode')
  const foreign = stored.fields.findIndex((field) => field === 'type' || !(field in content.content))
  if (foreign >= 0) return refuse('invalid_input', `/fields/${foreign}`)
  const report = publicationReport({
    paths: { skipped: 'not_applicable' },
    resources: { skipped: 'not_applicable' },
    answer: { skipped: 'not_applicable' },
    model: checkContentModel(content.content),
    render: { skipped: 'not_applicable' }
  })
  if (blocksPublication(report)) return { ...refuse('check_failed'), check: report }
  return { template: { ...stored, content: content.content }, report }
}

/** Die neueste Fassung je ID, in der Reihenfolge des ersten Auftretens. */
export function latestOf(templates: readonly InteractionTemplate[]): InteractionTemplate[] {
  const latest = new Map<string, InteractionTemplate>()
  for (const template of templates) {
    const known = latest.get(template.id)
    if (!known || known.version < template.version) latest.set(template.id, template)
  }
  return [...latest.values()]
}
