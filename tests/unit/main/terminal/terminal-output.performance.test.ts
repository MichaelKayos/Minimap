/**
 * Leistungsvertrag der Ausgabe (terminal/53, Konvention: `*.performance.test.ts`
 * zählt Vorgänge und misst nie Zeit). Gezählt wird, wie oft `webContents.send` die
 * Ausgabe eines Terminals an die Oberfläche schickt: der Weg von node-pty über
 * `unixPty` (mit `outputBatcher`) und die Terminals bis zur Seite (codebase-quality/92).
 * Die Zahlen sind der Stand von heute (Takt `OUTPUT_BATCH_MS`, seit terminal/62
 * dazu `EAGER_SENDS` sofortige Sendungen kleiner Ausgabe je Stoß), nicht eine
 * Grenze, die jemand gewählt hat.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'
import { createWindowScopes } from '@src/main/page/window-scope'
import { createTerminals } from '@src/main/terminal/terminals'
import { terminal } from '@src/shared/contract/terminal'
import { aid, sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/page'

afterEach(() => {
  vi.useRealTimers()
})

const MEGABYTE = 1024 * 1024
/** So viel liefert node-pty je Lesen höchstens (Größenordnung). */
const READ_BYTES = 64 * 1024

/** node-pty, wie der Adapter es sieht: Der Test liefert die Ausgabe; alles andere tut nichts. */
function fakeNodePty() {
  const listeners: ((data: string) => void)[] = []
  const spawn: NodePtySpawn = () => ({
    pid: 4242,
    write: () => {},
    resize: () => {},
    pause: () => {},
    resume: () => {},
    kill: () => {},
    onData(listener: (data: string) => void) {
      listeners.push(listener)
      return { dispose: () => {} }
    },
    onExit: () => ({ dispose: () => {} })
  })
  return { spawn, read: (data: string) => listeners.forEach((listener) => listener(data)) }
}

/** Ein Terminal an einer Seite; `sent` sind die Sendungen mit Ausgabe, die bei der Oberfläche ankommen. */
async function counting() {
  vi.useFakeTimers()
  const log = { error: vi.fn(), info: vi.fn() }
  const node = fakeNodePty()
  const scopes = createWindowScopes(vi.fn())
  const terminals = createTerminals({
    platform: { claudeTerminal: () => ({ file: 'claude', args: [], env: {}, startMarker: null }) },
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
