/** Anfragen des Bereichs Terminal. */
import { terminal } from '../../../shared/contract/terminal'
import type { Failure } from '../../../shared/failure'
import type { AttachSessionResult, TerminalSize } from '../../../shared/terminal'
import type { ClaudeCli } from '../../ports/claude-cli'
import type { ClaudeData } from '../../ports/claude-data'
import type { Logger } from '../../ports/logger'
import type { WindowConnection } from '../../ports/connection'
import type { PtyPort } from '../../ports/pty'
import type { CliCalls } from '../../ports/agent-cli'
import { attachCall } from '../../../shared/claude/claude-cli'
import { refusalFailure } from '../../../shared/cli-calls/refusal'
import { messages } from '../../../shared/i18n/current'
import { timeOperation } from '../../../shared/util/timing'
import type { Sessions } from '../../sessions'
import type { Terminals } from '../../terminal'
import type { WindowRegistry } from '../../ports/window-registry'
import type { ConnectionScopes } from '../../page/connection-scope'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { SessionId } from '../../../shared/brands'
import type { AttachId } from '../../../shared/sessions/provider-io'
import { DEFAULT_PROVIDER_ID } from '../../../shared/agent-provider'
import type { ListedNow } from '../../../shared/sessions/listed-activity'
import { terminalWindowFocus } from './terminal-focus'

/** Die Session läuft nicht im Hintergrund dieser Umgebung: Dieses Fenster hängt sie nicht an. */
const notInBackground = (): Failure => ({ kind: 'elsewhere', message: messages().failures.common.notInBackground })

/**
 * `attached: false`: Ein anderes Fenster hat die Session schon offen, reserviert oder
 * fortgesetzt, oder die Seite lud beim Warten neu (terminal/23). Worauf das
 * Anhängen wartet und in welcher Reihenfolge, entscheidet `nextAccess`
 * (`shared/sessions/session-access.ts`); hier stehen nur Nachschlagen und Prüfen.
 */
function attach(
  { sessionId, size, connection }: { sessionId: SessionId; size: TerminalSize; connection?: string },
  asking: WindowConnection,
  dependencies: TerminalDependencies
): Promise<AttachSessionResult> {
  const { sessions, data, registry, terminals } = dependencies
  if (asking.isClosed()) return Promise.resolve({ ok: false, failure: notInBackground() })
  const environmentOfAsking = () => (asking.isClosed() ? undefined : registry.environmentOf(asking))
  let live: ListedNow | undefined
  let abandon: (() => void) | undefined
  return terminals
    .attachSession(sessionId, size, asking, {
      ...(connection !== undefined && { connection }),
      environment: environmentOfAsking()?.path,
      // Eine gestoppte Session ist noch nicht gelistet. Erst `attach` weckt sie.
      async lookUp() {
        // Ein gehaltenes direktes Terminal hat keine kurze ID (terminal/73).
        if (terminals.heldDirect?.(sessionId, asking)) return undefined
        const current = await sessions.listedNow(sessionId)
        live = current?.attachId ? current : await sessions.listedAfresh(sessionId)
        return live?.attachId ?? data.liveJobAttachId(sessionId)
      },
      async check({ attachId, direct, own, launch }) {
        if (await sessions.isHiddenSession?.(sessionId)) return notInBackground()
        // Erst nach dem Warten: Das Fenster kann inzwischen zu sein.
        const environment = environmentOfAsking()
        // Vor der Fehlermeldung: Ein anderes Fenster kann schneller gewesen sein.
        const owner = terminals.terminalOwner(sessionId)
        if (owner && owner.id !== asking.id) return false
        // Nach dem Neuladen: Das direkte Terminal lief weiter; dieselben Regeln wie beim ersten Anhängen (terminal/73).
        const held = terminals.heldDirect?.(sessionId, asking)
        if (held) return held.permission?.() ?? held
        if (direct) {
          const prepared = terminals.takeDirectCommand?.(sessionId, asking)
          abandon = prepared?.abandon
          return checkDirectAttach(sessionId, prepared, environment, environmentOfAsking, launch, dependencies)
        }
        return checkBackgroundAttach(
          { sessionId, attachId, own, live, environment, launch },
          environmentOfAsking,
          dependencies
        )
      }
    })
    .finally(() => abandon?.())
}

function checkDirectAttach(
  sessionId: SessionId,
  prepared: import('../../terminal').DirectCommand | undefined,
  environment: ReturnType<WindowRegistry['environmentOf']> | undefined,
  environmentOfAsking: () => ReturnType<WindowRegistry['environmentOf']> | undefined,
  launch: { root: string; cwd?: string | undefined; model?: string | undefined } | undefined,
  dependencies: TerminalDependencies
) {
  const root = environment?.path
  if (!root || !prepared || (launch && launch.root !== root)) return notInBackground()
  const permission = () =>
    attachFailure(
      dependencies.terminalAllowed,
      environmentOfAsking()?.path,
      root,
      prepared.cwd,
      launch?.model,
      prepared.instanceId
    )
  return (
    permission() ?? {
      id: sessionId,
      command: prepared.command,
      instanceId: prepared.instanceId,
      cwd: prepared.cwd,
      permission,
      ...(prepared.discoverSessionId && { discoverSessionId: prepared.discoverSessionId })
    }
  )
}

async function checkBackgroundAttach(
  state: {
    sessionId: SessionId
    attachId: AttachId | undefined
    own: boolean
    live: ListedNow | undefined
    environment: ReturnType<WindowRegistry['environmentOf']> | undefined
    launch: { root: string; cwd?: string | undefined; model?: string | undefined } | undefined
  },
  environmentOfAsking: () => ReturnType<WindowRegistry['environmentOf']> | undefined,
  dependencies: TerminalDependencies
) {
  const { sessionId, attachId, own, live, environment, launch } = state
  if (!environment || !attachId) {
    // Mit dem, was die App dazu wusste: Der Fehler lässt sich sonst nicht nachvollziehen.
    const reason = new Error(
      `Keine kurze ID für ${sessionId} (Umgebung: ${!!environment}, aus eigenem Start oder Fortsetzen: ${own}).`
    )
    dependencies.log.error('Session anhängen', reason)
    return notInBackground()
  }
  // Was dieses Fenster nicht selbst gestartet oder fortgesetzt hat, muss in seiner
  // Umgebung stehen: sonst könnte ein Fenster in eine fremde Session schreiben (Nachlauf 01).
  if (!own && !(await dependencies.sessions.sessionInEnvironment(environment.path, sessionId))) return notInBackground()
  const root = environment.path
  if (launch && launch.root !== root) return notInBackground()
  const currentCwd = !own && live && live.attachId === attachId ? live.cwd : undefined
  const jobCwd = launch?.cwd ?? (await dependencies.sessions.attachCwd(root, sessionId, currentCwd))
  const wakesOff = await offCheck(dependencies, { sessionId, attachId, root, cwd: jobCwd, live })
  const off = wakesOff()
  if (off) return off
  // Alles, worauf der Befehl warten muss, vor der PTY (cli-aufrufe/45, 52); ein Grund hängt nicht an.
  const prepared = await prepareAttach(dependencies, attachId, root)
  if ('reason' in prepared) return refusalFailure(prepared.reason)
  const permission = () =>
    wakesOff() ?? attachFailure(dependencies.terminalAllowed, environmentOfAsking()?.path, root, jobCwd, launch?.model)
  // Der Helfer braucht nur die Attach-ID. Im Worktree würde er unter Windows das Aufräumen blockieren.
  return permission() ?? { id: sessionId, attachId, cwd: root, permission, prepared }
}

/**
 * Prüft, ob das Anhängen eine Session weckte, deren Konto im Projekt aus ist (mehrere-konten/22, D25): Eine laufende
 * hängt sich weiter an und endet normal. Ohne Warten zu fragen, damit es auch unmittelbar vor der PTY gilt.
 */
async function offCheck(
  { accountStop, attachPlace, sessions }: TerminalDependencies,
  at: { sessionId: SessionId; attachId: AttachId; root: string; cwd: string | undefined; live: ListedNow | undefined }
): Promise<() => Failure | undefined> {
  const account = attachPlace?.(at.attachId).account ?? DEFAULT_PROVIDER_ID
  const stop = () => accountStop?.(at.root, account, at.cwd)
  // Nach einem eigenen Start oder Fortsetzen hat noch niemand nachgesehen.
  const live = at.live ?? (stop() && (await sessions.listedNow(at.sessionId)))
  if (live?.hasProcess) return () => undefined
  return () => {
    const off = stop()
    return off && refusalFailure(off)
  }
}

/** Der Aufruf im Ordner des Kontos, dem die Session gehört, mit der ID, die dessen CLI kennt (mehrere-konten/04). */
function prepareAttach({ claudeCalls, attachPlace }: TerminalDependencies, attachId: AttachId, root: string) {
  const { account, attachId: known } = attachPlace?.(attachId) ?? { attachId }
  const calls = (account && claudeCalls.forAccount?.(account)) || claudeCalls
  return calls.prepare('claude.terminal', attachCall(known), root)
}

function attachFailure(
  allowed: TerminalDependencies['terminalAllowed'],
  current: string | undefined,
  root: string,
  cwd?: string,
  model?: string,
  instanceId?: string
): Failure | undefined {
  if (current !== root) return notInBackground()
  if (allowed && !allowed(root, cwd, model, instanceId))
    return { kind: 'invalid-input', message: messages().failures.common.executionDenied }
}

export interface TerminalDependencies {
  terminalAllowed?: (root: string, cwd?: string, model?: string, instanceId?: string) => boolean
  pty: Pick<PtyPort, 'reconnect'>
  /** Der Startdienst von Claude, bereitet das Anhängen vor (cli-aufrufe/45, 52). */
  claudeCalls: Pick<CliCalls, 'prepare' | 'forAccount'>
  attachPlace?: ClaudeCli['attachPlace']
  accountStop?: ClaudeCli['accountStop']
  data: Pick<ClaudeData, 'liveJobAttachId'>
  sessions: Pick<Sessions, 'listedNow' | 'listedAfresh' | 'sessionInEnvironment' | 'attachCwd'> &
    Partial<Pick<Sessions, 'isHiddenSession'>>
  registry: Pick<WindowRegistry, 'environmentOf' | 'focusPage' | 'pages'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  /** Die Terminals und der Zugang zu den Sessions, einmal im Zusammenbau gebaut. */
  terminals: Pick<
    Terminals,
    | 'attachSession'
    | 'terminalOwner'
    | 'resumingWindow'
    | 'write'
    | 'resize'
    | 'ack'
    | 'close'
    | 'terminalScreenReceived'
  > &
    Partial<Pick<Terminals, 'takeDirectCommand' | 'heldDirect'>>
  log: Logger
}

export function routeTerminal(router: AppRouter, dependencies: TerminalDependencies): Disposable {
  const { terminals } = dependencies
  const windowFocus = terminalWindowFocus(dependencies)
  return router.area(terminal, {
    reconnect: () => dependencies.pty.reconnect?.(),
    showElsewhere: (input, sender) =>
      typeof input === 'string'
        ? windowFocus.prepare(input, sender, false)
        : windowFocus.prepare(input.sessionId, sender, input.includeResuming),
    focusElsewhere: (permit, sender) => windowFocus.focus(permit, sender),
    attach: (input, sender) => timeOperation('terminal:attach', () => attach(input, sender, dependencies)),
    // Der eine Weg hinein (terminal/76) für jede Art, nach der Kennung (terminal/77).
    write: ({ terminalId, connection, data }, sender) => terminals.write({ terminalId, connection }, data, sender),
    resize: ({ terminalId, connection, size }, sender) => terminals.resize({ terminalId, connection }, size, sender),
    ack: ({ terminalId, connection, chars }, sender) => terminals.ack({ terminalId, connection }, chars, sender),
    close: ({ terminalId, connection }, sender) => terminals.close({ terminalId, connection }, sender),
    detach: ({ sessionId, movedTo, connection }, sender) =>
      terminals.close({ kind: 'session', sessionId, connection }, sender, movedTo),
    sendScreen: ({ requestId, screen }, sender) => terminals.terminalScreenReceived(requestId, screen, sender)
  })
}
