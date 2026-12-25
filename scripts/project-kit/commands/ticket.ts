/** `ticket`: ein Ticket mit Kriterien, Belegen, Blockern und Verweisen. */
import type { Ticket } from '../../../src/shared/workflow/model'
import {
  blockerText,
  cardsOf,
  columnTitle,
  notFound,
  readBoard,
  statusWord,
  ticketFileUnreadable,
  type Board,
  type Card
} from '../board'
import type { Command } from '../command'

const criterionLines = ({ checked, label, evidence }: Ticket['criteria'][number]): string[] => [
  `- [${checked ? 'x' : ' '}] ${label}`,
  ...(evidence ?? []).map(({ kind, text, commit }) => `  - Beleg: ${[kind, text, commit].filter(Boolean).join(' · ')}`)
]

function ticketText(ticket: Ticket, card: Card, board: Board): string {
  const facts = [
    `- Status: ${ticket.statusText || statusWord('')}`,
    `- Spalte: ${columnTitle(board, card.column)}`,
    `- Art: ${ticket.type}`,
    `- Datei: ${ticket.path}`,
    `- Offene Blocker: ${blockerText(card.blockers) || 'keine'}`,
    ...(ticket.references.length ? [`- Verweise: ${ticket.references.join(', ')}`] : []),
    ...(ticket.sessions.length ? [`- Verknüpfte Sessions: ${ticket.sessions.join(', ')}`] : [])
  ]
  return [
    `# ${card.id} ${ticket.title}`,
    '',
    ...facts,
    ...(ticket.description ? ['', ticket.description] : []),
    '',
    `## Kriterien (${ticket.criteria.filter(({ checked }) => checked).length} von ${ticket.criteria.length} erfüllt)`,
    '',
    ...ticket.criteria.flatMap(criterionLines)
  ].join('\n')
}

/** Was `--json` über die Karte hinaus nennt. */
const detailsOf = ({ statusText, description, criteria, blockedBy, references, sessions }: Ticket) => ({
  statusText,
  description,
  criteria,
  blockedBy,
  references,
  sessions
})

export const ticketCommand: Command = {
  name: 'ticket',
  usage: '<bereich>/<nummer>',
  purpose: 'Ein Ticket mit Kriterien, Belegen und Blockern',
  arguments: [1, 1],
  options: {},
  run(call, { files }) {
    const [, area, digits] = /^(.+)\/#?(\d+)$/.exec(call.args[0] ?? '') ?? []
    if (area === undefined || digits === undefined)
      return { misuse: 'Ein Ticket heißt <bereich>/<nummer>, etwa sessions/07.' }
    const number = digits.padStart(2, '0')
    const board = readBoard(files)
    // Eine Nummer kann doppelt vergeben sein; dann gehören beide Dateien zur Antwort.
    const tickets = board.tickets.filter((ticket) => ticket.feature === area && ticket.number === number)
    if (!tickets.length && !ticketFileUnreadable(board, area, number))
      return notFound(board, `das Ticket ${area}/${number}`, area)
    const cards = cardsOf(tickets, board)
    const found = tickets.flatMap((ticket, index) => {
      const card = cards[index]
      return card ? [{ ticket, card }] : []
    })
    return {
      data: { tickets: found.map(({ ticket, card }) => ({ ...card, ...detailsOf(ticket) })) },
      text: found.length
        ? found.map(({ ticket, card }) => ticketText(ticket, card, board)).join('\n\n')
        : `# ${area}/${number}\n\nDie Datei ließ sich nicht lesen.`,
      problems: board.problems,
      needsMinimap: board.needsMinimap
    }
  }
}
