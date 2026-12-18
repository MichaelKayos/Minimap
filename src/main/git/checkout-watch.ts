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
interface CheckoutSources {
  cli: GitCli
  files: GitFiles
}

/** Reicht das `git` im PATH? Fehlt es oder ist es zu alt, nein. */
export async function gitUsable(cli: GitCli): Promise<boolean> {
  const run = await cli.version()
  return !('reason' in run) && run.exitCode === 0 && gitVersionSuffices(run.stdout)
}

/**
 * Der Zustand des Checkouts, zu dem `start` gehört; `null` ohne Repo und bei
 * jedem Fehler des Aufrufs. Nie „sauber“, wenn Git nichts Lesbares sagt.
 */
export async function readCheckout(
  start: string,
  { cli, files }: CheckoutSources,
  paths: path.PlatformPath = path
): Promise<CheckoutStatus | null> {
  const gitDir = (await locateGit(start, files, paths).catch(() => undefined))?.gitDir
  if (!gitDir) return null
  const run = await cli.status(start)
  if ('reason' in run || run.exitCode !== 0) return null
  const counts = parseCheckoutStatus(run.stdout)
  if (!counts) return null
  const present = new Set<string>()
  for (const { name } of OPERATION_MARKERS) {
    if (await files.kind(paths.join(gitDir, name))) present.add(name)
  }
  return { ...counts, operation: operationFrom(present) }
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
  unchanged: () => void = () => undefined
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
        look: () => readCheckout(environmentPath, sources),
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

  dispose(): void {
    this.watch?.close()
    this.watch = undefined
  }
}

/** Der Zustand des Checkouts je Fenster: Der Zusammenbau baut das einmal, so teilen zwei Zusammenbauten keinen Teil (architecture/99). */
export function createCheckoutWatch() {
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
    watcher.watch = watchCheckout(
      environmentPath,
      (checkout) => publish(contents, git.checkout, checkout),
      sources,
      CHECK_MS,
      () => watcher.nextLook.unchanged(contents)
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

  return { showGitCheckout, refreshGitCheckout, announceNextLook }
}

export type GitCheckoutWatch = ReturnType<typeof createCheckoutWatch>
