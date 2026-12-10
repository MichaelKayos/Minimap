/**
 * Stellt Features des Boards ein und belebt sie wieder: die offenen Tickets
 * auf `wontfix` und zurück, dazu der Status in `spec.md`.
 */
import { fileProblem, type FileProblem } from '../../shared/file-problem'
import type { Language } from '../../shared/i18n'
import type { Change } from '../../shared/workflow/apply-change'
import { isOpenWork, restorableTickets } from '../../shared/workflow/board'
import { featureMarkdown, setSunset } from '../../shared/workflow/markdown'
import { type Feature, type SunsetResult, type Ticket, type WorkflowConfig } from '../../shared/workflow/model'
import { joinPath } from '../../shared/workflow/paths'
import { fileHeadings } from '../../shared/workflow/prompt'
import { isFolderName, sunsetNote, ticketTarget } from '../../shared/workflow/write-plan'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { BoardState } from './write-queue'
import { readBoard, ticketCopy } from './worktree-board'
import { findFeature } from './write-spec'
import { writeTicket } from './write-ticket'

/**
 * Stellt ein Feature ein (`reason` gesetzt, auch leer) oder belebt es wieder
 * (`undefined`). Beim Einstellen werden zuerst die offenen Tickets `wontfix`,
 * jedes mit einem Vermerk und dem bisherigen Status in `sunset_from`; erst
 * dann bekommt `spec.md` den Status. So bleibt ein Feature nach einem Fehler
 * aktiv, und ein zweiter Versuch macht weiter.
 *
 * Beim Wiederbeleben wird zuerst `spec.md` aktiv; mit `restoreTickets`
 * bekommen danach die Tickets, die noch `wontfix` sind und `sunset_from`
 * tragen, ihren Status zurück. Nach einem Fehler macht ein zweiter Versuch
 * mit den übrigen weiter.
 */
export async function setFeatureSunset(
  board: BoardState,
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; reason?: string | undefined; restoreTickets?: boolean | undefined },
  language: Language
): Promise<SunsetResult> {
  if (!isFolderName(input.feature)) return { kind: 'refused', reason: 'outside' }
  const found = await findFeature(board, files, environmentPath, config, input.feature)
  if ('kind' in found) return found
  // Die Tickets, wie die Karten sie zeigen: mit den Fassungen aus den Worktrees (worktree-management/12).
  // Ein Worktree, der sich nicht lesen lässt, zählt nicht; das Protokoll hat ihn schon beim Lesen des Boards.
  const worktrees = board.worktreesOf?.(environmentPath) ?? []
  const { tickets } =
    worktrees.length === 0
      ? found
      : await readBoard(board.readWorkflow, files, environmentPath, config.root, worktrees, { error: () => undefined })
  const sunset = { board, files, environmentPath, config, language, ...found, tickets }

  const done = input.reason === undefined ? 0 : await sunsetTickets(sunset, input.reason)
  if (typeof done !== 'number') return done
  const written = await writeSunsetSpec(sunset, input.reason, done)
  if (written.kind !== 'saved' || input.reason !== undefined || !input.restoreTickets) return written
  return reviveTickets(sunset)
}

/** Was Einstellen und Wiederbeleben über ein Feature wissen müssen. */
interface SunsetContext {
  board: BoardState
  files: EnvironmentFiles
  environmentPath: string
  config: WorkflowConfig
  language: Language
  feature: Feature
  tickets: Ticket[]
}

const today = (): string => new Date().toISOString().slice(0, 10)

/** Setzt die offenen Tickets des Features auf `wontfix`. Wie viele es wurden, oder der Fehler. */
async function sunsetTickets(
  { board, files, environmentPath, config, language, feature, tickets }: SunsetContext,
  reason: string
): Promise<number | SunsetResult> {
  const date = today()
  let done = 0
  for (const ticket of tickets.filter((one) => one.feature === feature.id && isOpenWork(one))) {
    const note = sunsetNote(language, date, ticket.status, reason)
    const result = await wontfix(board, files, environmentPath, config, ticket.path, note, language)
    if (result.kind === 'failed') return { ...result, tickets: done }
    if (result.kind === 'saved') done++
  }
  return done
}

/**
 * Setzt den Status in `spec.md` (`reason`: eingestellt, `undefined`: aktiv) und
 * legt eine fehlende an. Über `update`: Ändert sich die Datei dazwischen, mit
 * dem neuen Stand noch einmal, wie bei den Tickets.
 */
async function writeSunsetSpec(
  { files, environmentPath, language, feature }: SunsetContext,
  reason: string | undefined,
  done: number
): Promise<SunsetResult> {
  const spec = joinPath(feature.path, 'spec.md')
  const result = await files.update(
    environmentPath,
    spec,
    (current) =>
      setSunset(current ?? featureMarkdown(feature.title, feature.description, fileHeadings[language].tickets), reason),
    { create: true }
  )
  return 'reason' in result
    ? { kind: 'failed', ...fileProblem(result.reason, spec), tickets: done }
    : { kind: 'saved', tickets: done }
}

/** Gibt den Tickets, die noch `wontfix` sind und `sunset_from` tragen, ihren Status zurück. */
async function reviveTickets({
  board,
  files,
  environmentPath,
  config,
  language,
  feature,
  tickets
}: SunsetContext): Promise<SunsetResult> {
  const date = today()
  let restored = 0
  for (const ticket of restorableTickets(tickets, feature.id)) {
    const result = await rewrite(
      board,
      files,
      environmentPath,
      config,
      ticket.path,
      { kind: 'revive', date },
      language,
      (saved) => saved.status !== 'wontfix'
    )
    if (result.kind === 'failed') return { ...result, tickets: restored }
    if (result.kind === 'saved') restored++
  }
  return { kind: 'saved', tickets: restored }
}

/** Setzt ein Ticket auf `wontfix`. Ändert es sich gerade, mit dem neuen Stand noch einmal. */
function wontfix(
  board: BoardState,
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  note: string,
  language: Language
): Promise<{ kind: 'saved' | 'skipped' } | ({ kind: 'failed' } & FileProblem)> {
  return rewrite(
    board,
    files,
    environmentPath,
    config,
    path,
    { kind: 'wontfix', note },
    language,
    (saved) => saved.status === 'wontfix'
  )
}

/**
 * Wendet eine Änderung des Einstellens oder Wiederbelebens auf ein Ticket an,
 * über den Helfer für Tickets (`writeTicket` ohne Stand): Ändert es sich
 * gerade, rechnet `update` mit dem neuen Stand noch einmal. Gilt die Fassung
 * aus einem Worktree, geht das Schreiben dorthin (`ticketCopy`,
 * worktree-management/12). `changed` sagt, ob das gespeicherte Ticket die
 * Änderung trägt; sonst war nichts zu tun.
 */
async function rewrite(
  board: BoardState,
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  change: Change,
  language: Language,
  changed: (ticket: Ticket) => boolean
): Promise<{ kind: 'saved' | 'skipped' } | ({ kind: 'failed' } & FileProblem)> {
  const entry = ticketTarget(config.root, path)
  if (!entry) return { kind: 'skipped' }
  const copy = await ticketCopy(files, environmentPath, entry, board.worktreesOf?.(environmentPath) ?? [])
  if (typeof (await files.kind(copy ?? environmentPath, entry)) === 'object') return { kind: 'skipped' }
  const result = await writeTicket(board, files, environmentPath, config, entry, undefined, change, language, copy)
  switch (result.kind) {
    case 'saved':
      return { kind: changed(result.ticket) ? 'saved' : 'skipped' }
    case 'failed':
      return result
    case 'changed':
      return { kind: 'failed', ...fileProblem('changed', entry) }
    case 'refused':
      return { kind: 'skipped' }
  }
}
