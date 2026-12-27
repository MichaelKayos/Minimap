import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { absolutePath } from '@src/shared/brands'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { WorkflowConfig } from '@src/shared/workflow/model'
import { saveWorkflowConfig, workflowConfig, workflowDefaults } from '@src/main/workflow/config-store'
import { createAppData } from '@src/main/adapters/app-data'
import type { BoardConfig } from '@src/main/ports/board-config'

let folder: string
let file: string
let data: BoardConfig
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-config-store-'))
  file = join(folder, 'workflow.json')
  data = jsonBoardConfig(createAppData((name) => join(folder, name)))
})
afterEach(() => rm(folder, { recursive: true, force: true }))

const changed = (base: WorkflowConfig, root: string, title: string): WorkflowConfig => ({
  ...base,
  root,
  columns: base.columns.map((column, index) => (index === 0 ? { ...column, title } : column))
})

describe('Workflow-Einstellungen je Umgebung', () => {
  it('gilt ohne Datei die Vorgabe der Sprache', () => {
    expect(workflowConfig(data, absolutePath('/env/a'), 'de')).toEqual(workflowDefaults('de'))
    expect(workflowDefaults('en').columns.map((column) => column.title)).not.toEqual(
      workflowDefaults('de').columns.map((column) => column.title)
    )
  })

  it('speichert Basisordner und Spalten und liest sie nach einem Neustart', () => {
    const defaults = workflowDefaults('de')
    const saved = saveWorkflowConfig(
      data,
      absolutePath('/env/a'),
      changed(defaults, 'docs/tickets', 'Eingang neu'),
      'de'
    )
    expect(saved.root).toBe('docs/tickets')
    expect(saved.columns[0]?.title).toBe('Eingang neu')
    // Ein späterer Aufruf liest nur die Datei, nichts Gemerktes.
    expect(workflowConfig(data, absolutePath('/env/a'), 'de')).toEqual(saved)
  })

  it('hält die Umgebungen auseinander und lässt die anderen beim Speichern stehen', () => {
    const defaults = workflowDefaults('de')
    const a = saveWorkflowConfig(data, absolutePath('/env/a'), changed(defaults, 'a-root', 'A'), 'de')
    const b = saveWorkflowConfig(data, absolutePath('/env/b'), changed(defaults, 'b-root', 'B'), 'de')
    expect(workflowConfig(data, absolutePath('/env/a'), 'de')).toEqual(a)
    expect(workflowConfig(data, absolutePath('/env/b'), 'de')).toEqual(b)
    expect(workflowConfig(data, absolutePath('/env/c'), 'de')).toEqual(defaults)
  })

  it('prüft, was von Hand in der Datei geändert wurde', async () => {
    await writeFile(file, JSON.stringify({ '/env/a': { root: 42, columns: 'kaputt' } }))
    expect(workflowConfig(data, absolutePath('/env/a'), 'de')).toEqual(workflowDefaults('de'))
  })

  it('schreibt stabiles JSON, das die Datei bei einer unveränderten Wahl nicht verändert', async () => {
    const saved = saveWorkflowConfig(data, absolutePath('/env/a'), workflowDefaults('de'), 'de')
    const text = await readFile(file, 'utf8')
    saveWorkflowConfig(data, absolutePath('/env/a'), saved, 'de')
    expect(await readFile(file, 'utf8')).toBe(text)
  })

  it('behält epics und unbekannte Schlüssel der lokalen Konfiguration beim Speichern (workflow-board/48)', async () => {
    const defaults = workflowDefaults('de')
    const stored = {
      ...defaults,
      epics: [{ id: 'farm', title: 'Farm', description: 'Felder.', farbe: 'moss' }, { id: 'kaputt' }],
      team: 'Dorf'
    }
    await writeFile(file, JSON.stringify({ '/env/a': stored }))
    const read = workflowConfig(data, absolutePath('/env/a'), 'de')
    expect(read.epics).toEqual([{ id: 'farm', title: 'Farm', description: 'Felder.', features: [] }])
    const saved = saveWorkflowConfig(data, absolutePath('/env/a'), { ...read, root: 'docs' }, 'de')
    expect(saved).not.toHaveProperty('team')
    const written = (JSON.parse(await readFile(file, 'utf8')) as Record<string, Record<string, unknown>>)['/env/a']!
    expect(Object.keys(written)).toEqual([...Object.keys(defaults), 'team'])
    expect(written).toMatchObject({
      root: 'docs',
      team: 'Dorf',
      epics: [{ id: 'farm', title: 'Farm', description: 'Felder.', features: [], farbe: 'moss' }]
    })
    expect(workflowConfig(data, absolutePath('/env/a'), 'de')).toEqual(saved)
  })

  it('speichert die Prioritätslisten lokal und liest sie nach einem Neustart (workflow-board/60)', async () => {
    const defaults = workflowDefaults('de')
    const ranked: WorkflowConfig = {
      ...defaults,
      epics: [{ id: 'farm', title: 'Farm', description: '', features: ['acker', 'tiere'] }],
      looseFeatures: ['notizen']
    }
    await writeFile(
      file,
      JSON.stringify({ '/env/a': { ...defaults, epics: [{ id: 'farm', title: 'Farm', farbe: 'moss' }], team: 1 } })
    )
    const saved = saveWorkflowConfig(data, absolutePath('/env/a'), ranked, 'de')
    expect(saved).toMatchObject({ epics: ranked.epics, looseFeatures: ['notizen'] })
    const written = (JSON.parse(await readFile(file, 'utf8')) as Record<string, Record<string, unknown>>)['/env/a']!
    expect(written).toMatchObject({
      epics: [{ id: 'farm', features: ['acker', 'tiere'], farbe: 'moss' }],
      looseFeatures: ['notizen'],
      team: 1
    })
    expect(workflowConfig(data, absolutePath('/env/a'), 'de')).toEqual(saved)
  })
})
