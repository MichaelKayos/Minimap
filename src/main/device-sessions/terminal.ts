/**
 * Eine Session der CLI im Terminal eines offenen Fensters, vom Handy: ihr Bildschirm und die Eingaben dahin. Jede
 * Eingabe ist an einen gezeigten Stand gebunden; was sich inzwischen änderte, nimmt der Rechner nicht an.
 */
import type { TerminalReceipt, RemoteSessionAction, RemoteView } from '../../shared/remote'
import type { TerminalScreen } from '../../shared/terminal'
import type { Session } from '../../shared/session'
import type { ListedNow } from '../../shared/sessions/listed-activity'
import type { OpenEnvironment, WindowRegistry } from '../ports/window-registry'
import { deliverPrompt, type Terminals } from '../terminal'
import type { Sessions } from '../sessions'
import { bracketedPaste } from '../../shared/prompts/encode/terminal'
import { promptReaderOf } from '../../shared/rename/prompt-screen'

interface TerminalSources {
  registry: Pick<WindowRegistry, 'environmentPages'>
  list: Pick<Sessions, 'sessionInEnvironment' | 'listedNow' | 'listedAfresh'>
  terminals: Pick<Terminals, 'terminalOwner' | 'terminalForInput' | 'isChanging' | 'beginPrompt' | 'endPrompt'> &
    Partial<Pick<Terminals, 'inputRevision' | 'currentWriter' | 'observeOutput'>>
  permitted(root: string, cwd: string, model?: string, instanceId?: string): boolean
}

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
const frame = (screen: TerminalScreen) => JSON.stringify([screen.cursorRow, screen.cursorColumn, screen.rows])
/**
 * Strg+C meint den Lauf ab `since`, alles andere genau diesen Bildschirm.
 * Eine gewöhnliche Taste verbraucht nur das Bild, ein Unterbrechen auch den Lauf.
 */
interface Ticket {
  terminal: string
  runningSince: number | undefined
  source: string
  used?: boolean
  sequence: number
  frame: string
  writable: boolean
  status: RemoteView['status']
  since: number
}
const running = (status: RemoteView['status']) => status === 'running' || status === 'needs-you'

const written = (done: boolean): TerminalReceipt => (done ? { value: true } : { reason: 'failed' })

/** `readOnly` liest eine Session, deren Eingabe hier nicht verbunden ist (`reading.ts`). */
export function terminalAccess(
  { registry, list, terminals, permitted }: TerminalSources,
  readOnly: (session: Session, environment: OpenEnvironment) => Promise<RemoteView | undefined>,
  consumed?: (id: Session['id']) => void
) {
  // Ein eigener Zahlenbereich je Lauf hält fremde Sessionfassungen aus [since, sequence]
  // heraus, ohne jede Ausgabe aufzubewahren. Bei Überlauf ist wieder ein frisches Bild nötig.
  const range = 2 ** 26
  let next = 1
  function issue(previous: Ticket | undefined, unchanged: boolean) {
    if (previous && unchanged) return { since: previous.since, sequence: previous.sequence }
    if (previous && previous.sequence + 1 - previous.since < range)
      return { since: previous.since, sequence: previous.sequence + 1 }
    const since = next
    next += range
    if (!Number.isSafeInteger(next)) throw new Error('sequence')
    return { since, sequence: since }
  }
  const tickets = new Map<string, Ticket>()
  // Nur die laufende Abfrage teilen. Zugriff, Ziel und Gültigkeit prüft jedes Gerät selbst.
  type Reading = {
    stamp: string
    stale: boolean
    terminal: string
    result: Promise<TerminalScreen | undefined>
  }
  const reading = new Map<string, Reading>()
  function invalidate(key: string) {
    const pending = reading.get(key)
    if (pending) pending.stale = true
    reading.delete(key)
  }
  return (
    session: Session,
    environment: OpenEnvironment,
    live: () => boolean,
    pathsAllowed: () => Promise<boolean> = async () => true
  ) => {
    const { id } = session
    const reader = promptReaderOf(session.providerId)
    const root = environment.path
    const key = JSON.stringify([root, id])
    const allowed = () => live() && permitted(root, session.cwd, session.model, session.account ?? session.providerId)
    const source = () => {
      const owner = terminals.terminalOwner(id)
      if (!owner || owner.isClosed() || terminals.isChanging(id) || !allowed()) return
      if (!registry.environmentPages().some((row) => row.page.id === owner.id && row.environment.path === root)) return
      const connection = terminals.terminalForInput(id, 'device')
      if (!connection) return
      const stampOf = () => JSON.stringify([owner.id, connection.identity, terminals.inputRevision?.(id)])
      return { connection, terminal: JSON.stringify([owner.id, connection.identity]), stamp: stampOf(), stampOf }
    }
    const statusOf = async () => {
      const listed = await list.listedAfresh(id)
      return { listed, status: listed?.status ?? session.status ?? 'running' }
    }
    function ask(target: NonNullable<ReturnType<typeof source>>): Reading {
      const current = reading.get(key)
      if (current?.terminal === target.terminal) {
        if (current.stamp !== target.stamp) current.stale = true
        return current
      }
      const pending: Reading = {
        stamp: target.stamp,
        stale: false,
        terminal: target.terminal,
        result: target.connection.screen()
      }
      reading.set(key, pending)
      return pending
    }
    async function read(): Promise<RemoteView | undefined> {
      if (!allowed() || !(await list.sessionInEnvironment(root, id))) return
      if (!allowed()) return
      const original = source()
      if (!original) return disconnected()
      // Die ggf. langsame CLI-Abfrage teilen sich die Leser in listedNow. Nur die
      // kurze Abfrage des Bildes selbst verlangt eine Pause in den Eingaben.
      const listed = await list.listedNow(id)
      const status = listed?.status ?? session.status ?? 'running'
      if (status === 'ended') {
        if (source()?.terminal === original.terminal) tickets.delete(key)
        return
      }
      return readFrame(original.terminal, status, listed)
    }

    async function readFrame(
      terminal: string,
      status: RemoteView['status'],
      listed: ListedNow | undefined
    ): Promise<RemoteView | undefined> {
      for (let attempt = 1; attempt <= 3; attempt++) {
        const target = source()
        if (target?.terminal !== terminal) return
        const pending = ask(target)
        try {
          const screen = await pending.result
          const latest = source()
          if (latest?.terminal !== terminal) return
          if (!screen) return disconnected()
          if (!pending.stale && target.stamp === latest.stamp) return present(target, screen, status, listed)
          // Null liegt außerhalb aller gültigen Fassungen, auch für Strg+C in
          // einem weiterlaufenden Terminal und nach dem nächsten stabilen Bild.
          if (attempt === 3) return view(screen, status, false, 0)
        } finally {
          if (reading.get(key) === pending) reading.delete(key)
        }
      }
    }
    async function disconnected() {
      tickets.delete(key)
      const view = await readOnly(session, environment)
      return allowed() ? view : undefined
    }
    function consume(keepRun = false) {
      const shown = tickets.get(key)
      if (keepRun && shown && running(shown.status)) shown.used = true
      else tickets.delete(key)
      invalidate(key)
      consumed?.(id)
    }
    function present(
      { stamp, terminal }: NonNullable<ReturnType<typeof source>>,
      screen: TerminalScreen,
      status: RemoteView['status'],
      listed: ListedNow | undefined
    ): RemoteView {
      const writable = !!reader?.isFree(listed) && reader.showsEmptyPrompt(screen, listed.name)
      const runningSince = listed?.runningSince
      const signature = frame(screen)
      const previous = tickets.get(key)
      const sameRun =
        previous?.terminal === terminal &&
        previous.runningSince === runningSince &&
        running(previous.status) === running(status)
      const unchanged =
        previous?.source === stamp &&
        !previous.used &&
        previous.status === status &&
        previous.frame === signature &&
        previous.writable === writable
      const { since, sequence: version } = issue(sameRun ? previous : undefined, unchanged)
      tickets.set(key, {
        terminal,
        runningSince,
        source: stamp,
        sequence: version,
        frame: signature,
        writable,
        status,
        since
      })
      return view(screen, status, writable, version)
    }
    function view(
      screen: TerminalScreen,
      status: RemoteView['status'],
      writable: boolean,
      version: number
    ): RemoteView {
      return {
        sequence: version,
        status,
        writable,
        terminal: {
          lines: screen.rows.map((row) => row.text),
          row: screen.cursorRow,
          column: screen.cursorColumn,
          interactive: version !== 0
        }
      }
    }
    /** Schreibt Strg+C, solange im selben Terminal derselbe Lauf arbeitet, auch wenn der Bildschirm weiterlief. */
    async function interrupt(version: number): Promise<TerminalReceipt> {
      const shown = tickets.get(key)
      if (shown?.status === 'free') return apply(version, { keys: keys.interrupt })
      if (!shown || !running(shown.status) || version < shown.since || version > shown.sequence)
        return { reason: 'changed' }
      return exclusively(
        shown,
        async () => {
          const listed = await list.listedAfresh(id)
          if (!(await pathsAllowed())) return { reason: 'gone' }
          const target = source()
          if (
            !listed?.status ||
            !running(listed.status) ||
            tickets.get(key)?.since !== shown.since ||
            target?.terminal !== shown.terminal ||
            listed.runningSince !== shown.runningSince ||
            !reserved()
          )
            return { reason: 'changed' }
          consume()
          return written(target.connection.write(keys.interrupt))
        },
        true
      )
    }
    const reserved = () => terminals.currentWriter?.(id) ?? true
    /** Gerät und Fenster sind derselbe Schreiber. Während einer Eingabe gilt kein älterer Stand. */
    async function exclusively(
      ticket: Ticket,
      work: () => Promise<TerminalReceipt>,
      interrupting = false
    ): Promise<TerminalReceipt> {
      if (!allowed()) return { reason: 'gone' }
      const matches = () => (interrupting ? source()?.terminal === ticket.terminal : source()?.stamp === ticket.source)
      if (!matches() || !terminals.beginPrompt(id)) return { reason: 'changed' }
      try {
        if (!(await list.sessionInEnvironment(root, id))) return { reason: 'gone' }
        if (!reserved() || !matches()) return { reason: 'changed' }
        return await work()
      } finally {
        terminals.endPrompt(id)
      }
    }
    async function apply(version: number, input: { prompt: string } | { keys: string }): Promise<TerminalReceipt> {
      const ticket = tickets.get(key)
      if (!ticket || ticket.used || ticket.sequence !== version) return { reason: 'changed' }
      return exclusively(ticket, async () => {
        const target = source()
        if (!target || target.stamp !== ticket.source) return { reason: 'changed' }
        const { connection, stampOf } = target
        // Die eigene Prüfung wartet während der Schreibreservierung auf keinen Leser.
        let changed = false
        const checkScreen = async () => {
          changed = false
          return current() ? connection.screen() : undefined
        }
        const verifyTarget = async () => {
          if (!(await list.sessionInEnvironment(root, id))) return false
          // Selbst bei gleichen Zeilen kann die Session inzwischen arbeiten oder eine Antwort erwarten.
          const { status, listed } = await statusOf()
          // deliverPrompt prüft getrennt vor dem Einfügen und vor Enter.
          if (
            status === ticket.status &&
            listed?.runningSince === ticket.runningSince &&
            ('keys' in input || reader?.isFree(listed))
          )
            return true
          if (tickets.get(key)?.sequence === version) tickets.delete(key)
          return false
        }
        const shown = (screen: TerminalScreen) => frame(screen) === ticket.frame
        let stamp = ticket.source
        let started = false
        const current = () =>
          reserved() && source()?.stamp === stamp && (started || tickets.get(key)?.sequence === version)
        async function write(data: string) {
          // Auch während der Bildabfrage kann ein Verweis sein Ziel wechseln.
          if (!(await pathsAllowed()) || changed || !current()) return false
          consume(true)
          if (!connection.write(data)) return false
          started = true
          // Das eigene Einfügen zählt als Eingabe. Enter gilt nur noch der Fassung danach.
          stamp = stampOf()
          return true
        }
        // Neue Ausgabe ab der letzten Bildanfrage entwertet die Aufnahme, auch
        // während der Übertragung und der abschließenden Pfadprüfung.
        const output = terminals.observeOutput?.(id, () => {
          changed = true
        })
        try {
          if ('keys' in input) {
            // Eine schon veraltete Fassung scheidet sofort aus. Auch während der
            // frischen Statusabfrage kann sich die Ausgabe ohne Tastendruck ändern.
            const before = await checkScreen()
            if (!before || !shown(before) || !(await verifyTarget())) return { reason: 'changed' }
            const latest = await checkScreen()
            if (!latest || !shown(latest)) return { reason: 'changed' }
            return written(await write(input.keys))
          }
          if (!reader || !ticket.writable) return { reason: 'unsuited' }
          const delivered = await deliverPrompt(
            {
              input: reader,
              shown,
              current,
              stillAllowed: async () => current(),
              verifyTarget,
              connection: () => ({ screen: checkScreen, write }),
              listed: () => list.listedAfresh(id)
            },
            input.prompt
          )
          return started ? written(delivered) : { reason: 'changed' }
        } finally {
          output?.dispose()
        }
      })
    }
    async function act(input: RemoteSessionAction): Promise<TerminalReceipt> {
      if (input.decision === 'key' && input.key === 'interrupt') return interrupt(input.sequence)
      if (input.decision === 'key') return apply(input.sequence, { keys: keys[input.key] })
      if (input.decision === 'type') return apply(input.sequence, { keys: bracketedPaste(input.text) })
      return { reason: 'unsuited' }
    }
    async function send(prompt: string, version: number): Promise<TerminalReceipt> {
      prompt = prompt.trim()
      if (!reader || !prompt || prompt.length > 4000) return { reason: 'unsuited' }
      if (/^\p{Cf}/u.test(prompt)) return { reason: 'unsuited' }
      if (reader.readsAsCommand(prompt)) return { reason: 'command' }
      if (/\p{Cc}/u.test(prompt.replaceAll('\n', ' '))) return { reason: 'unsuited' }
      return apply(version, { prompt })
    }
    return { read, send, act }
  }
}
