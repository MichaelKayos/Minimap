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
import { queueKey, readEntry, serially } from './write-queue'
import { findFeature, writeSpec } from './write-spec'
import { writeTicket } from './write-ticket'

/** So oft versucht „Feature einstellen“ ein Ticket, das sich gerade ändert. */
const SUNSET_TRIES = 3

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
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  input: { feature: string; reason?: string | undefined; restoreTickets?: boolean | undefined },
  language: Language
): Promise<SunsetResult> {
  if (!isFolderName(input.feature)) return { kind: 'refused', reason: 'outside' }
  const found = await findFeature(files, environmentPath, config, input.feature)
  if ('kind' in found) return found
  const sunset = { files, environmentPath, config, language, ...found }

  const done = input.reason === undefined ? 0 : await sunsetTickets(sunset, input.reason)
  if (typeof done !== 'number') return done
  const written = await writeSunsetSpec(sunset, input.reason, done)
  if (written.kind !== 'saved' || input.reason !== undefined || !input.restoreTickets) return written
  return reviveTickets(sunset)
}

/** Was Einstellen und Wiederbeleben über ein Feature wissen müssen. */
interface SunsetContext {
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
  { files, environmentPath, config, language, feature, tickets }: SunsetContext,
  reason: string
): Promise<number | SunsetResult> {
  const date = today()
  let done = 0
  for (const ticket of tickets.filter((one) => one.feature === feature.id && isOpenWork(one))) {
    const note = sunsetNote(language, date, ticket.status, reason)
    const result = await wontfix(files, environmentPath, config, ticket.path, note, language)
    if (result.kind === 'failed') return { ...result, tickets: done }
    if (result.kind === 'saved') done++
  }
  return done
}

/**
 * Setzt den Status in `spec.md` (`reason`: eingestellt, `undefined`: aktiv) und
 * legt eine fehlende an. Nur über den gelesenen Stand: Ändert sich die Datei
 * dazwischen, mit dem neuen Stand noch einmal, wie bei den Tickets.
 */
function writeSunsetSpec(
  { files, environmentPath, language, feature }: SunsetContext,
  reason: string | undefined,
  done: number
): Promise<SunsetResult> {
  const spec = joinPath(feature.path, 'spec.md')
  return serially(queueKey(environmentPath, spec), async (): Promise<SunsetResult> => {
    for (let attempt = 0; attempt < SUNSET_TRIES; attempt++) {
      const current = await readEntry(files, environmentPath, spec)
      const text = current?.text ?? featureMarkdown(feature.title, feature.description, fileHeadings[language].tickets)
      const next = setSunset(text, reason)
      if (next === current?.text) return { kind: 'saved', tickets: done }
      const written = await writeSpec(files, environmentPath, spec, current, next)
      if (written === 'saved') return { kind: 'saved', tickets: done }
      if (written !== 'changed') return { kind: 'failed', ...written.problem, tickets: done }
    }
    return { kind: 'failed', ...fileProblem('changed', spec), tickets: done }
  })
}

/** Gibt den Tickets, die noch `wontfix` sind und `sunset_from` tragen, ihren Status zurück. */
async function reviveTickets({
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
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  note: string,
  language: Language
): Promise<{ kind: 'saved' | 'skipped' } | ({ kind: 'failed' } & FileProblem)> {
  return rewrite(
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
 * Wendet eine Änderung des Einstellens oder Wiederbelebens auf ein Ticket an.
 * Ändert es sich gerade, mit dem neuen Stand noch einmal. `changed` sagt, ob
 * das gespeicherte Ticket die Änderung trägt; sonst war nichts zu tun.
 */
async function rewrite(
  files: EnvironmentFiles,
  environmentPath: string,
  config: WorkflowConfig,
  path: string,
  change: Change,
  language: Language,
  changed: (ticket: Ticket) => boolean
): Promise<{ kind: 'saved' | 'skipped' } | ({ kind: 'failed' } & FileProblem)> {
  const entry = ticketTarget(config.root, path)
  if (!entry || typeof (await files.kind(environmentPath, entry)) === 'object') return { kind: 'skipped' }
  for (let attempt = 0; attempt < SUNSET_TRIES; attempt++) {
    const read = await readEntry(files, environmentPath, entry)
    if (!read) return { kind: 'skipped' }
    const result = await serially(queueKey(environmentPath, entry), () =>
      writeTicket(files, environmentPath, config, entry, read.version, change, language)
    )
    if (result.kind === 'saved') return { kind: changed(result.ticket) ? 'saved' : 'skipped' }
    if (result.kind === 'failed') return result
    if (result.kind === 'refused') return { kind: 'skipped' }
  }
  return { kind: 'failed', ...fileProblem('changed', entry) }
}
