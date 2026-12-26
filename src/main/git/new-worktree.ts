/**
 * Einen Worktree für eine neue Session anlegen (worktree-management/04, ADR
 * 0016): was der Dialog zur Wahl braucht, und das Anlegen selbst mit
 * `git worktree add --lock`, Besitzer und Basis im Gedächtnis und, wenn sie
 * nicht committet ist, der Datei des Tickets im neuen Worktree. Was daraus
 * folgt (Namen, Ort, Basis, Warnung, Kopie), entscheidet
 * `src/shared/git/new-worktree.ts`.
 */
import { join } from 'node:path'
import { parseCheckoutStatus } from '../../shared/git/checkout-status'
import { gitAvailability } from '../../shared/git/git-availability'
import { mainBranchOf, remoteBranchesOf } from '../../shared/git/branches'
import {
  branchesOf,
  ticketNeedsCopy,
  uniqueWorktreeNames,
  worktreeBases,
  worktreeLocation,
  worktreeNames,
  worktreeOwnerOf,
  worktreePurpose,
  worktreeUnavailable
} from '../../shared/git/new-worktree'
import { gitMessageOf } from '../../shared/git/git-message'
import { commitCountOf, currentBranchOf } from '../../shared/git/worktree-output'
import { worktreeName } from '../../shared/git/worktrees'
import type { NewWorktreeFailure, TicketCopy } from '../../shared/git/worktree-preparation'
import type { NewWorktreeRequest, NewWorktreeResult, WorktreeSubject } from '../ports/git-worktrees'
import type { WorktreeForm } from '../../shared/new-session'
import { isRelativeInside, sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { GitCli, GitRun } from '../ports/git-cli'
import type { WorktreeFiles } from '../ports/git-files'
import type { Logger } from '../ports/logger'
import type { WorktreeMemory } from './worktree-memory'
import { listOf, NOT_MAIN } from './worktree-list'

/** Was Anlegen und Auswahl brauchen. */
export interface NewWorktreeSources {
  cli: GitCli
  files: WorktreeFiles
  platform: PathPlatform
  log: Pick<Logger, 'error'>
  /** `<kurz>` für eine freie Session; im Test fest. */
  shortId?: () => string
  /**
   * Der Ort der Worktrees aus „Workflow konfigurieren“ (worktree-management/05);
   * leer oder ohne Antwort ab Werk neben dem Ordner.
   */
  locationOf?: (environmentPath: string) => Promise<string>
}

/**
 * Ein neuer Worktree mit Branch und Basis (für `worktreeEnvironment`,
 * worktree-management/06), sonst wie es scheiterte; der Typ steht im Port `Git` (architecture/134).
 */
export type { NewWorktreeResult } from '../ports/git-worktrees'

/** Vier Zeichen aus `0-9a-f`. */
const randomShort = (): string =>
  Math.floor(Math.random() * 0x10000)
    .toString(16)
    .padStart(4, '0')

/** Taugt Git in diesem Ordner, und ist er der Hauptordner? Mit der Liste seiner Worktrees. */
async function inspect(environmentPath: string, sources: NewWorktreeSources) {
  const { cli, files } = sources
  if ((await files.kind(environmentPath)) !== 'directory') return { unavailable: 'no-repo' as const }
  const [version, head] = await Promise.all([cli.version(), cli.head(environmentPath)])
  const unavailable = worktreeUnavailable(gitAvailability(version, head))
  if (unavailable) return { unavailable }
  const list = await listOf(environmentPath, sources)
  if (list === undefined) return { unavailable: 'no-git' as const }
  if (list === NOT_MAIN) return { unavailable: 'not-main' as const }
  const headCommit = 'reason' in head ? null : head.stdout.trim() || null
  return { list, headCommit }
}

/** Die Branches; ohne Antwort keine. */
async function branchesIn(environmentPath: string, cli: GitCli): Promise<string[]> {
  const run = await cli.listBranches(environmentPath)
  return 'reason' in run || run.exitCode !== 0 ? [] : branchesOf(run.stdout)
}

/** Der eingestellte Ort; scheitert das Lesen, gilt der ab Werk. */
async function settingOf(environmentPath: string, sources: NewWorktreeSources): Promise<string> {
  try {
    return (await sources.locationOf?.(environmentPath)) ?? ''
  } catch (error) {
    sources.log.error('worktrees.location', error)
    return ''
  }
}

function previewMatches(actual: { branch: string; path: string }, expected?: { branch: string; path: string }) {
  return !expected || (actual.branch === expected.branch && actual.path === expected.path)
}

/** Name, Branch und Ort, die jetzt frei sind; nichts, wenn keiner frei ist. */
function freeNames(
  environmentPath: string,
  purpose: ReturnType<typeof worktreePurpose>,
  short: string,
  taken: { branches: string[]; linked: readonly { path: string }[] },
  place: { platform: PathPlatform; location: string }
) {
  const folders = taken.linked.map(({ path }) => worktreeName(path))
  const names = uniqueWorktreeNames(worktreeNames(purpose, short), { branches: taken.branches, folders })
  const location = names && worktreeLocation(environmentPath, names.name, place.platform, place.location)
  return names && location ? { ...names, path: location.path } : undefined
}

/** Ticket (relativ zur Umgebung, ohne Ausbruch) und Feature für den Zweck. */
const purposeOf = (subject: { ticket?: string | undefined; feature?: string | undefined; packageTitle?: string }) =>
  subject.packageTitle
    ? { kind: 'package' as const, title: subject.packageTitle }
    : worktreePurpose(
        subject.ticket !== undefined && isRelativeInside(subject.ticket) ? subject.ticket : undefined,
        subject.feature
      )

/**
 * Der Hauptbranch als Basis: der von `origin`, wie ihn das letzte Holen brachte, damit kein eigener Commit mitgeht, der
 * noch nirgends liegt; sonst `main` oder `master` auf dem Rechner. Ohne beide der ausgecheckte Branch.
 */
async function mainBase(environmentPath: string, branches: string[], cli: GitCli): Promise<string | undefined> {
  const remote = remoteBranchesOf(await cli.remoteBranches(environmentPath))
  const name = mainBranchOf(remote?.defaultRemote, branches)
  if (!name) return undefined
  return remote?.remote.some((branch) => branch.name === name) ? `origin/${name}` : name
}

/** Was der Dialog zur Wahl eines Worktrees braucht; `ticket` relativ zur Umgebung, `feature` als Ordnername. */
export async function worktreeForm(
  environmentPath: string,
  subject: WorktreeSubject,
  sources: NewWorktreeSources
): Promise<WorktreeForm> {
  const short = (sources.shortId ?? randomShort)()
  const found = await inspect(environmentPath, sources)
  if ('unavailable' in found) return { unavailable: found.unavailable, bases: [], dirty: false, short }
  const { cli } = sources
  const [current, branches, status, location] = await Promise.all([
    cli.currentBranch(environmentPath),
    branchesIn(environmentPath, cli),
    cli.status(environmentPath),
    settingOf(environmentPath, sources)
  ])
  const counts = 'reason' in status || status.exitCode !== 0 ? undefined : parseCheckoutStatus(status.stdout)
  const main = subject.fromMain ? await mainBase(environmentPath, branches, cli) : undefined
  const { base, bases } = worktreeBases(currentBranchOf(current) ?? null, found.headCommit, branches, main)
  const names = freeNames(
    environmentPath,
    purposeOf(subject),
    short,
    { branches, linked: found.list.linked },
    { platform: sources.platform, location }
  )
  return {
    ...(base !== undefined && { base }),
    bases,
    dirty: counts ? counts.changes + counts.conflicts > 0 : false,
    short,
    ...(names && { names })
  }
}

/**
 * Führt Git den Ordner `path` nach einem gescheiterten `worktree add` doch als
 * Worktree (worktree-management/17)? Nach einem Zeitlimit oder Abbruch mitten
 * im Auschecken kann er stehen bleiben; ein neuer Versuch legte sonst einen
 * zweiten an. Sagt Git nichts Lesbares, nein.
 */
async function listedNow(environmentPath: string, path: string, sources: NewWorktreeSources): Promise<boolean> {
  const list = await listOf(environmentPath, sources)
  return typeof list === 'object' && list.linked.some((entry) => sameFolder(entry.path, path, sources.platform))
}

/**
 * Nach einem gescheiterten `worktree add`: ganz ins Protokoll, für den Schritt
 * nur Git's erste Zeile. Führt Git den Ordner doch als Worktree, ist er halb
 * angelegt (`incomplete`) und wird als eigener gemerkt (`remember`), so löst
 * „Entfernen“ seine Sperre.
 */
async function failedAdd(
  environmentPath: string,
  { path, run, remember, cancelled }: { path: string; run: GitRun; remember: () => void; cancelled: boolean },
  sources: NewWorktreeSources
): Promise<NewWorktreeFailure> {
  if (!('reason' in run) && !cancelled)
    sources.log.error('worktrees.add', new Error(`${run.exitCode}\n${run.stderr.trim()}`.trim()))
  const gitMessage = gitMessageOf(run)
  const failed = { reason: 'reason' in run ? run.reason : ('exit' as const), ...(gitMessage && { gitMessage }) }
  if (!(await listedNow(environmentPath, path, sources))) return failed
  remember()
  return { ...failed, reason: 'incomplete', worktree: path }
}

/**
 * Abgebrochen, bevor Git den Worktree führt (worktree-management/19): Der
 * Branch, den `worktree add -b` eben anlegte, geht mit `branch -D`, wenn er
 * keine eigenen Commits hat (wie Q42); sonst bleibt er. Der Name war vor dem
 * Anlegen frei, also ist er aus diesem Start.
 */
async function dropFreshBranch(
  environmentPath: string,
  { branch, base, existing }: Parameters<GitCli['addWorktree']>[1],
  cli: GitCli
): Promise<void> {
  // Einen Branch, den es schon gab, löscht ein Abbruch nie (workflows/74).
  if (existing) return
  if (commitCountOf(await cli.countCommits(environmentPath, base, branch)) === 0)
    await cli.forceDeleteBranch(environmentPath, branch)
}

/**
 * Die Datei des Tickets in den Worktree, wenn sie im Hauptordner neu oder
 * geändert und nicht committet ist (Q15); ob sie sich kopieren ließ, sonst
 * nichts (worktree-management/25).
 */
async function copyTicket(
  environmentPath: string,
  worktree: string,
  ticket: string,
  sources: NewWorktreeSources
): Promise<TicketCopy | undefined> {
  const status = await sources.cli.status(environmentPath)
  if ('reason' in status || status.exitCode !== 0 || !ticketNeedsCopy(status.stdout, ticket)) return undefined
  const copied = await sources.files.copyFile(join(environmentPath, ticket), join(worktree, ticket), worktree)
  // Der Worktree steht trotzdem; der Agent findet das Ticket dann im Stand des letzten Commits.
  if (copied !== 'copied') sources.log.error('worktrees.copy-ticket', new Error(`${copied}: ${ticket}`))
  return { path: ticket, copied: copied === 'copied' }
}

/**
 * Legt einen Worktree an, gesperrt und ohne Upstream, merkt Besitzer und Basis
 * und kopiert die Datei des Tickets, wenn nötig. Nie eine Ausnahme: Ein
 * Fehler ist ein Grund. `signal` bricht `worktree add` ab
 * (worktree-management/19); führt Git den Ordner danach, ist er `incomplete`.
 */
export async function createWorktree(
  environmentPath: string,
  request: NewWorktreeRequest,
  sources: NewWorktreeSources,
  memory: Pick<WorktreeMemory, 'remember'>,
  signal?: AbortSignal,
  origin?: 'autopilot'
): Promise<NewWorktreeResult> {
  const found = await inspect(environmentPath, sources)
  if ('unavailable' in found) return { reason: 'unavailable' }
  const ticket = relativeTicket(request.ticket)
  const purpose = purposeOf(request)
  const [branches, location] = await Promise.all([
    branchesIn(environmentPath, sources.cli),
    settingOf(environmentPath, sources)
  ])
  const short = /^[0-9a-z]{1,12}$/.test(request.short) ? request.short : randomShort()
  const names = freeNames(
    environmentPath,
    purpose,
    short,
    { branches, linked: found.list.linked },
    { platform: sources.platform, location }
  )
  if (!names || !previewMatches(names, request.expected)) return { reason: 'exists' }
  const branch = preferredBranch(names.branch, request, branches)
  if (!branch) return { reason: 'exists' }
  const added = { path: names.path, branch, base: request.base }
  // Ohne Signal kein drittes Argument: Der Aufruf bleibt, wie er war.
  const wanted = { ...added, ...(request.existingBranch && { existing: true }) }
  const run = await sources.cli.addWorktree(environmentPath, wanted, ...(signal ? [signal] : []))
  const remembered = { owner: worktreeOwnerOf(purpose), base: request.base }
  const remember = () => memory.remember(environmentPath, names.path, remembered)
  const cancelled = signal?.aborted === true
  if ('reason' in run || run.exitCode !== 0) {
    const failed = await failedAdd(environmentPath, { path: names.path, run, remember, cancelled }, sources)
    if (!cancelled || failed.reason === 'incomplete') return failed
    await dropFreshBranch(environmentPath, wanted, sources.cli)
    return { reason: 'cancelled' }
  }
  memory.remember(environmentPath, names.path, { ...remembered, ...automaticOrigin(origin, branch) })
  const copied =
    ticket !== undefined && purpose.kind === 'ticket'
      ? await copyTicket(environmentPath, names.path, ticket, sources)
      : undefined
  return { ...added, ...(copied && { ticket: copied }) }
}

function relativeTicket(ticket: string | undefined) {
  return ticket !== undefined && isRelativeInside(ticket) ? ticket : undefined
}

function preferredBranch(fallback: string, request: NewWorktreeRequest, taken: string[]) {
  if (request.existingBranch) return request.pullRequestBranch
  const branch = request.pullRequestBranch ?? fallback
  return taken.includes(branch) ? undefined : branch
}
function automaticOrigin(origin: 'autopilot' | undefined, branch: string) {
  return origin === 'autopilot' ? { automaticBranch: branch } : {}
}
