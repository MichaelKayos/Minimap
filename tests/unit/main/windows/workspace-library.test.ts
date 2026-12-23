import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createWorkspaceLibrary } from '@src/main/adapters/app-data/workspace-library'
import { absolutePath } from '@src/shared/brands'
import { app } from '@src/shared/contract/app'
import { storedLayout, type StoredLayout } from '@src/shared/contract/stored-layout'

const north = absolutePath('/nordlicht')
const south = absolutePath('/suedlicht')
const first = '00000000-0000-4000-8000-000000000001'
const second = '00000000-0000-4000-8000-000000000002'
const third = '00000000-0000-4000-8000-000000000003'
const oldLayout = { root: { kind: 'pane', content: { kind: 'file', path: 'notiz.md' } }, active: 0 } as const
const geometry = { root: { kind: 'pane' }, active: 0, durable: true } as const satisfies StoredLayout
const preset = { id: first, name: 'Vorlage', layout: geometry }
const view = { id: second, name: 'Ansicht', layout: oldLayout }
const draft = { id: third, presetId: first, name: 'Vorlagenentwurf', initial: geometry, layout: geometry }

let folder: string
let file: string
let data: ReturnType<typeof createAppData>
const log = { error: vi.fn() }

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-workspace-'))
  data = createAppData((name) => join(folder, name))
  file = join(folder, 'workspace-library.json')
})

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
  log.error.mockReset()
})

describe('Workspace-Bibliothek', () => {
  it('liest alte Belegung und neue dauerhaft freie Plätze ohne Umbau', () => {
    expect(v.parse(storedLayout, oldLayout)).toEqual(oldLayout)
    expect(v.parse(storedLayout, geometry)).toEqual(geometry)
  })

  it('prüft Vorlagen ohne Inhaltsreferenzen, Namen und IDs am Rand', () => {
    const input = (preset: unknown) => v.safeParse(app.changeWorkspace.input, { kind: 'create-preset', preset })
    expect(input(preset).success).toBe(true)
    expect(input({ ...preset, layout: oldLayout }).success).toBe(false)
    expect(input({ ...preset, name: '  ' }).success).toBe(false)
    expect(input({ ...preset, name: 'a'.repeat(101) }).success).toBe(false)
    expect(input({ ...preset, id: '__proto__' }).success).toBe(false)
  })

  it('teilt Vorlagen im Profil und speichert Ansichten und Fokus je Umgebung', () => {
    const library = createWorkspaceLibrary(data, log)
    expect(library.change(north, { kind: 'create-preset', preset })).toEqual({ ok: true })
    expect(library.change(north, { kind: 'create-view', view })).toEqual({ ok: true })
    expect(library.change(south, { kind: 'open-draft', draft })).toEqual({ ok: true })
    expect(library.read(north)).toEqual({
      ok: true,
      library: { presets: [preset], views: [view], active: second, draft: null }
    })
    expect(library.read(south)).toEqual({
      ok: true,
      library: { presets: [preset], views: [], active: third, draft }
    })
  })

  it('merkt Änderungen am Eintrag und schützt gelöschte IDs vor verspätetem Schreiben', () => {
    const library = createWorkspaceLibrary(data, log)
    const anotherView = { ...view, id: third, name: 'Noch eine' }
    library.change(north, { kind: 'create-view', view })
    library.change(north, { kind: 'create-view', view: anotherView })
    library.change(north, { kind: 'activate', id: second })
    library.change(north, { kind: 'update-view', id: third, layout: geometry })
    library.change(north, { kind: 'delete-view', id: second })

    expect(library.change(north, { kind: 'update-view', id: second, layout: geometry })).toEqual({
      ok: false,
      reason: 'not-found'
    })
    expect(library.read(north)).toEqual({
      ok: true,
      library: { presets: [], views: [{ ...anotherView, layout: geometry }], active: null, draft: null }
    })
  })

  it('legt beim Wiederholen keinen neuen Eintrag an und lehnt doppelte Namen ab', () => {
    const library = createWorkspaceLibrary(data, log)
    expect(library.change(north, { kind: 'create-view', view })).toEqual({ ok: true })
    expect(library.change(north, { kind: 'create-view', view })).toEqual({ ok: true })
    expect(library.change(north, { kind: 'create-view', view: { ...view, id: third, name: 'ANSICHT' } })).toEqual({
      ok: false,
      reason: 'duplicate-name'
    })
    expect(library.read(north)).toEqual({
      ok: true,
      library: { presets: [], views: [view], active: second, draft: null }
    })
  })

  it('legt eine Kopie an und behält die aktive Ansicht', () => {
    const library = createWorkspaceLibrary(data, log)
    expect(library.change(north, { kind: 'create-view', view })).toEqual({ ok: true })
    const copy = { ...view, id: third, name: 'Kopie' }
    expect(library.change(north, { kind: 'create-view', view: copy, activate: false })).toEqual({ ok: true })
    expect(library.read(north)).toEqual({
      ok: true,
      library: { presets: [], views: [copy, view], active: second, draft: null }
    })
  })

  it('erhält lesbare Einträge neben kaputten und setzt einen unbekannten aktiven Eintrag zurück', () => {
    writeFileSync(
      file,
      JSON.stringify({
        version: 1,
        presets: { [first]: preset, [third]: { ...preset, id: third, layout: oldLayout } },
        ['folder:' + north]: { active: third, views: { [second]: view, [third]: { ...view, id: 'ungueltig' } } }
      })
    )
    expect(createWorkspaceLibrary(data, log).read(north)).toEqual({
      ok: true,
      library: { presets: [preset], views: [view], active: null, draft: null }
    })
  })

  it('ersetzt nur den erwarteten Entwurf und entfernt ihn beim Speichern als Ansicht', () => {
    const library = createWorkspaceLibrary(data, log)
    library.change(north, { kind: 'open-draft', draft })
    const replacement = { ...draft, id: first, name: 'Neuer Entwurf' }
    expect(library.change(north, { kind: 'open-draft', draft: replacement })).toEqual({ ok: false, reason: 'conflict' })
    expect(library.change(north, { kind: 'open-draft', draft: replacement, previousId: third })).toEqual({ ok: true })
    expect(library.change(north, { kind: 'create-view', view, draftId: third })).toEqual({
      ok: false,
      reason: 'conflict'
    })
    expect(library.change(north, { kind: 'create-view', view, draftId: first })).toEqual({ ok: true })
    expect(library.change(north, { kind: 'update-draft', id: first, layout: geometry })).toEqual({
      ok: false,
      reason: 'not-found'
    })
    expect(library.read(north)).toEqual({
      ok: true,
      library: { presets: [], views: [view], active: second, draft: null }
    })
  })

  it('verwirft die ungespeicherte Ansicht; war sie aktiv, gilt die Arbeitsanordnung', () => {
    const library = createWorkspaceLibrary(data, log)
    library.change(north, { kind: 'open-draft', draft })
    expect(library.change(north, { kind: 'discard-draft', id: first })).toEqual({ ok: false, reason: 'not-found' })
    expect(library.change(north, { kind: 'discard-draft', id: third })).toEqual({ ok: true })
    expect(library.read(north)).toEqual({ ok: true, library: { presets: [], views: [], active: null, draft: null } })

    library.change(north, { kind: 'open-draft', draft })
    library.change(north, { kind: 'create-view', view, activate: false })
    library.change(north, { kind: 'activate', id: second })
    expect(library.change(north, { kind: 'discard-draft', id: third })).toEqual({ ok: true })
    expect(library.read(north)).toEqual({
      ok: true,
      library: { presets: [], views: [view], active: second, draft: null }
    })
  })

  it('meldet einen Schreibfehler und bewahrt die letzte gültige Fassung', () => {
    createWorkspaceLibrary(data, log).change(north, { kind: 'create-view', view })
    const before = readFileSync(file, 'utf8')
    const library = createWorkspaceLibrary(
      {
        ...data,
        update: () => {
          throw new Error('kein Schreibzugriff')
        }
      },
      log
    )
    expect(library.change(north, { kind: 'update-view', id: second, layout: geometry })).toEqual({
      ok: false,
      reason: 'io'
    })
    expect(readFileSync(file, 'utf8')).toBe(before)
    expect(log.error).toHaveBeenCalledOnce()
  })

  it('unterscheidet eine leere Bibliothek von einer kaputten Datei', () => {
    const library = createWorkspaceLibrary(data, log)
    expect(library.read(north)).toEqual({ ok: true, library: { presets: [], views: [], draft: null, active: null } })
    writeFileSync(file, '{')
    expect(library.read(north)).toEqual({ ok: false, reason: 'corrupt' })
    expect(readFileSync(file, 'utf8')).toBe('{')
  })

  it('meldet eine neuere Fassung und überschreibt sie nicht', () => {
    const newer = JSON.stringify({ version: 2, presets: [preset] })
    writeFileSync(file, newer)
    const library = createWorkspaceLibrary(data, log)
    expect(library.read(north)).toEqual({ ok: false, reason: 'unsupported-version' })
    expect(library.change(north, { kind: 'delete-preset', id: first })).toEqual({
      ok: false,
      reason: 'unsupported-version'
    })
    expect(readFileSync(file, 'utf8')).toBe(newer)
  })
})
