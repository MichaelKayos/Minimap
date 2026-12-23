import type { RemoteAction } from '../../../shared/remote'
import type { TerminalScreen } from '../../../shared/terminal'
import type { Session } from '../../../shared/session'
import type { OpenEnvironment } from '../../ports/window-registry'
import { deliverPrompt } from '../../terminal'
import { bracketedPaste } from '../../../shared/prompts/encode/terminal'
import { showsEmptyPrompt } from '../../../shared/rename/prompt-screen'
import type { RemoteSources } from './remote-control'
import type { RemoteView } from '../../ports/remote-control'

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
function acceptsInput(
  listed: import('../../../shared/sessions/listed-activity').ListedNow | undefined,
  screen: TerminalScreen
) {
  return listed?.location === 'background' && listed.status === 'free' && showsEmptyPrompt(screen, listed.name)
}
export function terminalAccess({ registry, list, terminals, permitted }: RemoteSources) {
  let sequence = 0
  const tickets = new Map<string, { sequence: number; frame: string; writable: boolean }>()
  return (session: Session, environment: OpenEnvironment, live: () => boolean) => {
    const { id } = session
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
    async function read(): Promise<RemoteView | undefined> {
      if (!(await list.sessionInEnvironment(root, id)) || !live()) return
      const listed = await list.listedNow(id)
      const status = listed?.status ?? session.status ?? 'running'
      if (status === 'ended') return
      const connection = current() ? terminals.terminalForInput(id) : undefined
      const screen = await connection?.screen()
      if (!live() || (screen && !current())) return
      if (!screen || !connection) {
        const answer = session.recentMessages?.join('\n') || session.lastMessage || ''
        tickets.delete(key)
        return { sequence: 0, status, writable: false, turns: [{ prompt: '', answer: answer.slice(-16000) }] }
      }
      const writable = acceptsInput(listed, screen)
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
      tickets.set(key, { sequence: version, frame: signature, writable })
      return {
        sequence: version,
        status,
        writable,
        turns: [],
        terminal: {
          lines: screen.rows.map((row) => row.text),
          row: screen.cursorRow,
          column: screen.cursorColumn,
          interactive: true
        }
      }
    }
    async function sameScreen(version: number, signature: string) {
      const connection = terminals.terminalForInput(id)
      if (!connection || !(await list.sessionInEnvironment(root, id))) return
      const screen = await connection.screen()
      if (
        !screen ||
        frame(connection.identity, screen) !== signature ||
        !current() ||
        tickets.get(key)?.sequence !== version
      )
        return
      return connection
    }
    async function apply(version: number, prompt?: string, keyInput?: string) {
      const ticket = tickets.get(key)
      if (!ticket || ticket.sequence !== version || !current() || !terminals.beginPrompt(id)) return false
      try {
        const connection = await sameScreen(version, ticket.frame)
        if (!connection || !current()) return false
        tickets.delete(key)
        if (keyInput !== undefined) return connection.write(keyInput)
        if (!ticket.writable || !prompt) return false
        return await deliverPrompt(
          {
            current,
            stillAllowed: async () => current(),
            verifyTarget: () => list.sessionInEnvironment(root, id),
            connection: () => connection,
            listed: () => list.listedAfresh(id)
          },
          prompt
        )
      } finally {
        terminals.endPrompt(id)
      }
    }
    async function act(input: RemoteAction) {
      if (input.decision === 'key') return apply(input.sequence, undefined, keys[input.key])
      if (input.decision === 'type') return apply(input.sequence, undefined, bracketedPaste(input.text))
      return false
    }
    async function send(prompt: string, version: number) {
      if (/^[!/#]|[\p{Cc}]/u.test(prompt.replaceAll('\n', ' '))) return false
      return apply(version, prompt)
    }
    return { read, send, act }
  }
}
