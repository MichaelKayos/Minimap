// Das nachgebaute `claude` antwortet auf die Aufrufe des Adapters wie die
// aufgezeichnete CLI: Der echte Adapter liest seine Ausgaben.
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { claudeCli } from '../../src/main/adapters/claude-cli'
import { isAgentList, isAttachHelp } from '../../src/shared/claude/claude-cli'
import type { ShellResult } from '../../src/main/ports/claude-cli'
import { cliCallsOn } from '../fakes/cli-calls'

const fake = resolve(import.meta.dirname, 'claude.cjs')
const claudeDir = mkdtempSync(join(tmpdir(), 'minimap-fake-claude-'))
// Aufgelöst: Unter macOS liegt der temporäre Ordner hinter einem Verweis (`/var` → `/private/var`),
// und das nachgebaute `claude` meldet seinen Arbeitsordner aufgelöst.
const project = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-fake-project-')))
afterAll(() => {
  rmSync(claudeDir, { recursive: true, force: true })
  rmSync(project, { recursive: true, force: true })
})

function runClaude(args: readonly string[], options: { cwd?: string } = {}): Promise<ShellResult> {
  return new Promise((done) => {
    execFile(
      process.execPath,
      [fake, ...args],
      { cwd: options.cwd, env: { ...process.env, CLAUDE_CONFIG_DIR: claudeDir } },
      (error, stdout, stderr) => done({ stdout, stderr, exitCode: error ? Number(error.code ?? 1) : 0 })
    )
  })
}

const cli = claudeCli(cliCallsOn({ runClaude }))

describe('Nachgebautes claude hinter dem echten Adapter', () => {
  it('besteht die Prüfung beim Start', async () => {
    expect(isAgentList((await cli.probeList()).stdout)).toBe(true)
    expect(isAttachHelp((await cli.probeAttach()).stdout)).toBe(true)
  })

  // Sieben Aufrufe, jeder ein eigener Node-Prozess: allein je rund 0,2 Sekunden,
  // unter der Last der ganzen Suite bis 0,7. Zusammen reichen die üblichen
  // 5 Sekunden dann nicht; je Aufruf gelten 2.
  it('startet im Hintergrund, listet, stoppt und entfernt', { timeout: 7 * 2_000 }, async () => {
    const result = await cli.startInBackground({ folder: '', name: 'Probe', prompt: 'Hallo Welt' }, project)
    if (!result.ok) throw Error(result.failure.message)
    const started = result.value
    expect(started.attachId).toMatch(/^[0-9a-f]{8}$/)
    expect(started.output).toContain('Starting background service')

    const listed = await cli.listAgents()
    expect(listed).toEqual([expect.objectContaining({ attachId: started.attachId, cwd: project, name: 'Probe' })])

    expect((await cli.stop(started.attachId)).exitCode).toBe(0)
    expect(await cli.listAgents()).toEqual([])
    expect(await cli.listAgents({ includeStopped: true })).toHaveLength(1)

    expect((await cli.remove(started.attachId)).exitCode).toBe(0)
    expect(await cli.listAgents({ includeStopped: true })).toEqual([])

    const calls = readFileSync(join(claudeDir, 'fake-calls.jsonl'), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    expect(calls).toContainEqual(['--bg', '--name=Probe', '--', 'Hallo Welt'])
  })

  it('lehnt Unbekanntes ab, statt still zu antworten', async () => {
    expect((await runClaude(['logs', 'abc'])).exitCode).toBe(2)
  })
})
