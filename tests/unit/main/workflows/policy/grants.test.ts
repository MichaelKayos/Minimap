import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { APP_FILES } from '@src/main/ports/app-data'
import { createLedger, permitted } from '@src/main/workflows/policy/ledger'
import { absolutePath } from '@src/shared/brands'

const environment = absolutePath('/a')
const file = 'ablauf.bpmn'
let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grants-'))
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

/** Eine Ablage, wie sie vor `confirmationSchema` (workflows/27) auf der Platte stand. */
function stored(grants: object[]) {
  const path = join(folder, APP_FILES.workflowPolicy)
  writeFileSync(path, JSON.stringify({ projects: [{ environment, grants, entries: [], secrets: [] }] }))
  const ledger = createLedger(jsonWorkflows(createAppData((name) => join(folder, name))), environment)
  function allows(keys: string[], testRun?: string, target = file) {
    const project = ledger.read()
    return !!project && permitted(project, target, keys, testRun)
  }
  return { ledger, path, allows }
}

describe('Gespeicherte Freigaben', () => {
  it('liest eine ältere Ablage ohne Ablauf und prüft Datei, Rechte und Testlauf', () => {
    const { allows } = stored([
      { file, keys: ['a', 'b'] },
      { file, keys: ['test'], testRun: 'lauf-1' }
    ])
    expect(allows(['a'])).toBe(true)
    expect(allows(['a', 'c'])).toBe(false)
    expect(allows([])).toBe(false)
    expect(allows(['a'], undefined, 'anderer.bpmn')).toBe(false)
    expect(allows(['test'])).toBe(false)
    expect(allows(['test'], 'lauf-1')).toBe(true)
    expect(allows(['test'], 'lauf-2')).toBe(false)
  })

  it('lässt eine Freigabe mit Ablauf ab diesem Zeitpunkt nicht mehr gelten', () => {
    vi.useFakeTimers({ now: 999 })
    const { allows } = stored([{ file, keys: ['a'], expiresAt: 1000 }])
    expect(allows(['a'])).toBe(true)
    vi.setSystemTime(1000)
    expect(allows(['a'])).toBe(false)
  })

  it('schreibt Freigaben in derselben Form wie bisher', () => {
    const { ledger, path } = stored([{ file: 'alt.bpmn', keys: ['a'] }])
    expect(ledger.grant(file, ['b'], 'lauf-1')).toEqual({ ok: true })
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({
      projects: [
        {
          grants: [
            { file: 'alt.bpmn', keys: ['a'] },
            { file, keys: ['b'], testRun: 'lauf-1' }
          ]
        }
      ]
    })
  })
})
