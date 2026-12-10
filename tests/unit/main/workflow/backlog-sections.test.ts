import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '../../../../src/main/adapters/app-data'
import { createBacklogSections } from '../../../../src/main/workflow/backlog-sections'

const electron = vi.hoisted(() => ({ userData: '' }))
/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

/** Ein frisches Modul: wie ein neuer Start der App. */
const fresh = async () =>
  createBacklogSections(
    createAppData((name) => `${electron.userData}/${name}`),
    log
  )

describe('eingeklappte Abschnitte des Feature Backlogs je Umgebung merken (workflow-board/49, technik/144)', () => {
  let file: string
  beforeEach(() => {
    electron.userData = mkdtempSync(join(tmpdir(), 'minimap-backlog-'))
    file = join(electron.userData, 'settings.json')
  })
  afterEach(() => rmSync(electron.userData, { recursive: true, force: true }))

  it('ist ohne Datei leer', async () => {
    expect((await fresh()).backlogCollapsed()).toEqual({})
  })

  it('schreibt je Umgebung in die vorhandene Datei, ohne andere Einträge zu verlieren, und liest es nach dem Neustart', async () => {
    writeFileSync(file, JSON.stringify({ anderes: 1 }))
    const first = await fresh()
    first.setBacklogCollapsed('/projekte/a', ['epics'])
    first.setBacklogCollapsed('/projekte/b', ['loose', 'epics'])
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      version: 1,
      anderes: 1,
      backlogCollapsed: { '/projekte/a': ['epics'], '/projekte/b': ['loose', 'epics'] }
    })
    expect((await fresh()).backlogCollapsed()).toEqual({ '/projekte/a': ['epics'], '/projekte/b': ['loose', 'epics'] })
  })

  it('schreibt nicht, wenn sich nichts ändert', async () => {
    const module = await fresh()
    module.setBacklogCollapsed('/projekte/a', ['epics'])
    writeFileSync(file, JSON.stringify({ backlogCollapsed: { '/projekte/a': ['epics'] } }))
    module.setBacklogCollapsed('/projekte/a', ['epics'])
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ backlogCollapsed: { '/projekte/a': ['epics'] } })
  })

  it('ignoriert ungültige Einträge und eine kaputte Datei', async () => {
    writeFileSync(
      file,
      JSON.stringify({ backlogCollapsed: { '/projekte/a': ['epics', 'anderes', 3], '/projekte/b': 'loose' } })
    )
    expect((await fresh()).backlogCollapsed()).toEqual({ '/projekte/a': ['epics'] })
    writeFileSync(file, '{kaputt')
    expect((await fresh()).backlogCollapsed()).toEqual({})
  })
})
