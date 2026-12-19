import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import usageLines from '@fixtures/claude-data/usage.json'
import metricLines from '@fixtures/claude-data/metrics.json'
import { usageTranscripts } from '@src/main/adapters/claude-data'
import { costBookValue, readCostBookFile } from '@src/main/costs/cost-book-file'
import { projectFolderName, type UsageScope } from '@src/shared/claude-data/usage-session'

const ORIGIN = '00000000-0000-4000-8000-000000000001'
const FORK = '00000000-0000-4000-8000-000000000002'
const ENVIRONMENT = '/work/demo'
const jsonl = (...entries: unknown[]) => entries.map((entry) => JSON.stringify(entry) + '\n').join('')

const root = mkdtempSync(join(tmpdir(), 'minimap-cost-book-file-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

/** Ein Stand mit allem, was das Lesen kennt: Summen, Kosten, Abzweigung, Kennzahlen, offene Aufrufe, Subagent mit Typ. */
async function fullState() {
  const scope: UsageScope = { environment: ENVIRONMENT, worktrees: [], platform: 'posix', timeZone: 'Europe/Berlin' }
  const folder = join(root, 'projects', projectFolderName(ENVIRONMENT))
  mkdirSync(join(folder, ORIGIN, 'subagents'), { recursive: true })
  const { subagentUse, subagentOk, metaExplore, ...metrics } = metricLines
  const origin = Object.values(metrics).filter((line) => typeof line === 'object')
  writeFileSync(
    join(folder, `${ORIGIN}.jsonl`),
    jsonl(usageLines.user, usageLines.thinking, usageLines.route, usageLines.costState, ...origin)
  )
  writeFileSync(
    join(folder, `${FORK}.jsonl`),
    jsonl(usageLines.forkStart, usageLines.forkCopy, usageLines.forkOwn, usageLines.forkCostState)
  )
  writeFileSync(
    join(folder, ORIGIN, 'subagents', 'agent-a1.jsonl'),
    jsonl(subagentUse, subagentOk, usageLines.subagent)
  )
  writeFileSync(join(folder, ORIGIN, 'subagents', 'agent-a1.meta.json'), metaExplore)
  return usageTranscripts(() => root).read(scope)
}

describe('Datei des Kostenbuchs', () => {
  it('liest einen gespeicherten Stand unverändert zurück', async () => {
    const state = await fullState()
    const main = state.sessions[ORIGIN]!.main!.usage
    expect(main.cost).toBeDefined()
    expect(main.metrics.changedPaths.length).toBeGreaterThan(0)
    expect(state.sessions[FORK]!.main!.usage.forkOf).toBe(ORIGIN)
    const links = { [ORIGIN]: { tickets: ['kosten/05'], features: ['kosten'], epics: [] } }
    const stored = JSON.parse(
      JSON.stringify(
        costBookValue(ENVIRONMENT, { sessions: state.sessions, links, rebuiltAt: '2026-12-19T10:00:00.000Z' })
      )
    )
    expect(readCostBookFile(stored, ENVIRONMENT)).toEqual({
      content: { sessions: state.sessions, links, rebuiltAt: '2026-12-19T10:00:00.000Z' },
      dropped: false
    })
  })

  it('ohne Datei ist das Kostenbuch leer, ohne Hinweis', () => {
    expect(readCostBookFile(undefined, ENVIRONMENT)).toEqual({ content: { sessions: {}, links: {} }, dropped: false })
  })

  it('verwirft ungültige Sessions und eine Datei einer anderen Umgebung, mit Hinweis', async () => {
    const state = await fullState()
    const sessions = {
      ...state.sessions,
      [FORK]: { ...state.sessions[FORK], missing: 'ja' },
      fremd: state.sessions[ORIGIN]
    }
    const read = readCostBookFile({ environment: ENVIRONMENT, sessions, links: { x: { tickets: 1 } } }, ENVIRONMENT)
    expect(Object.keys(read.content.sessions)).toEqual([ORIGIN])
    expect(read.content.links).toEqual({})
    expect(read.dropped).toBe(true)
    expect(readCostBookFile({ environment: '/anders', sessions: state.sessions }, ENVIRONMENT).dropped).toBe(true)
    expect(readCostBookFile({ environment: ENVIRONMENT, sessions: [] }, ENVIRONMENT).dropped).toBe(true)
  })
})
