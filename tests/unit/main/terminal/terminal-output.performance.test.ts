/**
 * Leistungsvertrag der Ausgabe (terminal/53, Konvention: `*.performance.test.ts`
 * zählt Vorgänge und misst nie Zeit). Gezählt wird, wie oft `webContents.send` die
 * Ausgabe eines Terminals an die Oberfläche schickt: der Weg von node-pty über
 * `unixPty` (mit `outputBatcher`) und die Terminals bis zur Seite (quality/40).
 * Die Zahlen sind der Stand von heute (Takt `OUTPUT_BATCH_MS`, seit terminal/62
 * dazu `EAGER_SENDS` sofortige Sendungen kleiner Ausgabe je Stoß), nicht eine
 * Grenze, die jemand gewählt hat.
 *
 * Seit terminal/78 gilt die Flusskontrolle (`output-flow.ts`) auch für
 * `claude attach`: Liegen mehr als `highChars` unbestätigt unterwegs, hält die
 * PTY an. Darum bestätigt die Seite hier jede Sendung, wie ein Fenster, das
 * mitkommt; so bleiben die Zahlen der Stöße dieselben wie vorher, denn die
 * Quittung ändert nichts am Bündeln. Neu ist der Fall einer Seite, die nicht
 * bestätigt: Er zählt, wie die Flusskontrolle die Sendungen begrenzt. Dafür
 * hält das node-pty der Attrappe beim `pause` die Ausgabe zurück, wie node-pty
 * das Lesen der PTY anhält.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createTerminals } from '@src/main/terminal/terminals'
import { terminal } from '@src/shared/contract/terminal'
import type { TerminalId } from '@src/shared/brands'
import { OUTPUT_FLOW } from '@src/shared/terminal/output-flow'
import { aid, sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'

afterEach(() => {
  vi.useRealTimers()
})

const MEGABYTE = 1024 * 1024
/** So viel liefert node-pty je Lesen höchstens (Größenordnung). */
const READ_BYTES = 64 * 1024

/** node-pty, wie der Adapter es sieht: Der Test liefert die Ausgabe, angehalten wartet sie bis `resume`; alles andere tut nichts. */
function fakeNodePty() {
  const listeners: ((data: string) => void)[] = []
  let paused = false
  let held: string[] = []
  const deliver = (data: string) => listeners.forEach((listener) => listener(data))
  const spawn: NodePtySpawn = () => ({
    pid: 4242,
    write: () => {},
    resize: () => {},
    pause: () => void (paused = true),
    resume() {
      paused = false
      const waiting = held
      held = []
      waiting.forEach(deliver)
    },
    kill: () => {},
    onData(listener: (data: string) => void) {
      listeners.push(listener)
      return { dispose: () => {} }
    },
    onExit: () => ({ dispose: () => {} })
  })
  return { spawn, read: (data: string) => (paused ? held.push(data) : deliver(data)) }
}

/**
 * Ein Terminal an einer Seite; `sent` sind die Sendungen mit Ausgabe, die bei der Oberfläche ankommen.
 * Mit `acks` bestätigt die Seite jede Sendung sofort (Flusskontrolle, terminal/78).
 */
async function counting({ acks = true }: { acks?: boolean } = {}) {
  vi.useFakeTimers()
  const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
  const node = fakeNodePty()
  const scopes = createConnectionScopes(vi.fn())
  const terminals = createTerminals({
    attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
    // Ein System ohne Prozesse: Der Test ruft weder `ps` noch `process.kill`.
    pty: unixPty(log, node.spawn, {
      self: 1,
      snapshot: () => Promise.resolve(undefined),
      snapshotNow: () => undefined,
      kill() {}
    }),
    log,
    scopeOf: scopes.scopeOf
  })
  const page = fakePage(1)
  if (acks)
    page.send.mockImplementation((channel, value) => {
      const { terminalId, data } = value as { terminalId: TerminalId; data: string }
      if (channel === terminal.data.channel && data) terminals.ack({ terminalId }, data.length, page)
    })
  const target = { id: sid('leistung'), attachId: aid('abc'), cwd: '' }
  await terminals.attachSession(target.id, { cols: 80, rows: 24 }, page, {
    lookUp: async () => target.attachId,
    check: async () => target
  })
  const sent = (): string[] =>
    page.send.mock.calls
      .filter(([channel]) => channel === terminal.data.channel)
      .map(([, value]) => (value as { data: string }).data)
  return { sent, push: node.read }
}

describe('Leistungsvertrag: Sendungen an die Oberfläche je Ausgabe-Stoß von 1 MB', () => {
  it('ein Stoß, der auf einmal eintrifft, ergibt zwei Sendungen: das erste Stück sofort, der Rest gebündelt', async () => {
    const { sent, push } = await counting()
    for (let read = 0; read < MEGABYTE / READ_BYTES; read++) push('x'.repeat(READ_BYTES))
    await vi.advanceTimersByTimeAsync(1_000)
    expect(sent()).toHaveLength(2)
    expect(sent().join('')).toHaveLength(MEGABYTE)
  })

  it('ein Stoß, der sich über 160 ms verteilt (alle 10 ms ein Lesen), ergibt eine Sendung je Lesen', async () => {
    const { sent, push } = await counting()
    for (let read = 0; read < MEGABYTE / READ_BYTES; read++) {
      push('x'.repeat(READ_BYTES))
      await vi.advanceTimersByTimeAsync(10)
    }
    expect(sent()).toHaveLength(MEGABYTE / READ_BYTES)
    expect(sent().join('')).toHaveLength(MEGABYTE)
  })

  it('1 MB in Zeilen zu 100 Byte, alle 1 ms eine Zeile (10,5 s), ergibt 2111 Sendungen: eine je 5-ms-Takt, dazu die sofortigen am Anfang', async () => {
    const { sent, push } = await counting()
    const line = 'y'.repeat(99) + '\n'
    const lines = Math.floor(MEGABYTE / line.length)
    for (let i = 0; i < lines; i++) {
      push(line)
      await vi.advanceTimersByTimeAsync(1)
    }
    await vi.advanceTimersByTimeAsync(1_000)
    expect(sent().join('')).toHaveLength(lines * line.length)
    expect(sent().length).toBe(2111)
  })
})

describe('Leistungsvertrag: Sendungen je Tastendruck (terminal/62)', () => {
  it('100 Tastendrücke wie PowerShell (sieben kleine Stücke in 5 ms, alle 100 ms) ergeben 400 Sendungen', async () => {
    const { sent, push } = await counting()
    // Die Steuerfolgen vor dem Zeichen gehen mit ihm, die danach einzeln; Verbergen und Zeigen der Schreibmarke fallen in der Session weg (`steadyCursor`).
    const echo = ['\x1b[?25l', '\x1b[93m', 'q', '\x1b[0m', '\x1b[1;5H', '\x1b[?12l', '\x1b[?25h']
    for (let key = 0; key < 100; key++) {
      for (const chunk of echo) {
        push(chunk)
        await vi.advanceTimersByTimeAsync(0.5)
      }
      await vi.advanceTimersByTimeAsync(96.5)
    }
    expect(sent()).toHaveLength(400)
  })
})

describe('Leistungsvertrag: Flusskontrolle für claude attach (terminal/78)', () => {
  it('eine Seite, die nicht bestätigt, bekommt von einem Stoß über 160 ms nur zwei Sendungen, bis sie bestätigt', async () => {
    const { sent, push } = await counting({ acks: false })
    for (let read = 0; read < MEGABYTE / READ_BYTES; read++) {
      push('x'.repeat(READ_BYTES))
      await vi.advanceTimersByTimeAsync(10)
    }
    // Nach zwei Lesen zu 64 KiB liegen mehr als `highChars` unbestätigt unterwegs: Die PTY hält an.
    expect(2 * READ_BYTES).toBeGreaterThan(OUTPUT_FLOW.highChars)
    expect(sent()).toHaveLength(2)
    expect(sent().join('')).toHaveLength(2 * READ_BYTES)
  })
})
