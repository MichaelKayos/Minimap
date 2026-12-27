/** Die Pläne eines Features für die Projektkarte (projektkarte/09). Liest nur; geschrieben werden Pläne von Skills. */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { FeaturePlan } from '../../shared/project-map'
import type { Ticket } from '../../shared/workflow/model'
import {
  isBlank,
  linkRequirements,
  OUTCOME_GATE,
  readPlan,
  readTicket,
  ticketsOfPlan,
  type PlanGate
} from '../../shared/workflow/plan-trace'
import type { EnvironmentFiles, Refused } from '../ports/environment-files'

type BoardTicket = Pick<Ticket, 'path' | 'number' | 'title' | 'markdown'>
type Files = Pick<EnvironmentFiles, 'list' | 'readText'>

const gateRow = ({ id, verdict, evidence }: PlanGate) => ({
  id,
  verdict: isBlank(verdict) && verdict !== 'unbekannt' ? '' : verdict,
  evidenced: !isBlank(evidence)
})

/** Ein Plan ohne Kennungen zählt nicht. */
function featurePlan(path: string, text: string, tickets: readonly BoardTicket[]): FeaturePlan | undefined {
  const plan = readPlan(text)
  if (!plan.requirements.length) return undefined
  const own = ticketsOfPlan(
    path,
    tickets.map((ticket) => readTicket(ticket.markdown, ticket.path))
  )
  const byPath = new Map<string, BoardTicket>(tickets.map((ticket) => [ticket.path, ticket]))
  const rows = plan.gates.map(gateRow)
  return {
    path,
    title: plan.title,
    requirements: linkRequirements(plan, own).map((row) => ({
      ...row,
      tickets: row.tickets.map(({ file, criteria, proven }) => {
        const { number = '', title = file } = byPath.get(file) ?? {}
        return { path: file, number, title, criteria, proven }
      })
    })),
    gates: rows.filter((row) => row.id !== OUTCOME_GATE),
    outcome: rows.find((row) => row.id === OUTCOME_GATE)
  }
}

/** Alle Pläne unter `<feature>/specs/`, nach Dateiname. Fehlt der Ordner, gibt es keine. */
export async function readFeaturePlans(
  files: Files,
  environment: AbsolutePath,
  feature: EntryPath,
  tickets: readonly BoardTicket[]
): Promise<{ plans: FeaturePlan[] } | Refused<'unavailable'>> {
  const folder = childEntry(feature, 'specs')
  const entries = await files.list(environment, folder)
  if (!Array.isArray(entries)) return entries.reason === 'missing' ? { plans: [] } : { reason: 'unavailable' }
  const plans: FeaturePlan[] = []
  const names = entries.filter(({ kind, name }) => kind === 'file' && name.endsWith('.md')).map(({ name }) => name)
  for (const name of names.sort()) {
    const path = childEntry(folder, name)
    const read = path && (await files.readText(environment, path))
    // Zwischen Auflisten und Lesen gelöscht: kein Plan mehr.
    if (!read || ('reason' in read && read.reason === 'missing')) continue
    if ('reason' in read) return { reason: 'unavailable' }
    const plan = featurePlan(path, read.text, tickets)
    if (plan) plans.push(plan)
  }
  return { plans }
}
