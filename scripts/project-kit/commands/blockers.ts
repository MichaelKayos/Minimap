/** `blocker`: worauf offene Tickets und, ohne Bereich, offene Pull Requests warten. */
import { cardLine, statusWord, withCards } from '../board'
import type { Command } from '../command'
import {
  blockedPullRequests,
  blockerLine,
  LIVE_GITHUB,
  pullRequestName,
  readPullRequests,
  type PullRequestInfo
} from '../pull-requests'
import { heading } from '../text'

const pullRequestText = (one: PullRequestInfo): string =>
  ['', heading(2, `${pullRequestName(one)} · ${one.id}`), '', ...one.blockers.map(blockerLine)].join('\n')

export const blockersCommand: Command = {
  name: 'blocker',
  usage: '[<bereich>]',
  purpose: 'Offene und fehlende Abhängigkeiten je Ticket, ohne Bereich auch je Pull Request',
  arguments: [0, 1],
  options: {},
  run: (call, { files }) =>
    withCards(files, call.args[0], (board, all) => {
      const blocked = all.filter(({ blockers }) => blockers.length > 0)
      // Ein Pull Request gehört zu keinem Bereich.
      const records = call.args[0] === undefined ? readPullRequests(files) : undefined
      const waiting = records && blockedPullRequests(records.pullRequests)
      return {
        data: {
          tickets: blocked,
          pullRequests: waiting?.map(({ id, number, title, blockers }) => ({ id, number, title, blockers })) ?? null
        },
        text: [
          `# Blockierte Tickets (${blocked.length})`,
          '',
          ...board.emptyNote,
          ...blocked.map((card) => cardLine(card, statusWord(card.status))),
          ...(waiting ? ['', `# Blockierte Pull Requests (${waiting.length})`, ...waiting.map(pullRequestText)] : [])
        ].join('\n'),
        problems: [...board.problems, ...(records?.problems ?? [])],
        needsMinimap: [...board.needsMinimap, ...(records ? [LIVE_GITHUB] : [])]
      }
    })
}
