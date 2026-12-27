import { appendFileSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import lines from '@fixtures/claude-data/usage.json'
import metricLines from '@fixtures/claude-data/metrics.json'
import forkLines from '@fixtures/claude-data/fork.json'
import { usageTranscripts } from '@src/main/adapters/claude-data/usage-reader'
import type { SessionId } from '@src/shared/brands'
import {
  environmentUsage,
  projectFolderName,
  type UsageScope,
  type UsageState
} from '@src/shared/claude-data/usage-session'
import { totalsBy } from '@src/shared/claude-data/usage-sums'

type Name = keyof typeof lines
const text = (...names: Name[]): string => names.map((name) => JSON.stringify(lines[name]) + '\n').join('')

const ORIGIN = '00000000-0000-4000-8000-000000000001'
const FORK = '00000000-0000-4000-8000-000000000002'
const WORKTREE = '00000000-0000-4000-8000-000000000003'

const root = mkdtempSync(join(tmpdir(), 'minimap-usage-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

let count = 0
/** Ein eigener `projects/`-Ordner je Test, mit dem Ordner der Umgebung und dem eines Worktrees. */
function setup() {
  const projects = join(root, String(count++), 'projects')
  const scope: UsageScope = {
    environment: '/work/demo',
    worktrees: ['/work/demo/.claude/worktrees/x'],
    platform: 'posix',
    timeZone: 'Europe/Berlin'
  }
  const main = join(projects, projectFolderName(scope.environment))
  const worktree = join(projects, projectFolderName(scope.worktrees[0]!))
  for (const folder of [main, worktree]) mkdirSync(folder, { recursive: true })
  const write = (folder: string, name: string, content: string): string => {
    const file = join(folder, name)
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, content)
    return file
  }
  return { projects, scope, main, worktree, write }
}

/** Liest nur das erste Konto, dessen Ordner über `projects/` liegt. */
const readUsage = (projects: string, scope: UsageScope, previous?: UsageState) =>
  usageTranscripts(() => join(projects, '..')).read(scope, previous)

const answers = (state: Awaited<ReturnType<typeof readUsage>>, scope: UsageScope, id: string) =>
  totalsBy(environmentUsage(state, scope).find((usage) => usage.sessionId === id)?.buckets ?? {}, () => 'alle')['alle']
    ?.answers ?? 0

describe('Verbrauch der Umgebung aus den Transkripten', () => {
  it('liest Session und Subagenten, auch aus Worktrees, und lässt Verdichtungen und fremde Ordner aus', async () => {
    const { projects, scope, main, worktree, write } = setup()
    write(main, `${ORIGIN}.jsonl`, text('user', 'thinking', 'toolUse', 'costState'))
    write(main, `${ORIGIN}/subagents/agent-a1b2c3.jsonl`, text('subagent'))
    write(main, `${ORIGIN}/subagents/agent-a1b2c3.meta.json`, '{}')
    write(main, `${ORIGIN}/subagents/model-calls/calls.jsonl.record`, text('nextDay'))
    write(worktree, `${WORKTREE}.jsonl`, text('worktreeState', 'worktreeAnswer'))
    write(join(projects, '-anderswo'), `${FORK}.jsonl`, text('forkOwn'))
    const state = await readUsage(projects, scope)
    expect(Object.keys(state.sessions).sort()).toEqual([ORIGIN, WORKTREE])
    expect(Object.keys(state.sessions[ORIGIN]!.subagents)).toEqual(['a1b2c3'])
    expect(answers(state, scope, ORIGIN)).toBe(2)
    expect(answers(state, scope, WORKTREE)).toBe(1)
  })

  it('liest keine Nachbarordner mit gleichem Anfang, aber Worktrees von Claude Code im Ordner auch ohne Eintrag', async () => {
    const { projects, scope, main, write } = setup()
    write(main, `${ORIGIN}.jsonl`, text('thinking'))
    write(join(projects, projectFolderName('/work/demo2')), `${FORK}.jsonl`, text('forkOwn'))
    write(
      join(projects, projectFolderName('/work/demo-old')),
      '00000000-0000-4000-8000-000000000004.jsonl',
      text('nextDay')
    )
    // Ein entfernter Worktree aus `.claude/worktrees/`, den Git nicht mehr nennt.
    write(
      join(projects, projectFolderName('/work/demo/.claude/worktrees/weg')),
      `${WORKTREE}.jsonl`,
      text('worktreeAnswer')
    )
    const state = await readUsage(projects, scope)
    expect(Object.keys(state.sessions).sort()).toEqual([ORIGIN, WORKTREE])
  })

  it('findet die Ordner unter Windows und macOS ohne Groß und klein', async () => {
    const { projects, scope, write } = setup()
    write(join(projects, projectFolderName('/Work/Demo')), `${ORIGIN}.jsonl`, text('thinking'))
    expect(Object.keys((await readUsage(projects, { ...scope, platform: 'win32' })).sessions)).toEqual([ORIGIN])
  })

  // Nur auf einem Dateisystem mit Groß und klein: unter macOS und Windows landet `-Work-Demo` im schon
  // angelegten Ordner der Umgebung, und dann findet ihn auch posix.
  it.skipIf(process.platform === 'win32' || process.platform === 'darwin')(
    'unterscheidet unter posix Groß und klein',
    async () => {
      const { projects, scope, write } = setup()
      write(join(projects, projectFolderName('/Work/Demo')), `${ORIGIN}.jsonl`, text('thinking'))
      expect(Object.keys((await readUsage(projects, scope)).sessions)).toEqual([])
    }
  )

  it('liest ab der letzten Stelle weiter und zählt eine halbe Zeile erst, wenn sie ganz ist', async () => {
    const { projects, scope, main, write } = setup()
    const file = write(main, `${ORIGIN}.jsonl`, text('thinking'))
    const first = await readUsage(projects, scope)
    const half = JSON.stringify(lines.nextDay)
    appendFileSync(file, text('toolUse') + half.slice(0, 40))
    const second = await readUsage(projects, scope, first)
    expect(answers(second, scope, ORIGIN)).toBe(1)
    appendFileSync(file, half.slice(40) + '\n')
    const third = await readUsage(projects, scope, second)
    expect(answers(third, scope, ORIGIN)).toBe(2)
    expect(third.sessions[ORIGIN]!.main!.mark.offset).toBe(text('thinking', 'toolUse', 'nextDay').length)
    // Der alte Stand bleibt, wie er war.
    expect(answers(first, scope, ORIGIN)).toBe(1)
  })

  it('übernimmt eine `cost-state`, die erst später erscheint', async () => {
    const { projects, scope, main, write } = setup()
    const file = write(main, `${ORIGIN}.jsonl`, text('user', 'thinking'))
    const running = await readUsage(projects, scope)
    expect(environmentUsage(running, scope)[0]!.reported).toEqual({ kind: 'missing' })
    appendFileSync(file, text('route', 'costState'))
    const ended = environmentUsage(await readUsage(projects, scope, running), scope)[0]!
    expect(ended).toMatchObject({ reported: { kind: 'own' }, runtime: { source: 'reported' } })
  })

  it('liest ein gekürztes, ersetztes oder neu geschriebenes Transkript ganz neu, ohne doppelt zu zählen', async () => {
    const { projects, scope, main, write } = setup()
    const file = write(main, `${ORIGIN}.jsonl`, text('thinking', 'nextDay'))
    let state = await readUsage(projects, scope)
    writeFileSync(file, text('thinking'))
    state = await readUsage(projects, scope, state)
    expect(answers(state, scope, ORIGIN)).toBe(1)
    // Ersetzt: eine neue Datei an derselben Stelle.
    write(main, 'neu.tmp', text('thinking', 'fallback'))
    renameSync(join(main, 'neu.tmp'), file)
    state = await readUsage(projects, scope, state)
    expect(state.sessions[ORIGIN]!.main!.usage.messageIds).toEqual(['msg_eins', 'msg_drei'])
    // An Ort und Stelle neu geschrieben und dabei länger geworden.
    writeFileSync(file, text('nextDay', 'fallback', 'thinking'))
    state = await readUsage(projects, scope, state)
    expect(state.sessions[ORIGIN]!.main!.usage.messageIds).toEqual(['msg_zwei', 'msg_drei', 'msg_eins'])
  })

  it('führt eine Session nach ID weiter, wenn ihr Transkript in den Ordner eines Worktrees umzieht', async () => {
    const { projects, scope, main, worktree, write } = setup()
    const file = write(main, `${ORIGIN}.jsonl`, text('thinking'))
    const before = await readUsage(projects, scope)
    const moved = join(worktree, `${ORIGIN}.jsonl`)
    renameSync(file, moved)
    appendFileSync(moved, text('nextDay'))
    const after = await readUsage(projects, scope, before)
    expect(after.sessions[ORIGIN]!.main!.mark.path).toBe(moved)
    expect(answers(after, scope, ORIGIN)).toBe(2)
  })

  it('behält die Summen eines verschwundenen Transkripts und liest weiter, wenn es wieder da ist', async () => {
    const { projects, scope, main, write } = setup()
    const file = write(main, `${ORIGIN}.jsonl`, text('thinking'))
    const before = await readUsage(projects, scope)
    renameSync(file, join(root, `${count}-versteckt`))
    const gone = await readUsage(projects, scope, before)
    expect(gone.sessions[ORIGIN]).toMatchObject({ missing: true })
    expect(answers(gone, scope, ORIGIN)).toBe(1)
    renameSync(join(root, `${count}-versteckt`), file)
    const back = await readUsage(projects, scope, gone)
    expect(back.sessions[ORIGIN]).toMatchObject({ missing: false })
    expect(answers(back, scope, ORIGIN)).toBe(1)
  })

  it('zählt die kopierten Antworten einer Abzweigung nur beim Ursprung und zieht dessen Kosten ab', async () => {
    const { projects, scope, main, write } = setup()
    write(main, `${ORIGIN}.jsonl`, text('user', 'nextDay', 'costState'))
    write(main, `${FORK}.jsonl`, text('forkStart', 'forkCopy', 'forkOwn', 'forkCostState'))
    const state = await readUsage(projects, scope)
    expect(answers(state, scope, ORIGIN)).toBe(1)
    expect(answers(state, scope, FORK)).toBe(1)
    const fork = environmentUsage(state, scope).find((usage) => usage.sessionId === FORK)
    expect(fork?.reported.kind).toBe('without-origin')
  })

  it('liest eine Abzweigung, deren eigene Antwort noch fehlt, später ab den zurückgehaltenen Zeilen weiter', async () => {
    const { projects, scope, main, write } = setup()
    const jsonl = (lines: readonly unknown[]) => lines.map((line) => JSON.stringify(line) + '\n').join('')
    const origin = '00000000-0000-4000-8000-0000000000f1'
    const fork = '00000000-0000-4000-8000-0000000000f2'
    const ownAnswer = forkLines.fork.findIndex((line) => line.timestamp === '2026-12-19T10:00:02.000Z')
    write(main, `${origin}.jsonl`, jsonl(forkLines.origin))
    const file = write(main, `${fork}.jsonl`, jsonl(forkLines.fork.slice(0, ownAnswer)))
    const first = await readUsage(projects, scope)
    expect(first.sessions[fork]!.main!.mark.offset).toBeLessThan(first.sessions[fork]!.main!.mark.size)
    expect(first.sessions[fork]!.main!.usage.metrics.prompts).toBe(0)
    appendFileSync(file, jsonl(forkLines.fork.slice(ownAnswer)))
    const usage = environmentUsage(await readUsage(projects, scope, first), scope)
    const own = usage.find((session) => session.sessionId === fork)!
    expect(own.metrics).toMatchObject({ prompts: 1, turns: 1, failedTools: {} })
    expect(own.startedAt).toBe('2026-12-19T10:00:01.000Z')
    expect(answers(await readUsage(projects, scope, first), scope, fork)).toBe(1)
    expect(usage.find((session) => session.sessionId === origin)!.metrics).toMatchObject({ prompts: 2, turns: 2 })
  })

  it('liest den Typ eines Subagenten aus `meta.json`, auch wenn die Datei erst später erscheint', async () => {
    const { projects, scope, main, write } = setup()
    const edit = [metricLines.subagentUse, metricLines.subagentOk].map((line) => JSON.stringify(line) + '\n').join('')
    write(main, `${ORIGIN}.jsonl`, text('user'))
    write(main, `${ORIGIN}/subagents/agent-a1.jsonl`, edit)
    write(main, `${ORIGIN}/subagents/agent-a1.meta.json`, metricLines.metaExplore)
    const agent = `${ORIGIN}/subagents/agent-b2.jsonl`
    write(main, agent, text('subagent'))
    const first = await readUsage(projects, scope)
    expect(first.sessions[ORIGIN]!.subagents['a1']!.meta).toEqual({ agentType: 'Explore' })
    expect(first.sessions[ORIGIN]!.subagents['b2']!.meta).toBeUndefined()
    write(main, agent.replace('.jsonl', '.meta.json'), metricLines.metaWithoutType)
    const usage = environmentUsage(await readUsage(projects, scope, first), scope)[0]!
    expect(usage.metrics).toMatchObject({ subagents: 2, subagentTypes: { Explore: 1, unknown: 1 } })
    expect(usage.metrics.changedFiles).toEqual(['src/a.ts'])
  })

  it('behält den Stand, wenn `projects/` nicht lesbar ist, und liest über den Port', async () => {
    const { projects, scope, main, write } = setup()
    write(main, `${ORIGIN}.jsonl`, text('thinking'))
    const state = await usageTranscripts(() => join(projects, '..')).read(scope)
    expect(await usageTranscripts(() => join(projects, 'fehlt')).read(scope, state)).toBe(state)
  })

  it('liest die Ordner weiterer Konten mit und hält gleiche IDs auseinander (mehrere-konten/03)', async () => {
    const first = setup()
    const second = setup()
    first.write(first.main, `${ORIGIN}.jsonl`, text('thinking'))
    second.write(second.main, `${ORIGIN}.jsonl`, text('thinking', 'nextDay'))
    second.write(second.worktree, `${WORKTREE}.jsonl`, text('worktreeState', 'worktreeAnswer'))
    const alias = `0a0b0c0d-${ORIGIN}`
    const folders = [
      { folder: join(first.projects, '..'), localId: (id: SessionId) => id },
      {
        folder: join(second.projects, '..'),
        localId: (id: SessionId) => (id === ORIGIN ? (alias as SessionId) : id)
      }
    ]
    const reader = usageTranscripts(
      () => join(first.projects, '..'),
      async () => folders
    )
    const state = await reader.read(first.scope)
    expect(
      environmentUsage(state, first.scope)
        .map(({ sessionId }) => sessionId)
        .toSorted()
    ).toEqual([ORIGIN, WORKTREE, alias].toSorted())
    expect(answers(state, first.scope, ORIGIN)).toBe(1)
    // Die kopierte Antwort zählt nur einmal, bei der Session, aus der sie stammt.
    expect(answers(state, first.scope, alias)).toBe(1)

    // In einen schweigenden Ordner sieht es nicht hinein; sein Stand bleibt.
    second.write(second.main, `${ORIGIN}.jsonl`, text('thinking'))
    const quiet = folders.map((one, at) => (at ? { ...one, silent: true as const } : one))
    const kept = await usageTranscripts(
      () => join(first.projects, '..'),
      async () => quiet
    ).read(first.scope, state)
    expect(answers(kept, first.scope, alias)).toBe(answers(state, first.scope, alias))
    // Ein nicht lesbarer Ordner behält seinen Stand, die übrigen lesen weiter.
    rmSync(second.projects, { recursive: true })
    first.write(first.main, `${ORIGIN}.jsonl`, text('thinking', 'fallback'))
    const later = await reader.read(first.scope, state)
    expect(answers(later, first.scope, ORIGIN)).toBe(2)
    expect(answers(later, first.scope, alias)).toBe(1)
  })
})
