/** `tickets`: die Liste aller Tickets, auch der geschlossenen und archivierten. */
import { cardLine, columnTitle, statusWord, withCards } from '../board'
import type { Command } from '../command'
import { isNamed } from '../text'

export const ticketsCommand: Command = {
  name: 'tickets',
  usage: '[<bereich>] [--status <wort>] [--blockiert]',
  purpose: 'Liste der Tickets mit Status und Spalte',
  arguments: [0, 1],
  options: { status: { type: 'string' }, blockiert: { type: 'boolean' } },
  run: (call, { files }) =>
    withCards(files, call.args[0], (board, all) => {
      const status = call.text('status')
      const inStatus = all.filter(
        (card) => status === undefined || isNamed(card.status, status) || isNamed(statusWord(card.status), status)
      )
      const cards = inStatus.filter(({ blockers }) => !call.has('blockiert') || blockers.length > 0)
      const known = [...new Set(all.map((card) => statusWord(card.status)))].sort()
      return {
        data: { tickets: cards },
        text: [
          `# Tickets (${cards.length})`,
          '',
          ...board.emptyNote,
          ...(known.length && !inStatus.length
            ? [`Den Status „${status}“ hat kein Ticket. Es gibt: ${known.join(', ')}.`]
            : []),
          ...cards.map((card) => cardLine(card, statusWord(card.status), columnTitle(board, card.column)))
        ].join('\n'),
        problems: board.problems,
        needsMinimap: board.needsMinimap
      }
    })
}
