import { chmodSync, existsSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { geminiTurns } from '@src/main/adapters/gemini-provider/turns'
import type { TurnEvent } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { agyCalls } from '@tests/fakes/agy-calls'
import { sid } from '@tests/fakes/session-id'

// Ein echtes Ersatz-`agy` mit eigenem Kindprozess (cli-aufrufe/47). Unter Windows startet es wie eine Installation über
// npm als `agy.cmd` über sein Ziel, unter macOS und Linux als Programm. Den Beleg für Unix liefert die CI.
const windows = process.platform === 'win32'
const session = '33333333-3333-4333-8333-333333333333'

/** `child`: ein gewöhnliches Kind; `inherits`: es hält dazu die Pipes; `orphan`: aus Baum und Gruppe gelöst, mit Pipes. */
type Kind = 'child' | 'inherits' | 'orphan'

/**
 * Unter Windows hält Node seine Kinder in einem Job und reißt sie beim eigenen Ende mit; `agy` ist kein Node und tut das
 * nicht. `detached` lässt das Kind dort aus dem Job, im Prozessbaum bleibt es. Unter Unix bliebe es nicht in der Gruppe.
 */
const inTree = `windowsHide: true, detached: ${windows}`

/** Endet auch ohne Aufräumen von selbst. */
const WAIT = 'setTimeout(() => {}, 30000)'

const SPAWN: Record<Kind, string> = {
  child: `const child = spawn(process.execPath, ['-e', ${JSON.stringify(WAIT)}], { stdio: 'ignore', ${inTree} })
    ready(child.pid)`,
  inherits: `const child = spawn(process.execPath, ['-e', ${JSON.stringify(WAIT)}], { stdio: 'inherit', ${inTree} })
    ready(child.pid)`,
  orphan: `const between = spawnSync(process.execPath, ['-e', ${JSON.stringify(
    `const child = require('node:child_process').spawn(process.execPath, ['-e', '${WAIT}'],
      { stdio: ['ignore', 'inherit', 'inherit'], detached: true, windowsHide: true })
    require('node:fs').writeFileSync('orphan', String(child.pid))
    child.unref()`
  )}], { stdio: 'inherit', windowsHide: true })
    ready(Number(readFileSync('orphan', 'utf8')))`
}

const program = (kind: Kind) => `#!/usr/bin/env node
const { spawn, spawnSync } = require('node:child_process')
const { readFileSync, writeFileSync } = require('node:fs')
function ready(child) {
  writeFileSync('pids', JSON.stringify([process.pid, child]))
  console.log(JSON.stringify({ event: 'init', conversation_id: '${session}' }))
}
${SPAWN[kind]}
${WAIT}
`

const folders: string[] = []

function pidsOf(folder: string): number[] {
  const file = join(folder, 'pids')
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as number[]) : []
}

/** Lebt der Prozess noch? Ein Zombie zählt als beendet (unter Linux aus /proc gelesen). */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
  } catch {
    return false
  }
  const stat = `/proc/${pid}/stat`
  return !existsSync(stat) || readFileSync(stat, 'utf8').split(') ')[1]?.[0] !== 'Z'
}

const allGone = (pids: number[]) => expect.poll(() => pids.filter(alive), { timeout: 3_000 }).toEqual([])

afterEach(async () => {
  for (const folder of folders.splice(0)) {
    const pids = pidsOf(folder)
    for (const pid of pids.filter(alive)) process.kill(pid, 'SIGKILL')
    await allGone(pids)
    await rm(folder, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 })
  }
})

function installAgy(kind: Kind) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'minimap agy ')))
  folders.push(folder)
  const script = join(folder, windows ? 'agy.js' : 'agy')
  writeFileSync(script, program(kind))
  if (!windows) {
    chmodSync(script, 0o755)
    return { folder, binary: script }
  }
  const binary = join(folder, 'agy.cmd')
  writeFileSync(binary, '@ECHO off\r\n"node" "%~dp0\\agy.js" %*\r\n')
  return { folder, binary }
}

/** Ein Turn bis zum Ende; `bound` läuft, sobald das Kind lebt. */
async function runTurn(kind: Kind, deadlineMs: number, bound?: () => void, signal = new AbortController().signal) {
  const { folder, binary } = installAgy(kind)
  const turns = geminiTurns({
    calls: agyCalls({ file: binary, environment: process.env, id: windows ? 'win32' : 'linux' }),
    access: async () => 'signed-in'
  })
  const input = {
    cwd: absolutePath(folder),
    threadId: 'thread-1',
    agentId: 'reviewer',
    deliveryId: 'delivery-1',
    runId: 'run-1',
    session: { kind: 'new' as const, id: sid('11111111-1111-4111-8111-111111111111') },
    prompt: 'Prüfe die Änderungen.',
    capabilityProfile: 'read-only' as const,
    deadline: Date.now() + deadlineMs
  }
  const events: TurnEvent[] = []
  for await (const event of turns.startTurn(input, signal)) {
    events.push(event)
    if (event.kind === 'session-bound') bound?.()
  }
  const pids = pidsOf(folder)
  expect(pids).toHaveLength(2)
  return { last: events.at(-1), pids }
}

describe('Prozessbaum eines Antigravity-Turns', () => {
  it('beendet beim Abbruch auch den Kindprozess von agy', async () => {
    const controller = new AbortController()
    const { last, pids } = await runTurn('child', 20_000, () => controller.abort(), controller.signal)
    expect(last).toEqual({ kind: 'failure', reason: 'canceled' })
    await allGone(pids)
  }, 30_000)

  it('beendet beim Zeitlimit auch einen Kindprozess, der die Pipes geerbt hat', async () => {
    const { last, pids } = await runTurn('inherits', 5_000)
    expect(last).toEqual({ kind: 'failure', reason: 'timeout' })
    await allGone(pids)
  }, 30_000)

  it('meldet unclear, wenn ein losgelöster Prozess die Pipes nach dem Abbruch weiter hält', async () => {
    const controller = new AbortController()
    const { last } = await runTurn('orphan', 20_000, () => controller.abort(), controller.signal)
    expect(last).toEqual({ kind: 'failure', reason: 'unclear' })
  }, 30_000)
})
