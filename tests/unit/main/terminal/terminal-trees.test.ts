import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import type { Terminals } from '@src/main/terminal/terminals'
import { fakePtyPort } from '@tests/fakes/pty'
import { sid } from '@tests/fakes/session-id'
import { tid } from '@tests/fakes/terminal-id'
import {
  attachVia,
  disposeTerminals,
  log,
  platform,
  terminalsFor,
  window,
  type Current,
  type Scopes
} from './terminals.testutil'

let current: Current
let terminals: Terminals
let scopes: Scopes

beforeEach(() => {
  current = { platform, port: fakePtyPort().port, log }
  ;({ terminals, scopes } = terminalsFor(() => current))
})

afterEach(() => disposeTerminals(scopes))

const attachTerminal = attachVia(
  (next) => (current = next),
  () => terminals
)
const size = { cols: 80, rows: 24 }
const zsh = { file: '/bin/zsh', args: [], env: {}, name: 'zsh' }

describe('Terminals für den Systemmonitor (systemmonitor/02)', () => {
  it('nennt je offenes Terminal Kennung, Art, Fenster und die Prozesse aus tree(), ohne etwas zu beenden', async () => {
    const ptys = fakePtyPort()
    current = { platform, port: ptys.port, log }
    const owner = window()
    terminals.openShell(owner, 'a', size, { command: zsh, cwd: '/repo' })
    const shell = ptys.last()
    shell.below = [{ pid: 300, command: 'npm run dev', cpu: 1.5, memory: 9000 }]
    await attachTerminal(
      platform,
      { id: sid('s1'), attachId: checkedAttachId('abc'), cwd: '/repo' },
      size,
      owner,
      ptys.port,
      log
    )
    const attach = ptys.last()
    attach.below = undefined

    const trees = await terminals.processTrees()

    expect(trees).toEqual([
      {
        terminalId: expect.any(String),
        kind: 'shell',
        owner,
        label: 'zsh',
        processes: [{ pid: 300, command: 'npm run dev', cpu: 1.5, memory: 9000 }]
      },
      { terminalId: expect.any(String), kind: 'attach', owner, processes: undefined }
    ])
    expect([shell.treeQueries, attach.treeQueries]).toEqual([1, 1])
    // Der Systemmonitor darf eine junge Antwort teilen (terminal/74).
    expect([...shell.treeAges, ...attach.treeAges]).toEqual(['recent', 'recent'])
    expect([...shell.kills, ...attach.kills]).toEqual([])
  })

  it('eine beendete Shell fehlt', async () => {
    const ptys = fakePtyPort()
    current = { platform, port: ptys.port, log }
    terminals.openShell(window(), 'a', size, { command: zsh, cwd: '/repo' })
    ptys.last().exit()
    expect(await terminals.processTrees()).toEqual([])
  })

  it('„Zeigen“ kennt Fenster und Schlüssel des Terminals; ein unbekanntes hat keins', async () => {
    const ptys = fakePtyPort()
    current = { platform, port: ptys.port, log }
    const owner = window()
    terminals.openShell(owner, 'a', size, { command: zsh, cwd: '/repo' })
    const [tree] = await terminals.processTrees()
    expect(terminals.terminalToShow(tree!.terminalId)).toEqual({
      owner,
      target: { kind: 'shell', shellId: 'a', connection: undefined }
    })
    expect(terminals.terminalToShow(tid(999))).toBeUndefined()
  })
})
