/**
 * Die Entscheidungen der Startseite, ohne Vue: welche Karten sie zeigt, wie
 * viele Ordner dich brauchen und wohin die Pfeiltasten den Fokus tragen.
 * `StartPage.vue` stellt nur dar.
 */
import { readableError, type ReadableError } from '../errors/readable-error'
import type { RecentEnvironment } from '../../../shared/environment'
import type { StartMessages } from '../../../shared/i18n/start'
import type { SandboxChangesReply } from '../../../shared/sandbox/changes'
import type { KeepRefusal } from '../../../shared/sandbox/keeping'
import type { DeletionRefusal } from '../../../shared/sandbox/deletion'
import type { OrphanedSandbox, OrphanKeepReply } from '../../../shared/sandbox/orphan'
import type { SandboxRemoveReply } from '../../../shared/sandbox/removal'
import type { SandboxFailure, SandboxReply } from '../../../shared/sandbox/model'
import type { SessionOverview, SessionOverviews } from '../../../shared/session'

/** So lange gilt „Rückgängig“ nach dem Entfernen eines Eintrags (U19). */
export const UNDO_MS = 8000

/** Ein Sandbox-Projekt ließ sich nicht anlegen; `error` nur, wenn schon der Aufruf scheiterte. */
interface SandboxNotCreated {
  action: 'sandboxFailed'
  reason: SandboxFailure
  error?: ReadableError
}

/** Was nach „Behalten …“ und „Löschen“ einer verwaisten Sandbox zu sagen bleibt. */
type OrphanNotice =
  | { action: 'keepFailed'; reason: KeepRefusal; error?: ReadableError }
  | { action: 'removeFailed'; reason: DeletionRefusal; error?: ReadableError }
  | { action: 'keptWithout'; gap: 'recents' | 'links' | 'worktrees'; path: string; error?: ReadableError }

/** Öffnen, Anlegen, Entfernen oder Rückgängig scheiterte: ein Hinweis über der Liste, die Karten bleiben. */
export type ActionFailure =
  | { action: 'openFailed' | 'forgetFailed' | 'restoreFailed'; error: ReadableError }
  | SandboxNotCreated
  | OrphanNotice

/** Legt eine Sandbox an; `undefined`, wenn sie offen ist, sonst der Hinweis. */
export async function sandboxFailure(create: () => Promise<SandboxReply>): Promise<SandboxNotCreated | undefined> {
  try {
    const reply = await create()
    return 'reason' in reply ? { action: 'sandboxFailed', reason: reply.reason } : undefined
  } catch (error) {
    return { action: 'sandboxFailed', reason: 'failed', error: readableError(error) }
  }
}

/** Behält eine verwaiste; der Hinweis, wenn sie blieb oder der Nutzer sonst etwas suchte. Abbrechen ist keiner. */
export async function orphanKept(keep: () => Promise<OrphanKeepReply>): Promise<OrphanNotice | undefined> {
  try {
    const reply = await keep()
    if ('reason' in reply) return { action: 'keepFailed', reason: reply.reason }
    if ('cancelled' in reply) return undefined
    const gap = (['worktrees', 'links', 'recents'] as const).find((one) => reply.gaps.includes(one))
    return gap && { action: 'keptWithout', gap, path: reply.path }
  } catch (error) {
    return { action: 'keepFailed', reason: 'failed', error: readableError(error) }
  }
}

/** Löscht eine Sandbox; der Hinweis, wenn sie blieb. Abbrechen ist keiner. */
export async function sandboxRemoved(remove: () => Promise<SandboxRemoveReply>): Promise<OrphanNotice | undefined> {
  try {
    const reply = await remove()
    return 'reason' in reply ? { action: 'removeFailed', reason: reply.reason } : undefined
  } catch (error) {
    return { action: 'removeFailed', reason: 'failed', error: readableError(error) }
  }
}

/** Der Satz zu einem Hinweis. */
export function failureText(t: StartMessages, failure: ActionFailure): string {
  switch (failure.action) {
    case 'sandboxFailed':
      return t.sandbox.failed[failure.reason]
    case 'keepFailed':
      return t.sandbox.keepFailed[failure.reason]
    case 'removeFailed':
      return t.sandbox.removeFailed[failure.reason]
    case 'keptWithout':
      return t.sandbox.keptWithout[failure.gap](failure.path)
    case 'forgetFailed':
    case 'openFailed':
    case 'restoreFailed':
      return t.start[failure.action](failure.error.text)
  }
}

export interface StartCard {
  environment: RecentEnvironment
  /** Die Übersicht der Sessions, soweit es schon eine gibt. */
  overview: SessionOverview | undefined
  /** Nur an einer Sandbox, und erst, wenn die Antwort da ist. */
  changes: SandboxChangesReply | undefined
  /** Nur an einer verwaisten Sandbox. */
  orphan?: OrphanedSandbox
}

/** Verwaiste zuerst (ADR 0048, Entscheidung 14), auch ohne Eintrag in der Liste; danach jeder andere Ordner. */
function orphansFirst(
  environments: RecentEnvironment[],
  orphans: readonly OrphanedSandbox[]
): Pick<StartCard, 'environment' | 'orphan'>[] {
  const isOrphan = new Set(orphans.map(({ path }) => path))
  const loose = orphans.map((orphan) => {
    const { name, path, createdAt } = orphan
    return { environment: { name, path, openedAt: createdAt, sandbox: true as const }, orphan }
  })
  return [...loose, ...environments.filter(({ path }) => !isOrphan.has(path)).map((environment) => ({ environment }))]
}

/** Jede Umgebung mit ihrer Übersicht; ohne Liste (noch nicht geladen) gibt es keine Karten. */
export function startCards(
  environments: RecentEnvironment[] | undefined,
  overviews: SessionOverviews,
  changes: Readonly<Record<string, SandboxChangesReply>> = {},
  orphans: readonly OrphanedSandbox[] = []
): StartCard[] | undefined {
  return (
    environments &&
    orphansFirst(environments, orphans).map((card) => ({
      ...card,
      overview: card.orphan ? undefined : overviews[card.environment.path],
      changes: changes[card.environment.path]
    }))
  )
}

/** Wie viele Ordner eine Session haben, die dich braucht; ein fehlender Ordner zählt nicht. */
export function needYouCount(cards: StartCard[] | undefined): number {
  return (
    cards?.filter(({ environment, overview }) => !environment.missing && overview?.status === 'needs-you').length ?? 0
  )
}

/** Die Liste ist geladen und leer. */
export const noEnvironments = (environments: readonly unknown[] | undefined): boolean => environments?.length === 0

/** Die Zahlen fehlen, obwohl es Karten gibt, die sie zeigen würden. */
export const overviewFailed = (unavailable: boolean, cards: StartCard[] | undefined): boolean =>
  unavailable && !!cards?.length

/** Nach dem Entfernen bekommt der Eintrag an derselben Stelle den Fokus, beim letzten der davor. */
export const indexAfterForget = (index: number, count: number): number => Math.min(index, count - 1)

/** `aria-keyshortcuts` kennt „Meta“ und „Control“ statt „Cmd“ und „Ctrl“. */
export const ariaShortcut = (command: string): string => command.replace('Cmd', 'Meta').replace('Ctrl', 'Control')
