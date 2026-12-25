/** `stand`: das Projekt auf einen Blick. */
import { KIT_VERSION } from '../../../src/shared/project-kit/head'
import { prStages } from '../../../src/shared/pull-requests'
import { countTickets } from '../../../src/shared/workflow/board'
import { cardsOf, readBoard } from '../board'
import type { Command } from '../command'
import { LIVE_GITHUB, readPullRequests, stageTitle, syncSpan, type PullRequestInfo } from '../pull-requests'

/** Die offenen Pull Requests je Stufe; „ohne Stufe“ nur, wenn es welche gibt. */
const openByStage = (open: readonly PullRequestInfo[]) =>
  [...prStages, null]
    .map((id) => ({ id, title: stageTitle(id), pullRequests: open.filter(({ stage }) => stage === id).length }))
    .filter(({ id, pullRequests }) => id !== null || pullRequests > 0)

export const statusCommand: Command = {
  name: 'stand',
  usage: '',
  purpose: 'Bereiche, Tickets je Spalte und offene Pull Requests je Stufe',
  arguments: [0, 0],
  options: {},
  run(_call, { files }) {
    const board = readBoard(files)
    const cards = cardsOf(board.tickets, board)
    const columns = board.config.columns.map(({ id, title }) => ({
      id,
      title,
      tickets: cards.filter(({ column }) => column === id).length
    }))
    const counts = countTickets(board.tickets, board.tickets, [])
    const sunset = board.areas.filter((area) => area.sunset).length
    const records = readPullRequests(files)
    const open = records.pullRequests.filter(({ state }) => state === 'open')
    const stages = openByStage(open)
    const sync = syncSpan(records.pullRequests)
    return {
      data: {
        project: files.name,
        areas: { total: board.areas.length, sunset },
        tickets: counts,
        columns,
        pullRequests: { open: open.length, syncedAt: sync.syncedAt, oldestSyncedAt: sync.oldestSyncedAt, stages }
      },
      text: [
        `# Stand: ${files.name}`,
        '',
        `- Bereiche: ${board.areas.length}${sunset ? `, davon ${sunset} eingestellt` : ''}`,
        `- Tickets: ${counts.open} offen (${counts.blocked} blockiert), ${counts.closed} geschlossen, ${counts.archived} archiviert`,
        `- Projekt-Kit: Fassung ${KIT_VERSION}`,
        '',
        '## Tickets je Spalte',
        '',
        ...(board.emptyNote.length ? [...board.emptyNote, ''] : []),
        ...columns.map(({ title, tickets }) => `- ${title}: ${tickets}`),
        '',
        `## Offene Pull Requests je Stufe (${open.length})`,
        '',
        ...stages.map(({ title, pullRequests }) => `- ${title}: ${pullRequests}`),
        '',
        sync.text
      ].join('\n'),
      problems: [...board.problems, ...records.problems],
      needsMinimap: [...board.needsMinimap, LIVE_GITHUB],
      showsNeeds: true
    }
  }
}
