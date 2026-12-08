import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { WorkflowConfig } from '../../shared/workflow/model'
import { saveWorkflowConfig, workflowConfig, workflowDefaults } from './config-store'

let folder: string
let file: string
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-config-store-'))
  file = join(folder, 'workflow.json')
})
afterEach(() => rm(folder, { recursive: true, force: true }))

const changed = (base: WorkflowConfig, root: string, title: string): WorkflowConfig => ({
  ...base,
  root,
  columns: base.columns.map((column, index) => (index === 0 ? { ...column, title } : column))
})

describe('Workflow-Einstellungen je Umgebung', () => {
  it('gilt ohne Datei die Vorgabe der Sprache', () => {
    expect(workflowConfig(file, '/env/a', 'de')).toEqual(workflowDefaults('de'))
    expect(workflowDefaults('en').columns.map((column) => column.title)).not.toEqual(workflowDefaults('de').columns.map((column) => column.title))
  })

  it('speichert Basisordner und Spalten und liest sie nach einem Neustart', () => {
    const defaults = workflowDefaults('de')
    const saved = saveWorkflowConfig(file, '/env/a', changed(defaults, 'docs/tickets', 'Eingang neu'), 'de')
    expect(saved.root).toBe('docs/tickets')
    expect(saved.columns[0]?.title).toBe('Eingang neu')
    // Ein späterer Aufruf liest nur die Datei, nichts Gemerktes.
    expect(workflowConfig(file, '/env/a', 'de')).toEqual(saved)
  })

  it('hält die Umgebungen auseinander und lässt die anderen beim Speichern stehen', () => {
    const defaults = workflowDefaults('de')
    const a = saveWorkflowConfig(file, '/env/a', changed(defaults, 'a-root', 'A'), 'de')
    const b = saveWorkflowConfig(file, '/env/b', changed(defaults, 'b-root', 'B'), 'de')
    expect(workflowConfig(file, '/env/a', 'de')).toEqual(a)
    expect(workflowConfig(file, '/env/b', 'de')).toEqual(b)
    expect(workflowConfig(file, '/env/c', 'de')).toEqual(defaults)
  })

  it('prüft, was von Hand in der Datei geändert wurde', async () => {
    await writeFile(file, JSON.stringify({ '/env/a': { root: 42, columns: 'kaputt' } }))
    expect(workflowConfig(file, '/env/a', 'de')).toEqual(workflowDefaults('de'))
  })

  it('schreibt stabiles JSON, das die Datei bei einer unveränderten Wahl nicht verändert', async () => {
    const saved = saveWorkflowConfig(file, '/env/a', workflowDefaults('de'), 'de')
    const text = await readFile(file, 'utf8')
    saveWorkflowConfig(file, '/env/a', saved, 'de')
    expect(await readFile(file, 'utf8')).toBe(text)
  })
})
