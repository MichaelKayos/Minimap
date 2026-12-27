/**
 * Einen neuen Worktree vorbereiten (worktree-management/06, Spec Q21–Q23):
 * erst die ignorierten Dateien nach `.worktreeinclude` aus dem Hauptordner
 * kopieren, dann die Befehle aus `.minimap/worktree.json` des Worktrees
 * ausführen, sonst die Installation zur Lockdatei; Befehle nur, wenn der
 * Nutzer genau diese für den Ordner zugelassen hat (Q34). Was gilt, entscheiden
 * `src/shared/git/worktree-include.ts` und `src/shared/git/worktree-setup.ts`.
 * Nie eine Ausnahme: Ein Fehler ist ein Ergebnis, der Worktree bleibt.
 */
import { join } from 'node:path'
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import { includedIn, includePlan, parseIgnoredEntries, parseWorktreeInclude } from '../../shared/git/worktree-include'
import {
  lockfileNames,
  sameCommands,
  setupOrigins,
  setupPlan,
  SETUP_TIMEOUT_MS,
  WORKTREE_CONFIG,
  type SetupOrigin,
  type SetupPlan,
  type SetupSystem
} from '../../shared/git/worktree-setup'
import { worktreeEnvironment, type AgentWorktree } from '../../shared/git/worktree-agent'
import type { PathPlatform } from '../../shared/path-containment'
import type { GitCli } from '../ports/git-cli'
import type { PreparationFiles, WorktreeFiles } from '../ports/git-files'
import type { PrepareResult } from '../../shared/git/worktree-preparation'
import type { SetupShell } from '../ports/setup-shell'
import type { SetupApprovals } from './setup-approval'

/** Die Datei mit den Mustern, im Hauptordner. */
const INCLUDE_FILE = '.worktreeinclude'

/** Was die Vorbereitung braucht. */
export interface PrepareSources {
  cli: Pick<GitCli, 'listIgnored'>
  files: Pick<WorktreeFiles, 'kind'> & PreparationFiles
  setup: SetupShell
  platform: PathPlatform
  /** Welche Befehle der Nutzer je Ordner zugelassen hat (Q34). */
  approvals: Pick<SetupApprovals, 'approved' | 'approve'>
}

/** Wohin die Vorbereitung berichtet, und womit ihre Befehle laufen. */
interface PrepareReport {
  /** Bindung an Fenster, Zielordner und aktuelle Ausführungsrichtlinie. */
  permitted?: ((folder: string) => boolean) | undefined
  /** Der Schritt beginnt: `copying` die Dateien, `setup` die Befehle (nur wenn es welche gibt). */
  phase(step: 'copying' | 'setup'): void
  /** Ausgabe der Befehle, ohne Steuerzeichen des Terminals. */
  output(text: string): void
  /** `.worktreeinclude` traf keine Datei: „Nichts zu kopieren“ (worktree-management/25). */
  nothing?: (() => void) | undefined
  /** Variablen für die Befehle (`worktreeEnvironment`). */
  env: Readonly<Record<string, string>>
  /** Bricht Kopieren und Befehle ab: beim Beenden der App und mit „Abbrechen“ (worktree-management/19). */
  signal?: AbortSignal | undefined
  /**
   * Die Befehle, die der Nutzer gerade mit „Ausführen“ zugelassen hat (Q34).
   * Dann sind die Dateien schon kopiert; die Zustimmung gilt nur, wenn der
   * Worktree noch genau diese Befehle nennt.
   */
  approved?: readonly string[] | undefined
}

const systemOf = (platform: PathPlatform): SetupSystem => (platform === 'win32' ? 'windows' : 'posix')

/** Die Dateien, die nach `.worktreeinclude` in den Worktree gehören, relativ zum Hauptordner. */
async function includedFiles(
  environmentPath: string,
  { cli, files }: Pick<PrepareSources, 'cli' | 'files'>
): Promise<string[] | undefined> {
  const text = await files.readConfig(join(environmentPath, INCLUDE_FILE))
  const rules = text === undefined ? [] : parseWorktreeInclude(text)
  if (rules.length === 0) return []
  const ignored = await cli.listIgnored(environmentPath)
  if ('reason' in ignored || ignored.exitCode !== 0) return undefined
  const plan = includePlan(rules, parseIgnoredEntries(ignored.stdout))
  const found = [...plan.files]
  for (const folder of [...plan.folders, ...plan.search]) {
    const inside = (await files.listFiles(join(environmentPath, folder))) ?? []
    for (const file of inside) {
      const path = `${folder}/${file}`
      if (plan.folders.includes(folder) || includedIn(rules, folder, path)) found.push(path)
    }
  }
  return found
}

/**
 * Kopiert, was `.worktreeinclude` nennt; ohne die Datei oder ohne Treffer
 * nichts, und das meldet `nothing` (worktree-management/25). Ein Abbruch hält
 * vor der nächsten Datei (worktree-management/19).
 */
async function copyIncluded(
  environmentPath: string,
  worktree: string,
  sources: Pick<PrepareSources, 'cli' | 'files'>,
  { signal, nothing, permitted }: Pick<PrepareReport, 'signal' | 'nothing' | 'permitted'>
): Promise<PrepareResult> {
  const found = await includedFiles(environmentPath, sources)
  if (!found) return { ok: false, step: 'copy', ignored: true }
  if (found.length === 0) nothing?.()
  const failed: string[] = []
  for (const file of found) {
    if (signal?.aborted) return { ok: false, step: 'copy', cancelled: true }
    if (permitted && !permitted(worktree)) return denied
    const copied = await sources.files.copyPlainFile(join(environmentPath, file), join(worktree, file), worktree)
    if (copied === 'failed') failed.push(file)
  }
  return failed.length ? { ok: false, step: 'copy', files: failed } : { ok: true }
}

/** Die Befehle der Vorbereitung in `folder` (Worktree oder, für den Dialog, Hauptordner), mit ihrer Herkunft. */
async function setupPlanIn(
  folder: string,
  { files, platform }: Pick<PrepareSources, 'files' | 'platform'>
): Promise<(SetupPlan & { origins: SetupOrigin[] }) | undefined> {
  const names = lockfileNames()
  const [config, kinds] = await Promise.all([
    files.readConfig(join(folder, WORKTREE_CONFIG)),
    Promise.all(names.map((name) => files.kind(join(folder, name))))
  ])
  const present = names.filter((_name, index) => kinds[index] === 'file')
  const plan = setupPlan(config, present, systemOf(platform))
  return plan && { ...plan, origins: setupOrigins(plan, present) }
}

/**
 * Fehlt für die Befehle eines neuen Worktrees sicher die Zustimmung, schon bevor es ihn gibt? Gilt für einen
 * Hauptordner ohne offene Änderungen. Eine ignorierte Datei der Vorbereitung fehlt im neuen Worktree: Dann ist es offen.
 */
async function lacksApproval(environmentPath: string, sources: PrepareSources): Promise<boolean> {
  const plan = await setupPlanIn(environmentPath, sources)
  if (!plan || sources.approvals.approved(environmentPath, plan.commands)) return false
  const ignored = await sources.cli.listIgnored(environmentPath)
  if ('reason' in ignored || ignored.exitCode !== 0) return false
  const names = [WORKTREE_CONFIG, ...lockfileNames()]
  return !parseIgnoredEntries(ignored.stdout).some(({ path, folder }) =>
    names.some((name) => name === path || (folder && name.startsWith(`${path}/`)))
  )
}

/** Führt die Befehle nacheinander aus; der erste, der scheitert, beendet die Vorbereitung. */
async function runSetup(worktree: string, plan: SetupPlan, setup: SetupShell, report: PrepareReport) {
  for (const command of plan.commands) {
    const stop = refusal(report, worktree)
    if (stop) return stop
    report.output(`> ${command}\n`)
    const run = await setup.run(command, {
      cwd: worktree,
      env: report.env,
      timeoutMs: SETUP_TIMEOUT_MS,
      signal: report.signal,
      output: (chunk) => report.output(stripVTControlCharacters(chunk))
    })
    if ('reason' in run) return { ok: false as const, step: 'setup' as const, command, reason: run.reason }
    if (run.exitCode !== 0) return { ok: false as const, step: 'setup' as const, command, exitCode: run.exitCode }
  }
  return { ok: true as const }
}

const denied = { ok: false, step: 'setup', denied: true } as const
function refusal(report: PrepareReport, worktree: string) {
  if (report.signal?.aborted) return { ok: false, step: 'copy', cancelled: true } as const
  if (report.permitted && !report.permitted(worktree)) return denied
}

/** Darf die Vorbereitung diese Befehle ausführen? Eine frische Zustimmung merkt sie sich. */
function allowed(
  environmentPath: string,
  commands: string[],
  approvals: PrepareSources['approvals'],
  approved?: readonly string[]
) {
  if (!sameCommands(approved, commands)) return approvals.approved(environmentPath, commands)
  approvals.approve(environmentPath, commands)
  return true
}

/**
 * Bereitet den neuen Worktree `worktree` vor: Dateien, dann Befehle, die der
 * Worktree selbst nennt. Der Schritt „Worktree wird vorbereitet“ beginnt nur,
 * wenn es Befehle gibt; sind sie für den Ordner nicht zugelassen, endet die
 * Vorbereitung dort mit der Frage danach (`approval`, Q34).
 */
export async function prepareWorktree(
  environmentPath: string,
  worktree: string,
  sources: PrepareSources,
  report: PrepareReport
): Promise<PrepareResult> {
  const unavailable = refusal(report, worktree)
  if (unavailable) return unavailable
  if (report.approved === undefined) {
    report.phase('copying')
    const copied = await copyIncluded(environmentPath, worktree, sources, report)
    if (!copied.ok) return copied
    if (report.signal?.aborted) return { ok: false, step: 'copy', cancelled: true }
  }
  const plan = await setupPlanIn(worktree, sources)
  const stop = refusal(report, worktree)
  if (stop) return stop
  if (!plan) return { ok: true }
  report.phase('setup')
  if (!allowed(environmentPath, plan.commands, sources.approvals, report.approved)) {
    return { ok: false, step: 'setup', approval: plan.commands, origins: plan.origins }
  }
  const result = await runSetup(worktree, plan, sources.setup, report)
  return result.ok ? (refusal(report, worktree) ?? result) : result
}

/**
 * Die Vorbereitung, einmal im Zusammenbau angelegt. Mit `approved` (nach
 * „Ausführen“) nur noch die Befehle. Beim Beenden der App bricht
 * `dispose` laufende Befehle ab, samt allem, was sie starteten.
 */
export function createWorktreePreparation(sources: PrepareSources) {
  const running = new Set<AbortController>()
  return {
    /** Bereitet einen gerade angelegten Worktree vor, mit seinen Variablen (`worktreeEnvironment` aus `worktree-agent.ts`, samt `MINIMAP_PORT_BASE`). */
    async prepare(
      environmentPath: string,
      worktreePath: string,
      worktree: AgentWorktree,
      report: Pick<PrepareReport, 'phase' | 'output' | 'approved' | 'signal' | 'nothing' | 'permitted'>
    ): Promise<PrepareResult> {
      const controller = new AbortController()
      running.add(controller)
      // „Abbrechen“ im Aufbau (worktree-management/19) wie das Beenden der App.
      const { signal: cancel, ...rest } = report
      const signal = cancel ? AbortSignal.any([controller.signal, cancel]) : controller.signal
      try {
        return await prepareWorktree(environmentPath, worktreePath, sources, {
          ...rest,
          env: worktreeEnvironment(worktree),
          signal
        })
      } finally {
        running.delete(controller)
      }
    },
    /** Gäbe es im Hauptordner Befehle der Vorbereitung? Für die Schritte, die der Aufbau zeigt. */
    expectsSetup: async (environmentPath: string): Promise<boolean> =>
      (await setupPlanIn(environmentPath, sources)) !== undefined,
    needsApproval: (environmentPath: string): Promise<boolean> => lacksApproval(environmentPath, sources),
    dispose(): void {
      for (const controller of running) controller.abort()
      running.clear()
    }
  }
}

export type WorktreePreparation = ReturnType<typeof createWorktreePreparation>
