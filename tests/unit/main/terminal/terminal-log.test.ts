import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { folderLog } from '@src/main/diagnostics'
import { type Terminals } from '@src/main/terminal/terminals'
import { fakePtyPort } from '@tests/fakes/pty'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import {
  type Current,
  type Scopes,
  attachVia,
  disposeTerminals,
  pageId,
  platform,
  settle,
  terminalsFor
} from './terminals.testutil'

/** Eine Zeile des Protokolls, wie JSON sie liefert. */
interface Entry {
  level: string
  operation: string
  requestId?: string
  [field: string]: unknown
}

// Zeilen `info` für Terminal-Start und -Ende (architecture/120): nur Werte der App, nie, was im Terminal steht
// oder aus dem Transkript einer Session kommt, auch nicht Ordner, Befehl oder Eingabe.

const SECRETS = ['GEHEIM-ORDNER', 'GEHEIM-ARGUMENT', 'GEHEIM-AUSGABE', 'GEHEIM-EINGABE', 'GEHEIM-TRANSKRIPT']

let stream: MockInstance<typeof console.log>
let current: Current
let terminals: Terminals
let scopes: Scopes

beforeEach(() => {
  stream = vi.spyOn(console, 'log').mockImplementation(() => {})
  // Das echte Protokoll ohne Ordner: Jede Zeile steht als JSON auf stdout.
  current = { platform, port: fakePtyPort().port, log: folderLog(undefined) }
  ;({ terminals, scopes } = terminalsFor(() => current))
})

afterEach(() => {
  disposeTerminals(scopes)
  vi.restoreAllMocks()
})

const written = (): string => stream.mock.calls.map((call) => String(call[0])).join('\n')
const entries = (): Entry[] => stream.mock.calls.map((call) => JSON.parse(String(call[0])) as Entry)

describe('Protokoll der Terminals ohne Inhalte von Nutzern (architecture/120)', () => {
  it('eine Shell: Start und Ende stehen als `info`, ohne Ordner, Befehl, Eingabe und Ausgabe', () => {
    const ptys = fakePtyPort()
    current = { ...current, port: ptys.port }
    const owner = fakePage(pageId())

    terminals.openShell(
      owner,
      'a',
      { cols: 80, rows: 24 },
      {
        command: { file: '/bin/zsh', args: ['-c', 'echo GEHEIM-ARGUMENT'], env: {}, name: 'zsh' },
        cwd: '/home/nutzer/GEHEIM-ORDNER'
      }
    )
    ptys.last().output('% GEHEIM-AUSGABE\r\n')
    terminals.write({ kind: 'shell', shellId: 'a' }, 'GEHEIM-EINGABE\r', owner)
    ptys.last().exit({ code: 3 })

    expect(entries()).toEqual([
      expect.objectContaining({ level: 'info', operation: 'terminal.start', kind: 'shell' }),
      expect.objectContaining({ level: 'info', operation: 'terminal.end', kind: 'shell', exit: 'exited', code: 3 })
    ])
    for (const secret of SECRETS) expect(written()).not.toContain(secret)
    scopes.endScopeOf(owner)
  })

  it('eine Session: Was Claude aus dem Transkript zeigt, kommt nicht ins Protokoll', async () => {
    const ptys = fakePtyPort()
    const owner = fakePage(pageId())
    const attachTerminal = attachVia(
      (next) => (current = next),
      () => terminals
    )

    await attachTerminal(
      platform,
      { id: sid('transkript'), attachId: checkedAttachId('abc'), cwd: '/home/nutzer/GEHEIM-ORDNER' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      folderLog(undefined)
    )
    ptys.last().output('> GEHEIM-TRANSKRIPT\r\n● Antwort mit GEHEIM-AUSGABE\r\n')
    terminals.write({ kind: 'session', sessionId: sid('transkript') }, 'GEHEIM-EINGABE', owner)
    ptys.last().exit({ code: 0 })
    await settle()

    const operations = entries().map((entry) => entry.operation)
    expect(operations).toContain('terminal.start')
    expect(operations).toContain('terminal.end')
    expect(entries().every((entry) => entry.level === 'info')).toBe(true)
    for (const secret of SECRETS) expect(written()).not.toContain(secret)
    scopes.endScopeOf(owner)
  })
})
