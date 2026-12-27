/**
 * Der Kontext der Vorlagenvariablen je Aufruf (cli-aufrufe/35, Nachtrag Q26): Der Startdienst gibt jedem Weg Datum,
 * Sprache, die Umgebung aus dem Startordner und, wenn die Zusätze sie nennen, Branch und Basis über Git.
 */
import { codexCalls } from '@tests/fakes/codex-calls'
import { agyCalls } from '@tests/fakes/agy-calls'
import { describe, expect, it, vi } from 'vitest'
import { createCliCalls, type ReadBranches } from '@src/main/cli-calls'
import type { AgentCli } from '@src/main/ports/agent-cli'
import { terminalCommand } from '@tests/fakes/cli-calls'
import { aid } from '@tests/fakes/session-id'
import { attachCall } from '@src/shared/claude/claude-cli'
import { isoDay } from '@src/shared/template-variables/app'
import { processLanguage } from '@src/shared/i18n/current'
import type { CallPlan, PathOverrides } from '@src/shared/cli-calls/types'

const cwd = '/projekte/minimap'
const options = { cwd, deadline: Date.now() + 1000, signal: new AbortController().signal }
const chat = {
  values: { tools: { value: 'Read' }, 'permission-mode': { value: 'default' }, 'session-id': { value: 's' } },
  input: { kind: 'stream-json', value: 'zeile\n' }
} as const
const today = isoDay(new Date())

/** Ein Port, der den Aufruf festhält, je Art. */
function capturing() {
  const plans: CallPlan[] = []
  const cli: AgentCli = {
    spawn: async (plan) => {
      plans.push(plan)
      return { exitCode: 0, stderr: '' }
    },
    run: async (plan) => {
      plans.push(plan)
      return { stdout: '', stderr: '', exitCode: 0 }
    },
    terminal: (plan) => {
      plans.push(plan)
      return { file: 'claude', args: [...plan.args], env: {}, startMarker: null }
    }
  }
  return { cli, plans }
}

const between = (args: readonly string[]) => args.slice(args.indexOf('ANFANG') + 1, args.indexOf('ENDE'))

describe('Startdienst: Kontext je Aufruf (Q26)', () => {
  const stored =
    (extra: string[], env: PathOverrides['env'] = []) =>
    () => ({ extra: ['ANFANG', ...extra, 'ENDE'], env })

  it('füllt Umgebung aus dem Startordner, Datum, Sprache und Branch über Git', async () => {
    const { cli, plans } = capturing()
    const branches = vi.fn<ReadBranches>(async () => ({ branch: 'feature/x', base: 'main' }))
    const calls = createCliCalls(cli, stored(['{{umgebung}}', 'tag-{{datum}}-{{sprache}}', '{{branch}}']), branches)
    // Ohne `--help` der Probe gilt „nicht prüfbar“: Der Port beantwortet die Probe mit leerer Ausgabe.
    await calls.start('claude.chat', chat, options, () => {})
    const plan = plans.at(-1)!
    expect(between(plan.args)).toEqual([cwd, `tag-${today}-${processLanguage()}`, 'feature/x'])
    expect(branches).toHaveBeenCalledWith(cwd)
  })

  it('ohne Repository fällt ein Argument nur aus {{branch}} weg, der Aufruf läuft', async () => {
    const { cli, plans } = capturing()
    const calls = createCliCalls(cli, stored(['{{branch}}', 'auf-{{branch}}']), async () => undefined)
    expect(await calls.start('claude.chat', chat, options, () => {})).toEqual({ exitCode: 0, stderr: '' })
    expect(between(plans.at(-1)!.args)).toEqual(['auf-'])
  })

  it('fragt Git nicht, wenn die Zusätze weder Branch noch Basis nennen oder der Aufrufer sie gab', async () => {
    const branches = vi.fn<ReadBranches>(async () => ({ branch: 'x', base: 'y' }))
    const { cli, plans } = capturing()
    await createCliCalls(cli, stored(['{{datum}}']), branches).start('claude.chat', chat, options, () => {})
    const given = { ...chat, template: { git: { branch: 'gegeben', base: 'main' } } }
    await createCliCalls(cli, stored(['{{branch}}']), branches).start('claude.chat', given, options, () => {})
    expect(branches).not.toHaveBeenCalled()
    expect(between(plans.at(-1)!.args)).toEqual(['gegeben'])
  })

  it('Fortsetzen im Hintergrund (ohne Kontext des Starts) nimmt Umgebung und Git aus dem Startordner', async () => {
    const { cli, plans } = capturing()
    const branches: ReadBranches = async () => ({ branch: 'feature/x', base: 'main' })
    const calls = createCliCalls(cli, stored([], [{ name: 'ORT', value: '{{projekt}}@{{branch}}' }]), branches)
    const resume = { values: { resume: { value: 'abc' } }, input: { kind: 'argument', value: '' } } as const
    await calls.run('claude.background', resume, { cwd })
    expect(plans.at(-1)!.env).toMatchObject({ ORT: 'minimap@feature/x' })
  })

  it('der Befehl für die PTY nimmt den Kontext des Aufrufers, Datum der App und Git aus dem Startordner (cli-aufrufe/52)', async () => {
    const { cli, plans } = capturing()
    const branches = vi.fn<ReadBranches>(async () => ({ branch: 'feature/x', base: 'main' }))
    const calls = createCliCalls(cli, stored(['{{umgebung}}', '{{branch}}', '{{datum}}']), branches)
    const attach = { values: { attach: { value: ['0b2bcfa8'] } }, input: { kind: 'argument', value: '' } } as const
    await terminalCommand(calls, { ...attach, template: { environment: { name: 'minimap', path: cwd } } }, '/pty')
    expect(between(plans.at(-1)!.args)).toEqual([cwd, 'feature/x', today])
    expect(branches).toHaveBeenCalledExactlyOnceWith('/pty')
  })

  it('eine Variable, die der Weg nicht kennt, lehnt er ab und startet nichts', async () => {
    const { cli, plans } = capturing()
    const calls = createCliCalls(cli, stored(['{{umgebung}}']))
    const probe = { values: { version: 'present' } } as const
    expect(await calls.start('claude.probe', probe, options, () => {})).toEqual({ reason: 'value-invalid' })
    expect(plans).toEqual([])
  })
})

describe('Anbieter, die selbst zusammensetzen (Q26)', () => {
  it('Fortsetzen von agy füllt Umgebung und Branch aus dem Startordner', async () => {
    const { createGeminiDirectTerminal } = await import('@src/main/adapters/gemini-provider/interactive')
    const branches: ReadBranches = async () => ({ branch: 'feature/x', base: 'main' })
    const overrides = () => ({ extra: ['ANFANG', '{{umgebung}}', '{{branch}}', 'ENDE'] })
    const terminal = createGeminiDirectTerminal(agyCalls({ stored: overrides, branches }), () => '/daten', 'linux')
    const resumed = await terminal.resumeCommand('a1b2' as never, cwd)
    if (!resumed.ok) throw new Error(resumed.failure.kind)
    expect(between(resumed.value.args)).toEqual([cwd, 'feature/x'])
  })

  it('Codex füllt Datum im Kontingent und Umgebung im Terminal', async () => {
    const stored = (path: string) => ({
      env: [path === 'codex.quota' ? { name: 'TAG', value: '{{datum}}' } : { name: 'ORT', value: '{{umgebung}}' }]
    })
    const { prepare } = codexCalls({ stored })
    const quota = await prepare('codex.quota', { values: {}, input: { kind: 'rpc-items', value: '' } })
    expect(quota).toMatchObject({ environment: { TAG: today } })
    const input = { kind: 'argument', value: 'x' } as const
    expect(await prepare('codex.terminal', { values: {}, input }, cwd)).toMatchObject({ environment: { ORT: cwd } })
  })
})

describe('Anhängen (Q26)', () => {
  it('claude attach nimmt die Umgebung aus dem Ordner der PTY; ohne Repository fällt ein Argument nur aus {{branch}} weg', async () => {
    const { cli, plans } = capturing()
    const overrides = () => ({ extra: ['ANFANG', '{{umgebung}}', '{{branch}}', 'ENDE'] })
    await terminalCommand(createCliCalls(cli, overrides), attachCall(aid('0b2bcfa8')), cwd)
    expect(between(plans.at(-1)!.args)).toEqual([cwd])
  })
})
