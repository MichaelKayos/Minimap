/**
 * Hält die Anzeige des Checkouts in der Statusleiste aktuell (ADR 0017): ein
 * `git status` je Fenster, das nächste erst nach dem Ende des vorigen, seltener,
 * solange sich nichts ändert. Ohne nutzbares Git startet der Wächter nichts
 * weiter und meldet einmal nichts; die Statusleiste zeigt dann nur den Branch.
 */
import type { AbsolutePath } from '../../shared/brands'
import path from 'node:path'
import { git } from '../../shared/contract/git'
import { locateGit } from '../../shared/git/git-location'
import {
  OPERATION_MARKERS,
  operationFrom,
  parseCheckoutStatus,
  sameCheckout,
  type CheckoutStatus
} from '../../shared/git/checkout-status'
import {
  checkoutIdOf,
  headOfStatus,
  statusWordOf,
  upstreamWordOf,
  type CheckoutFacts
} from '../../shared/git/checkout-facts'
import { gitVersionSuffices } from '../../shared/git/git-version'
import { poll } from '../../shared/util/follow'
import { publish } from '../page/publish'
import { createNextLook } from './next-look'
import { WindowPart, type ScopeOf } from '../page/connection-scope'
import type { Disposable } from '../ports/disposable'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'
import type { Connection } from '../ports/connection'

/** Der Grundabstand; ohne Änderung wächst er bis aufs Vierfache (`poll`). */
const CHECK_MS = 2_000

/** Was der Wächter von außen braucht. */
export interface CheckoutSources {
  cli: Pick<GitCli, 'version' | 'status'>
  files: Pick<GitFiles, 'kind' | 'readText'>
}

/** Reicht das `git` im PATH? Fehlt es oder ist es zu alt, nein. */
export async function gitUsable(cli: Pick<GitCli, 'version'>): Promise<boolean> {
  const run = await cli.version()
  return !('reason' in run) && run.exitCode === 0 && gitVersionSuffices(run.stdout)
}

/**
 * Der Zustand des Checkouts, zu dem `start` gehört; `null` ohne Repo und bei
 * jedem Fehler des Aufrufs. Nie „sauber“, wenn Git nichts Lesbares sagt.
 */
export async function readCheckout(
  start: string,
  sources: CheckoutSources,
  paths: path.PlatformPath = path
): Promise<CheckoutStatus | null> {
  return (await readCheckoutLook(start, sources, paths))?.status ?? null
}

/**
 * Die Marken im Git-Ordner: die Sperre des Index und die Dateien einer laufenden Operation. Je ein `stat`.
 */
async function markersIn(gitDir: string, files: GitFiles, paths: path.PlatformPath): Promise<Set<string>> {
  const present = new Set<string>()
  for (const name of ['index.lock', ...OPERATION_MARKERS.map((marker) => marker.name)]) {
    if (await files.kind(paths.join(gitDir, name))) present.add(name)
  }
  return present
}

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size === b.size && [...a].every((name) => b.has(name))

/**
 * Ein Blick: der Zustand für die Statusleiste und, aus derselben Ausgabe von `git status`, was die Ereignisse `git.*`
 * brauchen (architecture/131): Arbeitskopie, Branch, Commit, Zustand und Upstream als Wörter. Die Fakten nur, wenn
 * der Stand feststeht: Hält ein anderes `git` die Sperre des Index oder ändern sich die Marken einer Operation
 * während des Lesens (ein Merge schreibt noch), wäre es ein Zwischenstand, und der wird kein Ereignis. Dieselben
 * Fakten liest `api.git.state` (`./checkout-state.ts`, architecture/132).
 */
export async function readCheckoutLook(
  start: string,
  { cli, files }: CheckoutSources,
  paths: path.PlatformPath = path
): Promise<{ status: CheckoutStatus; facts: CheckoutFacts | null } | null> {
  const gitDir = (await locateGit(start, files, paths).catch(() => undefined))?.gitDir
  if (!gitDir) return null
  const before = await markersIn(gitDir, files, paths)
  const run = await cli.status(start)
  if ('reason' in run || run.exitCode !== 0) return null
  const counts = parseCheckoutStatus(run.stdout)
  if (!counts) return null
  const present = await markersIn(gitDir, files, paths)
  const status = { ...counts, operation: operationFrom(present) }
  const settled = !present.has('index.lock') && sameSet(before, present)
  const head = settled ? headOfStatus(run.stdout) : undefined
  const facts = head && {
    checkout: checkoutIdOf(gitDir),
    ...head,
    status: statusWordOf(status),
    upstream: upstreamWordOf(status)
  }
  return { status, facts: facts ?? null }
}

/** Wer erfährt, was jeder Blick fand, auch ohne Änderung für die Statusleiste: die Ereignisse `git.*`. */
interface CheckoutObserver {
  /** Ein Wächter der Umgebung beginnt; `close`, wenn er endet. */
  open(environmentPath: AbsolutePath): { seen(facts: CheckoutFacts | null): void; close(): void }
}

interface CheckoutWatch {
  /** Gleich nachsehen, etwa weil der Branch wechselte. */
  now(): void
  close(): void
}

/** Meldet den Zustand und danach jede Änderung. Ohne nutzbares Git einmal `null`, dann nichts mehr. */
export function watchCheckout(
  environmentPath: AbsolutePath,
  show: (checkout: CheckoutStatus | null) => void,
  sources: CheckoutSources,
  checkMs = CHECK_MS,
  /** Ein Blick fand nichts Neues (`next-look.ts`). */
  unchanged: () => void = () => undefined,
  /** Was jeder Blick fand, auch ein neuer Commit auf sauberem Stand, den die Statusleiste nicht zeigt. */
  seen: (facts: CheckoutFacts | null) => void = () => undefined
): CheckoutWatch {
  let closed = false
  let poller: ReturnType<typeof poll<CheckoutStatus | null>> | undefined
  void gitUsable(sources.cli).then(
    (usable) => {
      if (closed) return
      if (!usable) {
        show(null)
        return
      }
      poller = poll<CheckoutStatus | null>({
        async look() {
          const look = await readCheckoutLook(environmentPath, sources)
          if (!closed) seen(look?.facts ?? null)
          return look?.status ?? null
        },
        same: sameCheckout,
        async apply(checkout, live) {
          if (live()) show(checkout)
          return true
        },
        unchanged,
        ms: checkMs,
        // `readCheckout` wirft nicht; was doch fliegt, kommt beim nächsten Mal wieder.
        failed: () => undefined
      })
    },
    () => {
      if (!closed) show(null)
    }
  )
  return {
    now: () => poller?.now(),
    close() {
      closed = true
      poller?.close()
    }
  }
}

/** Je Fenster läuft höchstens ein Wächter. Er endet mit dem Fenster. */
class CheckoutOfWindow implements Disposable {
  readonly nextLook = createNextLook('checkout')
  watch: CheckoutWatch | undefined
  observation: ReturnType<CheckoutObserver['open']> | undefined

  dispose(): void {
    this.watch?.close()
    this.watch = undefined
    this.observation?.close()
    this.observation = undefined
  }
}

/** Der Zustand des Checkouts je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (architecture/99). */
export function createCheckoutWatch(observer?: CheckoutObserver) {
  const checkouts = new WindowPart<CheckoutOfWindow>()

  /** Ab jetzt zeigt das Fenster den Zustand des Checkouts der Umgebung. Er kommt sofort, danach bei jeder Änderung. */
  function showGitCheckout(
    environmentPath: AbsolutePath,
    contents: Connection,
    scopeOf: ScopeOf,
    sources: CheckoutSources
  ): void {
    const scope = scopeOf(contents)
    const watcher = checkouts.of(scope, () => new CheckoutOfWindow())
    watcher.dispose()
    // Eine Seite, die schon weg ist, bekommt keinen Wächter mehr.
    if (!scope.alive) return
    const observation = observer?.open(environmentPath)
    watcher.observation = observation
    watcher.watch = watchCheckout(
      environmentPath,
      (checkout) => publish(contents, git.checkout, checkout),
      sources,
      CHECK_MS,
      () => watcher.nextLook.unchanged(contents),
      (facts) => observation?.seen(facts)
    )
  }

  /** Der Branch des Fensters wechselte: Der Zustand gilt nicht mehr, gleich nachsehen. */
  function refreshGitCheckout(contents: Connection, scopeOf: ScopeOf): void {
    const scope = scopeOf(contents)
    checkouts.find(scope)?.watch?.now()
  }

  /** Das Fenster erfährt einmal auch einen Blick, der nichts Neues fand (`git.looked`). */
  function announceNextLook(contents: Connection, scopeOf: ScopeOf): void {
    checkouts.find(scopeOf(contents))?.nextLook.want()
  }

  return {
    showGitCheckout,
    refreshGitCheckout,
    announceNextLook,
    /** Beendet die Wächter aller Fenster: mit dem Haupt-Teil der Erweiterung Git (architecture/130). */
    dispose: () => checkouts.dispose()
  }
}

export type GitCheckoutWatch = ReturnType<typeof createCheckoutWatch>
