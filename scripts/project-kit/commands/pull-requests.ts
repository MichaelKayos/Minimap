/** `prs` und `pr`: die Akten der Pull Requests als Liste und einzeln. */
import { prStages } from '../../../src/shared/pull-requests'
import { readBoard, statusWord, ticketAt, type Board } from '../board'
import type { Answer, Command, Misuse } from '../command'
import type { Problem } from '../files'
import {
  blockerLine,
  lastSync,
  LIVE_GITHUB,
  PERSONAL_NOTES,
  pullRequestName,
  readPullRequests,
  RECORD_FOLDER,
  stageTitle,
  stateText,
  syncText,
  type PullRequestInfo
} from '../pull-requests'
import { heading, isNamed, listLine } from '../text'

const needsMinimap = [LIVE_GITHUB, PERSONAL_NOTES]

const names = (list: readonly string[]): string => list.join(', ')

const pullRequestLine = (one: PullRequestInfo): string =>
  listLine(
    pullRequestName(one),
    stageTitle(one.stage),
    stateText(one),
    one.assignees.length > 0 && `zugewiesen an ${names(one.assignees)}`,
    names(one.markers),
    one.blockers.length > 0 && `wartet auf ${names(one.blockers.map(({ ref }) => ref))}`,
    syncText(one),
    one.id
  )

export const pullRequestsCommand: Command = {
  name: 'prs',
  usage: '[--stufe <stufe>] [--offen]',
  purpose: 'Pull Requests mit Stufe, wie beim letzten Abgleich',
  arguments: [0, 0],
  options: { stufe: { type: 'string' }, offen: { type: 'boolean' } },
  run(call, { files }) {
    const wanted = call.text('stufe')
    const stage =
      wanted === undefined
        ? undefined
        : (prStages.find((one) => one === wanted) ??
          [...prStages, null].find((one) => isNamed(stageTitle(one), wanted)))
    if (wanted !== undefined && stage === undefined)
      return { misuse: `Die Stufe „${wanted}“ gibt es nicht. Stufen: ${prStages.join(', ')}.` }
    const { pullRequests: all, problems } = readPullRequests(files)
    const shown = all.filter(
      (one) => (stage === undefined || one.stage === stage) && (!call.has('offen') || one.state === 'open')
    )
    const sync = lastSync(all)
    return {
      data: {
        syncedAt: sync.syncedAt,
        live: false,
        pullRequests: shown.map(({ description: _description, ...one }) => one)
      },
      text: [`# Pull Requests (${shown.length})`, '', sync.text, '', ...shown.map(pullRequestLine)].join('\n'),
      problems,
      needsMinimap
    }
  }
}

/** Eine Zeile mit den Namen; keine, wenn es niemanden oder nichts zu nennen gibt. */
const namesLine = (label: string, list: readonly string[]): string[] =>
  list.length ? [listLine(`${label}: ${names(list)}`)] : []

/** Was die Akte über den Pull Request selbst sagt, von der Kennung bis zur Datei. */
function factLines(one: PullRequestInfo): string[] {
  return [
    listLine(`Kennung: ${one.id}`),
    listLine(`Stufe: ${stageTitle(one.stage)}`),
    listLine(`Zustand: ${stateText(one)}`),
    listLine(`Stand: ${syncText(one)}; der lebende Stand von GitHub fehlt`),
    listLine(`Zugewiesen: ${names(one.assignees) || 'niemand'}`),
    ...namesLine('Zuweisung bei GitHub steht aus', one.claim?.pending_assignees ?? []),
    ...namesLine('Beteiligt', one.contributors),
    ...namesLine('Marker', one.markers),
    listLine(`Branch: ${one.branch ?? 'keiner'} → ${one.base ?? 'offen'}`),
    ...(one.url ? [listLine(`Adresse: ${one.url}`)] : []),
    listLine(`Datei: ${one.path}`)
  ]
}

/** Ein Ticket aus der Beschreibung mit seinem Status auf dem Board. */
function ticketLine(board: Board, path: string): string {
  const { title, status, unreadable } = ticketAt(board, path)
  const word = unreadable ? 'nicht lesbar' : status === undefined ? 'nicht auf dem Board' : statusWord(status)
  return listLine(path, title, word)
}

function detailText(one: PullRequestInfo, board: Board): string {
  return [
    heading(1, pullRequestName(one)),
    '',
    ...factLines(one),
    '',
    `## Blocker (${one.blockers.length})`,
    '',
    ...(one.blockers.length ? one.blockers.map(blockerLine) : ['keine']),
    '',
    `## Tickets (${one.tickets.length})`,
    '',
    ...(one.tickets.length ? one.tickets.map((path) => ticketLine(board, path)) : ['keine genannt']),
    ...(one.description ? ['', '## Beschreibung', '', one.description] : [])
  ].join('\n')
}

/** Kann eine unlesbare Akte die gesuchte sein? Eine Kennung nennt ihre Datei, eine Nummer steht nur darin. */
function mayBe(asked: string, number: number | undefined, { file }: Problem): boolean {
  return number !== undefined || file === RECORD_FOLDER || file === `${RECORD_FOLDER}/${asked}.md`
}

function notFound(asked: string, number: number | undefined, problems: Problem[]): Answer | Misuse {
  const what = number === undefined ? `den Pull Request „${asked}“` : `den Pull Request #${number}`
  if (!problems.some((problem) => mayBe(asked, number, problem)))
    return { misuse: `${what.replace('den', 'Den')} gibt es unter ${RECORD_FOLDER} nicht.` }
  const error = `Ob es ${what} gibt, ist offen: Nicht alles ließ sich lesen.`
  return { data: { error }, text: error, problems, needsMinimap }
}

export const pullRequestCommand: Command = {
  name: 'pr',
  usage: '<kennung|nummer>',
  purpose: 'Ein Pull Request mit Blockern und Tickets',
  arguments: [1, 1],
  options: {},
  run(call, { files }) {
    const asked = call.args[0] ?? ''
    const digits = /^#?(\d+)$/.exec(asked)?.[1]
    const number = digits === undefined ? undefined : Number(digits)
    const { pullRequests, problems } = readPullRequests(files)
    const found = pullRequests.filter((one) => one.id === asked || (number !== undefined && one.number === number))
    if (!found.length) return notFound(asked, number, problems)
    const board = readBoard(files)
    return {
      data: {
        live: false,
        pullRequests: found.map((one) => ({ ...one, tickets: one.tickets.map((path) => ticketAt(board, path)) }))
      },
      text: found.map((one) => detailText(one, board)).join('\n\n'),
      problems: [...problems, ...board.problems],
      needsMinimap: [...needsMinimap, ...board.needsMinimap]
    }
  }
}
