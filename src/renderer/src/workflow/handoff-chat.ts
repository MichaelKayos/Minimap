import type { Ticket } from '../../../shared/workflow/model'
import type { ReturnSnapshot } from '../../../shared/workflow/return-history'
import { linkedChatMatches } from '../../../shared/workflow/review-handoff'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'

/** Eine Kennung im Kommentar ist kein Dateipfad. Nur die bestätigte Rückgabe dieses Tickets liefert ihren Chat. */
export function commentLink(comment: string) {
  const marker = /\[[^\]\n]+\]\(minimap-review:([a-f0-9-]{36})\)\s*$/.exec(comment)
  return marker ? { text: comment.slice(0, marker.index), id: marker[1]! } : { text: comment, id: undefined }
}
function archivedChat(entry: ReturnSnapshot) {
  const link = entry.action.handoff?.chat
  const chat = entry.chat
  if (!link || !chat?.messages || chat.pending || link.ticket !== entry.ticket.path) return
  if (!linkedChatMatches(link, { ...chat, messages: chat.messages })) return
  const notes = chat.events.map(({ at, note }) => ({
    at,
    author: m().workflow.ticketNotes.note,
    text: note.text,
    revision: note.revision
  }))
  const messages = chat.messages.map(({ body, from, createdAt, to }) => ({
    at: Date.parse(createdAt),
    author: from + ' → ' + to.join(', '),
    text: body,
    revision: ''
  }))
  return [...notes, ...messages].sort((a, b) => a.at - b.at)
}

export async function readHandoffChat(ticket: Ticket, id?: string) {
  const history = await api.workflow.returnHistory(ticket.path).catch(() => undefined)
  if (!history || 'reason' in history) return
  const entry = history.entries.find(
    (item) => item.ticket.path === ticket.path && (id ? item.id === id : item.returnedHash === ticket.hash)
  )
  if (!entry || !ticket.comments.includes('(minimap-review:' + entry.id + ')')) return
  return archivedChat(entry)
}
