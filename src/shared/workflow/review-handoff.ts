import * as v from 'valibot'
import { pointAsset, pointProof, type PointEvidence } from './point-evidence'
import { bugSelected, type ReviewBug } from './review-bug'
import type { ReviewNote } from './review-notes'
import { thread } from '../agent-inbox/review-thread'
import type { InboxMessage } from '../agent-inbox/model'

const bugLink = v.object({ path: v.string(), hash: v.string(), title: v.string(), number: v.string() })
const chatLink = v.object({
  ...thread.entries.reference.entries,
  eventKeys: v.array(v.string()),
  messageIds: v.array(v.string())
})
export const handoff = v.strictObject({
  bugs: v.array(bugLink),
  proofs: v.array(pointProof),
  assets: v.array(pointAsset),
  chat: v.optional(chatLink)
})
export type Handoff = v.InferOutput<typeof handoff>
type Item = (
  | { kind: 'note'; note: ReviewNote }
  | { kind: 'bug'; bug: Handoff['bugs'][number] }
  | { kind: 'proof'; proof: Handoff['proofs'][number] }
  | { kind: 'asset'; asset: Handoff['assets'][number] }
) & { key: string; selected: boolean; sources: string[] }

export function linkOf(chat: {
  reference: v.InferOutput<typeof thread.entries.reference>
  events: { key: string }[]
  messages: InboxMessage[]
}) {
  return {
    ...chat.reference,
    eventKeys: chat.events.map((item) => item.key),
    messageIds: chat.messages.map((item) => item.id)
  }
}
export function linkedChatMatches(link: NonNullable<Handoff['chat']>, chat: Parameters<typeof linkOf>[0]) {
  const actual = linkOf(chat)
  return (
    actual.environment === link.environment &&
    actual.ticket === link.ticket &&
    actual.threadId === link.threadId &&
    JSON.stringify(actual.eventKeys) === JSON.stringify(link.eventKeys) &&
    JSON.stringify(actual.messageIds) === JSON.stringify(link.messageIds)
  )
}
const bugKey = (bug: ReviewBug) => 'bug:' + bug.ticket.path
function sourcesOf(point: PointEvidence, notes: ReviewNote[], bugs: ReviewBug[]) {
  const matches = (key: string, revision: string) => key === point.anchorKey && revision === point.revision
  const attached = notes.filter((note) => 'key' in note.anchor && matches(note.anchor.key, note.revision))
  const linked = bugs.filter(({ origin }) => matches(origin.anchorKey, origin.revision))
  return [...attached.map((note) => note.id), ...linked.map(bugKey)]
}
export function bugReference({ ticket }: ReviewBug) {
  const { path, number, title, hash } = ticket
  return { path, number, title, hash }
}

/** Jede Quelle entscheidet unabhängig. Gleicher Dateiinhalt erscheint nur einmal. */
export function handoffItems(notes: ReviewNote[], bugs: ReviewBug[], entries: PointEvidence[]): Item[] {
  const active = notes.filter((note) => note.status !== 'done' && note.text.trim())
  const items: Item[] = active.map((note) => ({
    kind: 'note',
    key: note.id,
    note,
    sources: [],
    selected: note.kind !== 'note'
  }))
  for (const bug of bugs)
    items.push({
      kind: 'bug',
      key: bugKey(bug),
      bug: bugReference(bug),
      selected: bugSelected(bug, active),
      sources: []
    })
  const chosen = new Set(items.filter((item) => item.selected).map((item) => item.key))
  const attachments = new Map<string, Item>()
  for (const entry of entries) {
    const sources = sourcesOf(entry, active, bugs)
    const selected = sources.some((key) => chosen.has(key))
    const { files, ...proof } = entry
    if (proof.text.trim())
      items.push({
        kind: 'proof',
        key: JSON.stringify([proof.pointId, proof.revision, proof.target]),
        proof,
        sources,
        selected
      })
    for (const asset of files) {
      const previous = attachments.get(asset.hash)
      if (previous) {
        previous.sources.push(...sources)
        previous.selected ||= selected
      } else
        attachments.set(asset.hash, { kind: 'asset', key: 'file:' + asset.id, asset, sources: [...sources], selected })
    }
  }
  return [...items, ...attachments.values()].sort((a, b) => Number(b.selected) - Number(a.selected))
}

export function chooseItem(items: Item[], selected: string[], key: string, checked: boolean) {
  const next = new Set(selected)
  if (checked) next.add(key)
  else next.delete(key)
  for (const item of items) {
    if (!item.sources.includes(key)) continue
    if (item.sources.some((source) => next.has(source))) next.add(item.key)
    else next.delete(item.key)
  }
  return [...next]
}
export function prepareHandoff(items: Item[], selected: string[], chat?: Handoff['chat']): Handoff | undefined {
  const chosen = items.filter((item) => selected.includes(item.key))
  const bugs = chosen.flatMap((item) => (item.kind === 'bug' ? [item.bug] : []))
  const proofs = chosen.flatMap((item) => (item.kind === 'proof' ? [item.proof] : []))
  const assets = chosen.flatMap((item) => (item.kind === 'asset' ? [item.asset] : []))
  if (!bugs.length && !proofs.length && !assets.length && !chat) return
  return { bugs, proofs, assets, ...(chat && { chat }) }
}
export type HandoffItem = Item
