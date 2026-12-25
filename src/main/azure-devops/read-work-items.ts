/**
 * Was ein Abruf aus Azure DevOps liest: alle offenen Work Items eines Projekts (azure-devops/03), Zustände je Art, dann
 * Nummern, dann welche Textfelder der Prozess hat (azure-devops/05) und Pakete; danach einzeln, was aus den Dateien in
 * der Abfrage fehlt (azure-devops/04). Es kommt alles oder ein Grund, nie ein Teil.
 */
import type { AzureConnection } from '../../shared/azure-devops/connection'
import type { FetchProgress, FetchReason } from '../../shared/azure-devops/backlog'
import {
  isClosedCategory,
  WORK_ITEMS_AT_ONCE,
  type AzureAnswer,
  type AzureDevOps,
  type WorkItem,
  type WorkItemStanding,
  type WorkItemType
} from '../ports/azure-devops'

/** Höchstens so viele Work Items je Abruf (Entscheidung 15 im Plan). */
const WORK_ITEM_LIMIT = 2000

interface OpenItem {
  item: WorkItem
  category: string | undefined
}

/**
 * Wo ein Work Item steht, das in der Abfrage fehlt. Nur `closed` hat der Dienst ausdrücklich als erledigt gemeldet.
 * `unseen`: Er nennt es nicht oder mit einem Zustand, den Minimap nicht einordnen kann. Rechte gelten je Bereich, also
 * kann es für diesen Nutzer nur unsichtbar sein.
 */
type Standing = 'closed' | 'open' | 'unseen'

/** `revision` fehlt, wenn der Dienst sie nicht nennt. */
interface MissingItem {
  id: number
  standing: Standing
  revision: number | undefined
}

interface WorkItemsRead {
  open: OpenItem[]
  missing: MissingItem[]
  /** Wo diese Work Items jetzt stehen. */
  standings(ids: readonly number[]): Promise<Read<MissingItem[]>>
}

/** Die Kategorie des Zustands: Derselbe Name kann je Art etwas anderes heißen. */
function categories(types: readonly WorkItemType[]) {
  const byType = new Map(
    types.map(({ name, states }) => [name, new Map(states.map((state) => [state.name, state.category]))])
  )
  return ({ type = '', state = '' }: Pick<WorkItemStanding, 'type' | 'state'>): string | undefined =>
    byType.get(type)?.get(state)
}

const OPEN_CATEGORIES: readonly (string | undefined)[] = ['Proposed', 'InProgress', 'Resolved']

function standingOf(category: string | undefined): Standing {
  if (isClosedCategory(category)) return 'closed'
  return OPEN_CATEGORIES.includes(category) ? 'open' : 'unseen'
}

interface Reading {
  azure: AzureDevOps
  connection: AzureConnection
  /** So nennt der Dienst das Projekt in seinen Work Items. */
  projectName: string
  signal: AbortSignal
  /** Ob die Verbindung noch bestätigt ist: Sonst geht kein weiterer Aufruf an den Dienst. */
  allowed(): Promise<boolean>
  progress(now: FetchProgress): void
  /** Die Nummern der Work Items, zu denen eine eigene Datei liegt. */
  known(): Promise<number[]>
}

type Read<T> = { value: T } | { reason: FetchReason }
type Ask = <T>(call: () => Promise<AzureAnswer<T>>) => Promise<Read<T>>

/** Liest `ids` einzeln nach: Dass eines in der Abfrage fehlt, heißt noch nicht, dass es erledigt ist. */
async function readMissing(
  { azure, connection, projectName, signal }: Reading,
  asked: Ask,
  ids: readonly number[],
  categoryOf: ReturnType<typeof categories>
): Promise<Read<MissingItem[]>> {
  const missing: MissingItem[] = []
  const project = projectName.toLowerCase()
  while (missing.length < ids.length) {
    const batch = ids.slice(missing.length, missing.length + WORK_ITEMS_AT_ONCE)
    const read = await asked(() => azure.workItemStandings(connection, batch, signal))
    if ('reason' in read) return read
    // Die Kategorien gelten nur für Work Items dieses Projekts.
    const own = read.value.filter((item) => item.project?.toLowerCase() === project)
    const byId = new Map(own.map((item) => [item.id, item]))
    for (const id of batch) {
      const item = byId.get(id)
      missing.push({ id, standing: item ? standingOf(categoryOf(item)) : 'unseen', revision: item?.revision })
    }
  }
  return { value: missing }
}

export async function readWorkItems(reading: Reading): Promise<Read<WorkItemsRead>> {
  const { azure, connection, signal, allowed, progress, known } = reading
  const asked: Ask = async (call) => ((await allowed()) ? call() : { reason: 'changed' })

  const types = await asked(() => azure.workItemTypes(connection, signal))
  if ('reason' in types) return types
  const ids = await asked(() => azure.openWorkItemIds(connection, types.value, WORK_ITEM_LIMIT + 1, signal))
  if ('reason' in ids) return ids
  if (ids.value.length > WORK_ITEM_LIMIT) return { reason: 'too-many' }

  const items: WorkItem[] = []
  const total = ids.value.length
  progress({ done: 0, total })
  const texts = total === 0 ? { value: [] } : await asked(() => azure.workItemTextFields(connection, signal))
  if ('reason' in texts) return texts
  while (items.length < total) {
    const batch = ids.value.slice(items.length, items.length + WORK_ITEMS_AT_ONCE)
    const read = await asked(() => azure.workItems(connection, batch, texts.value, signal))
    if ('reason' in read) return read
    const byId = new Map(read.value.map((item) => [item.id, item]))
    const found = batch.flatMap((id) => byId.get(id) ?? [])
    if (found.length < batch.length) return { reason: 'unavailable' }
    items.push(...found)
    progress({ done: items.length, total })
  }
  const categoryOf = categories(types.value)
  // Seit der Abfrage kann eines erledigt worden sein.
  const open = items.map((item) => ({ item, category: categoryOf(item) }))
  const queried = new Set(ids.value)
  const absent = (await known()).filter((id) => !queried.has(id))
  const standings: WorkItemsRead['standings'] = (some) => readMissing(reading, asked, some, categoryOf)
  const missing = await standings(absent)
  if ('reason' in missing) return missing
  return {
    value: { open: open.filter(({ category }) => !isClosedCategory(category)), missing: missing.value, standings }
  }
}
