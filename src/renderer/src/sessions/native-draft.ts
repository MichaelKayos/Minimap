import {
  draftAccess,
  draftRevision,
  narrowerChoice,
  savedOptions,
  type DraftAccess,
  type SavedDraft
} from '../../../shared/sessions/native-draft'
import { narrowerAccess } from '../../../shared/sessions/native-values'
import type { Draft } from './native-queue'
import { pendingPlanStart } from './native-plan'
import { editedId, includeReplaced, manualStart, queueKeys } from './native-queue-edits'

type Waiting = SavedDraft['items'][number]
type LocalQueue = Draft['queue']['items']
/** Der Inhalt einer Fassung; `access` steht auf der Platte in ihrer Kennung. */
type Content = Omit<SavedDraft, 'revision'> & { access?: DraftAccess | undefined }

/** Bei der Wahl kann die Gegenseite noch die Kennung von vor einer Wiederholung kennen.
 * Nur der ausdrückliche Wechsel der Kennung verbindet zwei Einträge, nie gleicher Text. */
export function currentAttempts(
  queue: Draft['queue'],
  rows: SavedDraft['items'],
  sent: ReadonlyMap<string, string>,
  source: 'previous' | 'stored' = 'stored'
) {
  const { attempts, items } = queue
  if (!attempts) return rows
  const current = new Map(items.map((item) => [item.id, item]))
  const result: Waiting[] = []
  for (const row of rows) {
    const id = attempts.get(row.id)
    if (!id) {
      result.push(row)
      continue
    }
    // Eine übereinstimmende Bearbeitung kann unabhängig von der Fassung vor dem Start vorliegen.
    const same = source === 'stored' && (sameItem(current.get(id), row) || sent.get(id) === row.text)
    if (sent.has(row.id) && !same) result.push(row)
    else if (!rows.some((other) => other.id === id && sameItem(other, row))) result.push({ ...row, id })
  }
  return result
}

/** Fremde Ergänzungen behalten ihren Platz. Die gemeinsamen Einträge stehen
 * bei lokaler Wahl in der hier festgelegten Reihenfolge. */
export function localOrder(local: LocalQueue, merged: LocalQueue) {
  const key = queueKeys(local, merged)
  const byId = new Map(merged.map((item) => [key(item.id), item]))
  const ordered = local.map((item) => byId.get(key(item.id))).filter((item) => item !== undefined)
  const common = new Set(ordered.map((item) => item.id))
  let index = 0
  return merged.map((item) => (common.has(item.id) ? ordered[index++]! : item))
}

function localTask(row: Waiting) {
  return { ...row, options: { ...row.options }, references: row.references.map((ref) => ({ ...ref })), attachments: [] }
}

/** Eine alte Kennung belegt hier nur den anderen Wortlaut im Verlauf. Die Entscheidung
 * ändert weder die aktuelle Eingabe noch die übrigen Aufträge. */
export function decideRecovery(queue: Draft['queue'], row: Waiting, keep: boolean) {
  const index = queue.recovery?.indexOf(row) ?? -1
  if (index < 0 || !queue.recovery || queue.sending) return
  queue.recovery.splice(index, 1)
  if (!keep) return
  queue.waiting = null
  if (!queue.items.length) queue.failed = false
  queue.items.push({ ...localTask(row), id: editedId(row.id, true) })
}

/** Der Verlauf und ein noch laufender Start belegen, welchen Wortlaut der Auftrag hatte.
 * Beim Wiederöffnen kann selbst der lokale Store noch die alte Fassung enthalten.
 * Bei laufender Wahl bleiben nachvollziehbare Änderungen in der normalen
 * Gegenüberstellung. Eine schon getroffene Entscheidung bleibt bestehen. */
export function separateRecovery(
  queue: Draft['queue'],
  rows: SavedDraft['items'],
  sent: ReadonlyMap<string, string>,
  turns: ReadonlyMap<string, { provisional: boolean }>,
  previous?: SavedDraft['items']
) {
  const starting = queue.sending ? queue.items[0] : undefined
  function offered(row: Waiting) {
    if (sent.get(row.id) === row.text) return false
    const matches = (item: Waiting) => item.id === row.id && item.text === row.text
    // Beim nächsten Öffnen oder nach einer Ablehnung kann der Start aus
    // Liste und Verlauf verschwunden sein. Über den anderen Text ist noch nicht entschieden.
    if (queue.recovery?.some(matches)) return true
    if (starting?.attempted === row.id && starting.id === row.id && starting.text !== row.text) return true
    if (!turns.has(row.id) || !sent.has(row.id)) return false
    const old = previous?.find((item) => item.id === row.id)
    // Erstmals beim Nachlesen sichtbar: Auch vor dem ersten Ereignis
    // bestätigt die andere Fassung diesen Wortlaut nicht.
    if (!old) return true
    return old.text === row.text && queue.items.some(matches)
  }
  // Der erste Schreibvorgang des Anbieters kann noch scheitern. Im anderen
  // Fenster fehlt die Startantwort. Solange die Zeile keine Ereignisse hat,
  // bleibt auch ein direkt ersetzter Vorgänger im gespeicherten Entwurf.
  const provisional = includeReplaced(new Map([...sent].filter(([id]) => turns.get(id)?.provisional)))
  const unconfirmed: Waiting[] = []
  const recovery: Waiting[] = []
  const items: Waiting[] = []
  for (const row of rows) {
    if (provisional.has(row.id) && (!turns.has(row.id) || provisional.get(row.id) === row.text)) unconfirmed.push(row)
    else if (offered(row)) recovery.push(row)
    else items.push(row)
  }
  return { items, recovery, unconfirmed }
}

export type QueueNotice =
  | { kind: 'changed'; text: string; other: string }
  | { kind: 'removed' | 'kept' | 'edited'; text: string }
  | { kind: 'excess'; text: string; count: number }

function optionValues({ model, effort, profile, shell }: Waiting['options']) {
  return [model, effort, profile, shell]
}

function sameItem(left: Waiting | undefined, right: Waiting) {
  if (!left) return false
  return (
    left.text === right.text &&
    left.quote === right.quote &&
    JSON.stringify(optionValues(left.options)) === JSON.stringify(optionValues(right.options)) &&
    JSON.stringify(left.references) === JSON.stringify(right.references)
  )
}

function resolveRow(old: Waiting | undefined, mine: LocalQueue[number] | undefined, row: Waiting) {
  if (!mine) {
    // Eine lokale Entfernung gilt bei beiden Wahlen, sofern der Auftrag anderswo unverändert blieb.
    // Die Rückkehr zum selben Wortlaut unter einer neu bestätigten Kennung ist eine Bearbeitung.
    if (old?.id === row.id && sameItem(old, row)) return
    const notice = old && { kind: 'kept' as const, text: row.text }
    return { item: localTask(row), notice }
  }
  // Bei gleicher Bearbeitung gilt die schon gesicherte Kennung, samt lokalen Anhängen.
  if (sameItem(mine, row)) {
    if (mine.id === row.id) return { item: mine }
    // Die Sicherung gehört zur alten Kennung. Der gelesene Eintrag ist bereits bestätigt.
    const { savingId: _saving, ...current } = mine
    return { item: { ...current, id: row.id } }
  }
  if (sameItem(old, row)) return { item: mine }
  if (sameItem(old, mine)) return { item: localTask(row) }
  return { notice: { kind: 'changed' as const, text: mine.text, other: row.text } }
}

function checkedQueue(
  items: LocalQueue,
  sent: ReadonlyMap<string, string>,
  notice: QueueNotice | undefined,
  limit: number
) {
  if (items.length > limit)
    return { notice: { kind: 'excess' as const, text: items[limit]!.text, count: items.length - limit } }
  const edited = items.find((item) => sent.has(item.id))
  if (edited) return { items, notice: { kind: 'edited' as const, text: edited.text } }
  return notice ? { items, notice } : { items }
}

/** Die Kennung schützt auch bei gleichem Wortlaut vor erneutem Start. Änderungen
 * vergleichen wir mit der zuletzt bestätigten Fassung, nie mit dem zurückgewiesenen Schreibversuch. */
export function mergeWaiting(
  local: LocalQueue,
  previous: SavedDraft['items'],
  stored: SavedDraft['items'],
  sent: ReadonlyMap<string, string>,
  reserved = 0
): { items?: LocalQueue; notice?: QueueNotice } {
  const key = queueKeys(local, previous, stored)
  const before = new Map(previous.map((item) => [key(item.id), item]))
  function waiting(row: Waiting) {
    if (!sent.has(row.id)) return true
    // Ein schon versandter Text bleibt im Verlauf. Eine weitere Bearbeitung
    // ist an der bestätigten Fassung oder der Eingabe im offenen Chat erkennbar.
    if (row.text === sent.get(row.id)) return false
    const old = before.get(key(row.id))
    if (old?.id === row.id) return !sameItem(old, row)
    return (!!old && row.text !== old.text) || ('edited' in row && row.edited === true)
  }
  const pending = new Map(local.filter(waiting).map((item) => [key(item.id), item]))
  const items: LocalQueue = []
  let notice: QueueNotice | undefined
  for (const row of stored) {
    if (!waiting(row)) continue
    const merged = resolveRow(before.get(key(row.id)), pending.get(key(row.id)), row)
    if (!merged) continue
    if (!merged.item) return { notice: merged.notice }
    items.push(merged.item)
    notice ??= merged.notice
    pending.delete(key(row.id))
  }
  for (const mine of pending.values()) {
    const old = before.get(key(mine.id))
    // Das Übernehmen einer alten Fassung darf eine anderswo getroffene
    // Entscheidung zum Entfernen nicht still rückgängig machen.
    if (
      old &&
      manualStart(mine.id) &&
      sent.has(old.id) &&
      old.text !== sent.get(old.id) &&
      !stored.some((row) => row.id === old.id)
    )
      return { notice: { kind: 'removed', text: mine.text } }
    if (!old || sent.has(old.id) || sent.has(mine.id)) items.push(mine)
    else if (!sameItem(old, mine)) return { notice: { kind: 'removed', text: mine.text } }
  }
  return checkedQueue(items, sent, notice, 50 - reserved)
}

export function emptyComposer(draft: Draft) {
  return (
    !draft.mail &&
    !draft.text &&
    !draft.references.length &&
    !draft.quote &&
    !draft.collisions.length &&
    !draft.attachments.length
  )
}
function copyPlan(plan: NonNullable<SavedDraft['plan']>): NonNullable<SavedDraft['plan']> {
  const phase = pendingPlanStart(plan) ? 'drafting' : plan.phase
  return { ...plan, phase, steps: plan.steps.map((step) => ({ ...step })) }
}
export function restorePlan(draft: Draft, data: SavedDraft) {
  draft.plan = data.plan && copyPlan(data.plan)
  draft.planning = !!data.planning && !data.plan
}
export function snapshotDraft(draft: Draft): Omit<SavedDraft, 'revision'> {
  const { text, quote, references, options, queue, review } = draft
  return {
    text,
    ...(draft.mail ? { mail: { ...draft.mail, targets: draft.mail.targets.map((x) => ({ ...x })) } } : {}),
    quote,
    ...(review
      ? {
          review: {
            path: review.path,
            version: review.version,
            notes: review.notes.map((note) => ({ ...note })),
            expected: review.expected,
            sequence: review.sequence,
            ...(review.commandId ? { commandId: review.commandId } : {})
          }
        }
      : {}),
    ...(draft.plan ? { plan: copyPlan(draft.plan) } : {}),
    ...(draft.planning ? { planning: true } : {}),
    references: references.map((item) => ({ ...item })),
    ...(options ? { options: savedOptions(options) } : {}),
    items: [...(queue.unconfirmed ?? []), ...queue.items, ...(queue.recovery ?? [])].map(
      ({ text, quote, references, id, options }) => ({
        id,
        text,
        quote,
        options: { ...options },
        references: references.map((item) => ({ ...item }))
      })
    )
  }
}

/** Was gerade im Chatfeld steht, samt der Wahl des Nutzers. */
export const currentContent = (draft: Draft): Content => ({
  ...snapshotDraft(draft),
  access: draft.options && draft.access
})
/** Die Fassung, die auf die Platte geht; `id` ist neu. */
export const versionOf = (draft: Draft, id: string): SavedDraft => ({
  ...snapshotDraft(draft),
  revision: draftRevision(id, draft.access)
})

/** Der Entwurf ohne seine Auswahl: Nur sie macht aus zwei Entwürfen noch keinen Konflikt (`differs`). */
function draftContent({ text, quote, references, items, plan, planning, review, mail }: Content) {
  return JSON.stringify([
    text,
    quote,
    references,
    items.map((row) => [row.id, row.text, row.quote, row.references, optionValues(row.options)]),
    plan,
    planning,
    review,
    mail
  ])
}
/** Die Auswahl allein, zum Vergleichen. */
export const savedChoice = ({ options, access }: Pick<Content, 'options' | 'access'>) =>
  options && JSON.stringify([...optionValues(options), access])
/** Eine gespeicherte Fassung, mit dem gewählten Zugriff aus ihrer Kennung. */
export const withAccess = (data: SavedDraft): Content => ({ ...data, access: draftAccess(data) })
/** Was vom Entwurf zu sichern ist, samt der Auswahl (remote-control/545). */
export const savedContent = (draft: Content) => JSON.stringify([draftContent(draft), savedChoice(draft)])

/**
 * Die Auswahl beim Öffnen: die gespeicherte. Ist die hiesige noch nicht gesichert, ist offen, welche galt; dann
 * gilt der engere Zugriff.
 */
function restoreChoice(draft: Draft, data: SavedDraft) {
  const { options: stored } = data
  const { options: own, isChoiceUnsaved } = draft
  if (!stored) return
  if (own && isChoiceUnsaved) return keepNarrower(draft, data)
  draft.options = { ...stored }
  draft.access = draftAccess(data)
}
/** Modell und Aufwand bleiben die hiesigen, der Zugriff ist der engere: Nach ihm fragt kein Dialog. */
export function keepNarrower(draft: Draft, data: SavedDraft) {
  const { options: own } = draft
  const { options: stored } = data
  if (stored)
    draft.options = own ? { model: own.model, effort: own.effort, ...narrowerAccess(own, stored) } : { ...stored }
  draft.access = narrowerChoice(draft.access, draftAccess(data))
}

export function restoreComposer(
  draft: Draft,
  data: SavedDraft,
  accepted?: Set<string>,
  mode: 'resume' | 'conflict' = 'resume'
) {
  if (data.review) {
    const id = data.review.commandId
    draft.review = { ...data.review, source: '', state: !id ? 'restored' : accepted?.has(id) ? 'sent' : 'unclear' }
  }
  draft.mail = undefined
  draft.text = data.text
  draft.quote = data.quote
  draft.mail = data.mail
  draft.references = data.references
  draft.attachments = []
  draft.collisions = []
  if (mode === 'resume') return
  if (data.options) draft.access = draftAccess(data)
  const options = data.options ?? draft.options
  if (options) draft.options = { model: options.model, effort: options.effort, profile: 'read-only' }
}
function differs(draft: Draft, data: SavedDraft) {
  if (draft.plan && JSON.stringify(copyPlan(draft.plan)) !== JSON.stringify(data.plan)) return true
  if (draft.planning && !data.planning) return true
  if (emptyComposer(draft) && !draft.review) return false
  if (!data.mail && !data.review && !data.text && !data.quote && !data.references.length) return false
  if (data.review || draft.review) return draftContent(snapshotDraft(draft)) !== draftContent(data)
  return (
    draft.text !== data.text ||
    JSON.stringify(draft.mail) !== JSON.stringify(data.mail) ||
    draft.quote !== data.quote ||
    JSON.stringify(draft.references) !== JSON.stringify(data.references)
  )
}
export function restoreDraft(
  draft: Draft,
  data: SavedDraft,
  accepted: Set<string>,
  sent: ReadonlyMap<string, string> = new Map()
) {
  const { queue } = draft
  // Im selben Fenster kann noch der alte, seitdem anderswo entfernte Auftrag stehen.
  const before = currentAttempts(queue, queue.confirmed?.items ?? [], sent, 'previous')
  const merged = mergeWaiting(
    queue.items,
    before,
    data.items,
    sent,
    (queue.recovery?.length ?? 0) + (queue.unconfirmed?.length ?? 0)
  )
  if (!merged.items) return true
  const ordered = localOrder(queue.items, merged.items)
  if (queue.items[0]?.id !== ordered[0]?.id) queue.failed = false
  queue.items = ordered
  queue.waiting = null
  // Ein lokaler Plan kann nach dem Schließen des Chats noch im Store liegen.
  // Vor der Wahl darf ihn weder der gelesene Plan noch dessen Verlauf ersetzen.
  if (differs(draft, data)) return true
  restorePlan(draft, data)
  if (emptyComposer(draft) && !draft.review) restoreComposer(draft, data, accepted)
  restoreChoice(draft, data)
  return false
}
