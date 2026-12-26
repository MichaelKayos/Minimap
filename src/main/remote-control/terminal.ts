/**
 * Eine Session der CLI im Terminal eines offenen Fensters, vom Handy: ihr Bildschirm und die Eingaben dahin. Jede
 * Eingabe ist an einen gezeigten Stand gebunden; was sich inzwischen änderte, nimmt der Rechner nicht an.
 */
import type { RemoteAction, RemoteReceipt, RemoteView } from '../../shared/remote'
import type { RemoteAttached } from '../../shared/remote/images'
import type { TerminalScreen } from '../../shared/terminal'
import type { Session } from '../../shared/session'
import type { OpenEnvironment } from '../ports/window-registry'
import { deliverPrompt } from '../terminal'
import { bracketedPaste } from '../../shared/prompts/encode/terminal'
import { promptReaderOf } from '../../shared/rename/prompt-screen'
import type { RemoteSources } from './sources'

const keys = {
  up: '\x1b[A',
  down: '\x1b[B',
  left: '\x1b[D',
  right: '\x1b[C',
  enter: '\r',
  escape: '\x1b',
  tab: '\t',
  backspace: '\x7f',
  interrupt: '\x03'
}
const frame = (identity: string | undefined, screen: TerminalScreen) =>
  JSON.stringify([identity, screen.cursorRow, screen.cursorColumn, screen.rows])
/**
 * Was das Handy zuletzt sah. `run`: das Terminal und ob die Session darin arbeitet; `since`: die erste Nummer, seit der
 * beides gilt. Strg+C meint den Lauf, alles andere genau diesen Bildschirm.
 */
interface Ticket {
  sequence: number
  frame: string
  writable: boolean
  run: string
  since: number
}
const runOf = (identity: string | undefined, status: RemoteView['status']) =>
  JSON.stringify([identity, status === 'free'])

const written = (done: boolean): RemoteReceipt => (done ? { value: true } : { reason: 'failed' })

/** `readOnly` liest eine Session, deren Eingabe hier nicht verbunden ist (`reading.ts`). */
export function terminalAccess(
  { registry, list, terminals, permitted }: RemoteSources,
  readOnly: (session: Session, environment: OpenEnvironment) => Promise<RemoteView | undefined>
) {
  let sequence = 0
  const tickets = new Map<string, Ticket>()
  return (session: Session, environment: OpenEnvironment, live: () => boolean) => {
    const { id } = session
    const reader = promptReaderOf(session.providerId)
    const root = environment.path
    const key = JSON.stringify([root, id])
    const inWindow = () => {
      const owner = terminals.terminalOwner(id)
      return (
        !!owner &&
        !owner.isClosed() &&
        registry.environmentPages().some((row) => row.page.id === owner.id && row.environment.path === root)
      )
    }
    const current = () =>
      live() && inWindow() && !terminals.isChanging(id) && permitted(root, session.cwd, session.model)
    const statusOf = async () => {
      const listed = await list.listedNow(id)
      return { listed, status: listed?.status ?? session.status ?? 'running' }
    }
    async function read(): Promise<RemoteView | undefined> {
      if (!(await list.sessionInEnvironment(root, id)) || !live()) return
      const { listed, status } = await statusOf()
      if (status === 'ended') return
      const connection = current() ? terminals.terminalForInput(id) : undefined
      const screen = await connection?.screen()
      if (!live() || (screen && !current())) return
      if (!screen || !connection) {
        tickets.delete(key)
        const view = await readOnly(session, environment)
        // Das Lesen dauert: Inzwischen kann die Freigabe enden oder das Projekt zugehen.
        return live() ? view : undefined
      }
      const writable = !!reader?.isFree(listed) && reader.showsEmptyPrompt(screen, listed.name)
      return rendered(screen, connection.identity, writable, status)
    }
    function rendered(
      screen: TerminalScreen,
      identity: string | undefined,
      writable: boolean,
      status: RemoteView['status']
    ): RemoteView {
      const signature = frame(identity, screen)
      const previous = tickets.get(key)
      const version = previous?.frame === signature && previous.writable === writable ? previous.sequence : ++sequence
      const run = runOf(identity, status)
      const since = previous?.run === run ? previous.since : version
      tickets.set(key, { sequence: version, frame: signature, writable, run, since })
      return {
        sequence: version,
        status,
        writable,
        terminal: {
          lines: screen.rows.map((row) => row.text),
          row: screen.cursorRow,
          column: screen.cursorColumn,
          interactive: true
        }
      }
    }
    /** Schreibt Strg+C, solange im selben Terminal derselbe Lauf arbeitet, auch wenn der Bildschirm weiterlief. */
    async function interrupt(version: number): Promise<RemoteReceipt> {
      const shown = tickets.get(key)
      if (!shown || version < shown.since || version > shown.sequence) return { reason: 'changed' }
      return exclusively(async () => {
        const connection = await openInput()
        const { status } = await statusOf()
        const latest = tickets.get(key)
        const same = latest?.since === shown.since && latest.run === runOf(connection?.identity, status)
        if (!connection || !current()) return { reason: 'gone' }
        if (!same) return { reason: 'changed' }
        // Ein zweites Strg+C kann die CLI beenden: Es braucht einen neuen Stand.
        tickets.delete(key)
        return written(connection.write(keys.interrupt))
      })
    }
    async function openInput() {
      const connection = terminals.terminalForInput(id)
      return connection && (await list.sessionInEnvironment(root, id)) ? connection : undefined
    }
    /** Solange tippt hier niemand sonst automatisch. */
    async function exclusively(work: () => Promise<RemoteReceipt>): Promise<RemoteReceipt> {
      if (!current()) return { reason: terminals.isChanging(id) ? 'busy' : 'gone' }
      if (!terminals.beginPrompt(id)) return { reason: 'busy' }
      try {
        return await work()
      } finally {
        terminals.endPrompt(id)
      }
    }
    /** Das Terminal, wenn es noch genau den Bildschirm dieser Nummer zeigt. */
    async function sameScreen(version: number, signature: string) {
      const connection = await openInput()
      const screen = await connection?.screen()
      if (!connection || !screen || !current()) return { reason: 'gone' } as const
      const same = frame(connection.identity, screen) === signature && tickets.get(key)?.sequence === version
      return same ? { value: connection } : ({ reason: 'changed' } as const)
    }
    async function apply(version: number, input: { prompt: string } | { keys: string }): Promise<RemoteReceipt> {
      const ticket = tickets.get(key)
      if (!ticket || ticket.sequence !== version) return { reason: 'changed' }
      return exclusively(async () => {
        const target = await sameScreen(version, ticket.frame)
        if (!target.value) return { reason: target.reason }
        const connection = target.value
        tickets.delete(key)
        if ('keys' in input) return written(connection.write(input.keys))
        if (!reader || !ticket.writable) return { reason: 'unsuited' }
        const delivered = await deliverPrompt(
          {
            input: reader,
            current,
            stillAllowed: async () => current(),
            verifyTarget: () => list.sessionInEnvironment(root, id),
            connection: () => connection,
            listed: () => list.listedAfresh(id)
          },
          input.prompt
        )
        return written(delivered)
      })
    }
    async function act(input: RemoteAction): Promise<RemoteReceipt> {
      if (input.decision === 'key' && input.key === 'interrupt') return interrupt(input.sequence)
      if (input.decision === 'key') return apply(input.sequence, { keys: keys[input.key] })
      if (input.decision === 'type') return apply(input.sequence, { keys: bracketedPaste(input.text) })
      return { reason: 'unsuited' }
    }
    async function send(
      prompt: string,
      version: number,
      _mayStart?: () => boolean,
      attached?: RemoteAttached
    ): Promise<RemoteReceipt> {
      if (attached) return { reason: 'unsuited' }
      if (!reader) return { reason: 'unsuited' }
      if (reader.readsAsCommand(prompt)) return { reason: 'command' }
      if (/\p{Cc}/u.test(prompt.replaceAll('\n', ' '))) return { reason: 'unsuited' }
      return apply(version, { prompt })
    }
    return { read, send, act }
  }
}
