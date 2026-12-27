/**
 * Der Bereich eines Tokens je Session (agenten-zugriff/25, ADR 0047): Es kann enger sein als seine Session, nie weiter.
 * Mit Lauf (`CallerRun`) gilt es für Operationen nur für eigene Läufe (`callers: 'own-runs'`, die Interaktionsseiten)
 * nur aus dem Arbeitsordner des Laufs, für alle übrigen aus der Umgebung samt ihren Worktrees, auch denen neben ihr:
 * So behält ein Agent, der in einem Worktree arbeitet, seinen Zugang. Ordner werden in kanonischer Form (realpath)
 * verglichen; ein Aufruf aus einem fremden Ordner beendet das Token nicht. Ein dauerhaftes Token (Session im Terminal,
 * `claude --bg` oder Codex, Pro-Modus) gilt für die übrigen Operationen aus jedem Ordner. Bei `claude --bg` kennt es
 * seine Session erst nach dem Start: `bind` nennt sie nach, bis dahin wartet jeder Aufruf. Endet das Token, brechen seine offenen Aufrufe über
 * `ended` ab.
 *
 * Das Tor (`./gate.ts`) fragt den Halt bei jedem Aufruf. Er hängt am erkannten Aufrufer, damit kein Gesicht ihn
 * vergisst, und geht nicht an Handler oder Register weiter.
 */
import type { CallerRun } from '../../shared/agent-api/caller'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { containsPath, type PathPlatform } from '../../shared/path-containment'

/** Wie Ordner verglichen werden: die kanonische Form (`undefined`, wenn es den Ordner nicht gibt) und das System. */
export interface FolderForm {
  canonical(path: string): Promise<string | undefined>
  readonly platform: PathPlatform
  /** Die Worktrees einer Umgebung, bei jedem Aufruf neu gefragt; ohne zählt nur ihr Ordner. */
  rootsOf?(environment: AbsolutePath): readonly string[]
}

/** Was das Tor von einem Token mit Bereich wissen muss. */
export interface TokenHold {
  /** Bricht ab, sobald das Token endet. */
  readonly ended: AbortSignal
  /**
   * Gilt das Token aus dem Ordner des Aufrufs? `run`: nur aus dem Arbeitsordner des Laufs; `environment`: aus der
   * Umgebung samt Worktrees. Ohne Ordner nie; ein Token ohne Lauf gilt überall.
   */
  inside(folder: string | undefined, reach: 'run' | 'environment'): Promise<boolean>
  /**
   * Die Session des Tokens, bei einem dauerhaften erst, sobald `bind` sie nennt; `undefined`, wenn vorher das Token
   * endet oder `signal` abbricht. Ein Lauf, der seine Session nicht nannte, wartet nicht.
   */
  session(signal: AbortSignal): Promise<{ readonly sessionId?: SessionId } | undefined>
}

/** Der Halt mit den Enden, die nur der Speicher der Tokens bedient. */
interface OwnedHold extends TokenHold {
  bind(sessionId: SessionId): void
  end(): void
}

export function createTokenHold(
  {
    run,
    sessionId,
    environment
  }: { run?: CallerRun | undefined; sessionId?: SessionId | undefined; environment: AbsolutePath },
  folders: FolderForm | undefined,
  lasting: boolean
): OwnedHold {
  const life = new AbortController()
  type Named = { readonly sessionId?: SessionId }
  let name: (session: Named) => void = () => undefined
  const named = new Promise<Named>((resolve) => (name = resolve))
  if (sessionId !== undefined) name({ sessionId })
  else if (!lasting) name({})
  // Beim Ausgeben gelesen: Ein Verweis, den der Lauf später umhängt, verschiebt den Bereich nicht.
  const workdir = run && folders?.canonical(run.workdir).catch(() => undefined)
  /** Die Ordner, aus denen der Aufruf kommen darf; der Arbeitsordner gehört immer dazu. */
  const rootsFor = async (reach: 'run' | 'environment', { canonical, rootsOf }: FolderForm) => {
    const wider = reach === 'run' ? [] : [environment, ...(rootsOf?.(environment) ?? [])]
    return Promise.all([workdir, ...wider.map((root) => canonical(root).catch(() => undefined))])
  }
  return {
    ended: life.signal,
    async inside(folder, reach) {
      if (!run || (lasting && reach === 'environment')) return true
      if (!folders || folder === undefined) return false
      const [roots, asked] = await Promise.all([
        rootsFor(reach, folders),
        folders.canonical(folder).catch(() => undefined)
      ])
      return (
        asked !== undefined && roots.some((root) => root !== undefined && containsPath(root, asked, folders.platform))
      )
    },
    async session(signal) {
      const stop = AbortSignal.any([signal, life.signal])
      if (stop.aborted) return undefined
      let done: () => void = () => undefined
      const stopped = new Promise<undefined>((resolve) => (done = () => resolve(undefined)))
      stop.addEventListener('abort', done, { once: true })
      try {
        return await Promise.race([stopped, named])
      } finally {
        stop.removeEventListener('abort', done)
      }
    },
    bind: (id) => name({ sessionId: id }),
    end: () => life.abort()
  }
}
