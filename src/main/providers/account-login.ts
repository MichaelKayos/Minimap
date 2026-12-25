/**
 * An- und Abmelden eines Kontos (mehrere-konten/07, Q17, D9): prüft, was die CLI anbietet und ob das Abmelden eine
 * laufende Session träfe, lässt ihren Befehl im Terminal des Fensters laufen und liest danach den Kontozustand neu. Der
 * eine Ablauf für Einstellungen, Startdialog und jeden Anbieter; das Ergebnis kommt erst mit dem Ende des Terminals.
 *
 * Von der Ausgabe des Terminals erfährt dieser Ablauf nichts: Er bekommt nur, ob der Befehl ohne Fehler endete.
 */
import type { AccountState } from '../../shared/accounts/account'
import type { LoginAction, LoginMethod, LoginOptions, LoginReason } from '../../shared/accounts/login'
import type { Refused } from '../../shared/file-problem'
import type { AccountLoginCommands } from '../ports/account-login'
import type { TerminalCommand } from '../ports/agent-provider'

interface LoginRequest {
  id: string
  action: LoginAction
  /** Ohne Angabe die erste Art, die die CLI anbietet. */
  method?: LoginMethod | undefined
}

/** Das Terminal des Fensters, das fragt. */
export interface LoginTerminal {
  /** Ob das Fenster es noch will. */
  wanted(): boolean
  /** Startet den Befehl und wartet auf sein Ende; `true`: ohne Fehler beendet. */
  run(command: TerminalCommand): Promise<boolean>
}

/** `done`: Der Befehl endete ohne Fehler. `state`: der danach gelesene Kontozustand. */
type LoginResult = { done: boolean; state?: AccountState } | (Refused<LoginReason> & { running?: number })

interface LoginParts {
  /** Der Anmeldebefehl des Anbieters der Instanz; `undefined`: kein eingetragenes Konto. */
  commandsOf(id: string): AccountLoginCommands | undefined
  /** Wie viele Sessions im Ordner des Kontos laufen; `undefined`: nicht festzustellen. */
  running(id: string): Promise<number | undefined>
  /** Liest den Kontozustand neu und meldet die Liste. */
  check(id: string): Promise<void>
  stateOf(id: string): AccountState | undefined
}

export interface AccountLogins {
  loginOptions(id: string): Promise<LoginOptions | Refused<LoginReason>>
  login(request: LoginRequest, terminal: LoginTerminal): Promise<LoginResult>
}

export function createAccountLogins({ commandsOf, running, check, stateOf }: LoginParts): AccountLogins {
  /** Je Konto höchstens ein Terminal, auch über Fenster hinweg. */
  const open = new Set<string>()

  async function loginOptions(id: string) {
    const commands = commandsOf(id)
    if (!commands) return { reason: 'unknown-account' } as const
    return (await commands.options()) ?? ({ reason: 'unreadable' } as const)
  }

  /** Die Art der Anmeldung, die die CLI anbietet; beim Abmelden ohne Bedeutung. */
  function methodFor({ action, method }: LoginRequest, options: LoginOptions): LoginMethod | undefined {
    if (action === 'sign-out') return options.signOut ? 'subscription' : undefined
    return options.methods.find((offered) => method === undefined || offered === method)
  }

  /** Was gegen das Abmelden spricht (D9); im Zweifel bleibt das Konto angemeldet. */
  async function sessionStop(id: string): Promise<(Refused<LoginReason> & { running?: number }) | undefined> {
    const count = await running(id).catch(() => undefined)
    if (count === undefined) return { reason: 'sessions-unknown' }
    return count > 0 ? { reason: 'sessions-running', running: count } : undefined
  }

  async function loginNow(request: LoginRequest, terminal: LoginTerminal): Promise<LoginResult> {
    const { id, action } = request
    const options = await loginOptions(id)
    if ('reason' in options) return options
    const method = methodFor(request, options)
    if (!method) return { reason: 'not-offered' }
    const command = await commandsOf(id)?.command(id, action, method)
    if (!command) return { reason: 'unknown-account' }
    if ('reason' in command) return { reason: command.reason === 'account-missing' ? 'unknown-account' : 'failed' }
    // Zuletzt, unmittelbar vor dem Start: Bis dahin könnte eine Session begonnen haben oder das Konto weg sein.
    const stop = action === 'sign-out' ? await sessionStop(id) : undefined
    if (stop) return stop
    if (!commandsOf(id)) return { reason: 'unknown-account' }
    if (!terminal.wanted()) return { reason: 'cancelled' }
    const done = await terminal.run(command)
    // Auch nach einem Abbruch: Der Befehl kann vorher schon gewirkt haben.
    await check(id)
    const state = stateOf(id)
    return { done, ...(state && { state }) }
  }

  return {
    loginOptions,
    async login(request, terminal) {
      if (open.has(request.id)) return { reason: 'busy' }
      open.add(request.id)
      try {
        return await loginNow(request, terminal)
      } finally {
        open.delete(request.id)
      }
    }
  }
}
