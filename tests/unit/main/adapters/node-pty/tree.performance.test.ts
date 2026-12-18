/**
 * Leistungsvertrag von `PtyHandle.tree` unter macOS und Linux (terminal/74,
 * Konvention: `*.performance.test.ts` zählt Vorgänge und misst nie Zeit).
 * Gezählt wird, wie oft der Unix-Adapter `ps` startet: einmal je Abfrage für
 * alle Terminals zusammen, nicht einmal je Terminal. Das trägt die Frage beim
 * Beenden (alle Shells zugleich, `fresh`) und den Systemmonitor (alle
 * Terminals kurz nacheinander, `recent`, systemmonitor/02).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sharedProcessList, TREE_MAX_AGE_MS, type ListProcesses } from '@src/main/adapters/node-pty/process-list'
import type { UnixProcesses } from '@src/main/adapters/node-pty/process-tree'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'

afterEach(() => {
  vi.useRealTimers()
})

const TERMINALS = 20
const log = { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }
/** Kein Baum, der beendet würde: Der Test zählt nur die Prozessliste. */
const noGroups: UnixProcesses = { self: 1, snapshot: async () => [], snapshotNow: () => [], kill() {} }

/** node-pty mit fortlaufenden PIDs ab 200, sonst ohne Wirkung. */
function nodePtys(): NodePtySpawn {
  let pid = 199
  return () => ({
    pid: ++pid,
    write() {},
    resize() {},
    pause() {},
    resume() {},
    kill() {},
    onData: () => ({ dispose() {} }),
    onExit: () => ({ dispose() {} })
  })
}

/** Je Terminal eine Shell mit einem Kind darunter. */
const PS = Array.from(
  { length: TERMINALS },
  (_, index) =>
    `${200 + index} 1 ${200 + index} pts/${index} 0.0 2000 -zsh\n${300 + index} ${200 + index} ${300 + index} pts/${index} 1.5 9000 npm run dev`
).join('\n')

function terminals() {
  const list = vi.fn<ListProcesses>(async () => PS)
  const port = unixPty(log, nodePtys(), noGroups, sharedProcessList(list))
  const request = { file: '/bin/zsh', args: [], cwd: '/', env: {}, cols: 80, rows: 24, tree: 'session' as const }
  const all = Array.from({ length: TERMINALS }, () => port.spawn(request))
  return { list, all }
}

describe(`Leistungsvertrag: ps je Abfrage von tree() für ${TERMINALS} Terminals`, () => {
  it('alle zugleich gefragt: ein ps', async () => {
    const { list, all } = terminals()
    const trees = await Promise.all(all.map((pty) => pty.tree()))
    expect(trees.every((tree) => tree?.length === 1)).toBe(true)
    expect(list).toHaveBeenCalledTimes(1)
  })

  it(`nacheinander binnen ${TREE_MAX_AGE_MS} ms gefragt (Systemmonitor): ein ps; danach das nächste`, async () => {
    vi.useFakeTimers()
    const { list, all } = terminals()
    for (const pty of all) {
      await pty.tree('recent')
      await vi.advanceTimersByTimeAsync(TREE_MAX_AGE_MS / (TERMINALS * 2))
    }
    expect(list).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(TREE_MAX_AGE_MS)
    await Promise.all(all.map((pty) => pty.tree('recent')))
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('Fragen vor dem Schließen (fresh) nacheinander: je ein neues ps, keine fertige Antwort', async () => {
    const { list, all } = terminals()
    await all[0]!.tree('recent')
    await all[1]!.tree()
    await all[2]!.tree()
    expect(list).toHaveBeenCalledTimes(3)
  })
})
