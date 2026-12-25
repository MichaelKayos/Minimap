/** `board`: die Spalten mit ihren Karten; archivierte Tickets stehen auf keiner. */
import { cardLine, notFound, statusWord, withCards } from '../board'
import type { Command } from '../command'
import { isNamed } from '../text'

export const boardCommand: Command = {
  name: 'board',
  usage: '[<bereich>] [--spalte <id>]',
  purpose: 'Spalten mit ihren Tickets',
  arguments: [0, 1],
  options: { spalte: { type: 'string' } },
  run(call, { files }) {
    const [area] = call.args
    return withCards(files, area, (board, cards) => {
      const wanted = call.text('spalte')
      const all = board.config.columns
      const byId = all.filter(({ id }) => wanted === undefined || id === wanted)
      const shown = byId.length || wanted === undefined ? byId : all.filter(({ title }) => isNamed(title, wanted))
      if (!shown.length) {
        const known = all.map(({ id }) => id).join(', ')
        return notFound(board, `die Spalte „${wanted}“`, undefined, ` Spalten: ${known}.`)
      }
      const columns = shown.map(({ id, title }) => ({
        id,
        title,
        tickets: cards.filter(({ column }) => column === id)
      }))
      return {
        data: { source: board.source, area: area ?? null, columns },
        text: [
          `# Board: ${area ?? files.name}`,
          ...(board.emptyNote.length ? ['', ...board.emptyNote] : []),
          ...columns.flatMap((column) => [
            '',
            `## ${column.title} (${column.tickets.length})`,
            '',
            ...(column.tickets.length
              ? column.tickets.map((card) => cardLine(card, statusWord(card.status)))
              : ['leer'])
          ])
        ].join('\n'),
        problems: board.problems,
        needsMinimap: board.needsMinimap
      }
    })
  }
}
