/**
 * Aus einer Vorlage eine Anlage (agent-driven-interactions/13, vertrag.md `create_from_template(id, version, data,
 * requestKey)`): Ohne `data` gilt das Beispiel. Mit `data` stehen die freigegebenen Felder nur so im Inhalt, wie
 * `data` sie nennt (eine Empfehlung des Beispiels passt nicht zu fremden Optionen); die übrigen bleiben. Was
 * herauskommt, ist eine gewöhnliche Eingabe für create_interaction mit Zweck und Modus der Vorlage; Form, Fachregeln
 * und Idempotenz prüft danach derselbe Weg wie bei create_interaction.
 *
 * - Ein Feld, das die Vorlage nicht freigibt (auch `type`), ist `invalid_input` an `/data/<Feld>` (`unknown_field`).
 * - Ein Fehler im Inhalt zeigt mit `pathInData` auf `/data/…` statt auf `/content/…`, denn der Agent schrieb `data`.
 * - Der requestKey gilt wie bei create_interaction (gleicher Schlüssel, gleiche Daten: dieselbe Seite); beide
 *   Werkzeuge teilen sich die Schlüssel, weil create_from_template eine Anlage über create_interaction ist.
 */
import { breach, type Refusal } from '../reasons'
import type { InteractionTemplate } from './template'

/** Die Eingabe für create_interaction, noch ungeprüft. */
interface TemplateCreate {
  requestKey: string
  purpose: InteractionTemplate['goal']
  mode: InteractionTemplate['mode']
  content: Record<string, unknown>
  waitMs?: number | undefined
}

interface Instance {
  requestKey: string
  data?: Readonly<Record<string, unknown>> | undefined
  waitMs?: number | undefined
}

export function instantiateTemplate(
  template: InteractionTemplate,
  { requestKey, data, waitMs }: Instance
): TemplateCreate | Refusal<'invalid_input'> {
  const foreign = Object.keys(data ?? {}).find((key) => !template.fields.includes(key))
  if (foreign !== undefined)
    return breach(`/data/${foreign.replaceAll('~', '~0').replaceAll('/', '~1')}`, 'unknown_field')
  const fixed = Object.entries(template.content).filter(([key]) => !template.fields.includes(key))
  return {
    requestKey,
    purpose: template.goal,
    mode: template.mode,
    content: data === undefined ? structuredClone(template.content) : { ...Object.fromEntries(fixed), ...data },
    ...(waitMs !== undefined && { waitMs })
  }
}

/** Ein Feldpfad unter `/content` als Pfad in `data`; andere Pfade bleiben. */
export const pathInData = (path: string | undefined): string | undefined =>
  path?.startsWith('/content/') ? `/data${path.slice('/content'.length)}` : path
