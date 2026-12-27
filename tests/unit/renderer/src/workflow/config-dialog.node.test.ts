import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfig } from '@src/shared/workflow/model'
import {
  addColumnTo,
  arrivalOf,
  boardStateOf,
  canSaveConfig,
  checkedRoot,
  isRootError,
  mappingColumnsOf,
  openColumnsOf,
  shouldWrite,
  saveEffect,
  savedRoot,
  setColumnColor,
  setColumnTitle,
  setMappingOf,
  usedStagesOf
} from '@src/renderer/src/workflow/config-dialog'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = (): WorkflowConfig => defaultConfig(titles, 'a', 'b', 'c')
const ids = (c: WorkflowConfig): string[] => c.columns.map(({ id }) => id)

describe('Spalten', () => {
  it('nennt als benutzt die Spalten offener Tickets, jede einmal', () => {
    expect(
      usedStagesOf([
        { status: 'ready-for-agent', stage: 'ready' },
        { status: 'claimed', stage: 'ready' },
        { status: 'resolved', stage: 'closed' },
        { status: 'needs-triage', stage: '' }
      ])
    ).toEqual(['ready'])
  })

  it('lässt die geschlossene Spalte aus den offenen weg', () => {
    expect(openColumnsOf(config()).map(({ id }) => id)).toEqual(['inbox', 'clarify', 'ready', 'build', 'verify'])
    expect(openColumnsOf(undefined)).toEqual([])
  })

  it('bietet nur „erledigt“ auch die geschlossene Spalte an', () => {
    expect(mappingColumnsOf(config(), 'resolved').map(({ id }) => id)).toEqual(ids(config()))
    expect(mappingColumnsOf(config(), 'ready-for-agent').map(({ id }) => id)).toEqual([
      'inbox',
      'clarify',
      'ready',
      'build',
      'verify'
    ])
    expect(mappingColumnsOf(undefined, 'resolved')).toEqual([])
  })

  it('benennt eine Spalte um, ohne die anderen zu ändern', () => {
    const next = setColumnTitle(config(), 'ready', 'Startklar')
    expect(next.columns.map(({ title }) => title)).toEqual([
      'Eingang',
      'Klären',
      'Startklar',
      'Bauen',
      'Nachprüfen',
      'Geschlossen'
    ])
  })

  it('färbt nur mit bekanntem Ton', () => {
    const start = config()
    expect(setColumnColor(start, 'ready', 'teal').columns.find(({ id }) => id === 'ready')!.color).toBe('teal')
    expect(setColumnColor(start, 'ready', 'pink' as never)).toBe(start)
  })

  it('fügt eine neue Spalte vor der geschlossenen ein, wenn sie die letzte ist', () => {
    const next = addColumnTo(config(), [], 'Neue Spalte')
    expect(ids(next)).toEqual(['inbox', 'clarify', 'ready', 'build', 'verify', 'stage-1', 'closed'])
    expect(next.columns.at(-2)).toEqual({ id: 'stage-1', title: 'Neue Spalte', color: 'slate' })
  })

  it('hängt sie ans Ende, wenn die geschlossene nicht die letzte ist', () => {
    const start = config()
    const moved: WorkflowConfig = { ...start, columns: [start.columns.at(-1)!, ...start.columns.slice(0, -1)] }
    expect(ids(addColumnTo(moved, [], 'N')).at(-1)).toBe('stage-1')
  })

  it('vermeidet IDs, die schon Spalte oder Stufe eines Tickets sind', () => {
    const next = addColumnTo(addColumnTo(config(), ['stage-2'], 'A'), ['stage-2'], 'B')
    expect(ids(next)).toEqual(expect.arrayContaining(['stage-1', 'stage-3']))
  })
})

describe('Zuordnung', () => {
  it('ordnet einen Status einer Spalte zu', () => {
    expect(setMappingOf(config(), 'needs-info', 'clarify').mapping['needs-info']).toBe('clarify')
  })

  it('ändert bei „erledigt“ die geschlossene Spalte', () => {
    const next = setMappingOf(config(), 'resolved', 'verify')
    expect(next.mapping.resolved).toBe('verify')
  })
})

describe('Basisordner', () => {
  it('nennt einen ungültigen Pfad `invalid`, ohne zu fragen', async () => {
    let asked = false
    const check = () => {
      asked = true
      return Promise.resolve(undefined)
    }
    for (const root of ['', '/abs', 'C:/x', '../x', 'a/../b']) expect(checkedRoot(root, check)).toBe('invalid')
    expect(asked).toBe(false)
  })

  it('fragt mit dem bereinigten Pfad und gibt das Ergebnis weiter', async () => {
    const asked: string[] = []
    const check = (relative: string) => {
      asked.push(relative)
      return Promise.resolve('missing' as const)
    }
    expect(await checkedRoot(' .\\docs\\features/ ', check)).toBe('missing')
    expect(asked).toEqual(['docs/features'])
    expect(await checkedRoot('.scratch', () => Promise.resolve(undefined))).toBeUndefined()
  })

  it('nennt einen Fehler der Prüfung `unreadable`', async () => {
    expect(await checkedRoot('.scratch', () => Promise.reject(new Error('x')))).toBe('unreadable')
  })

  it('speichert den bereinigten Pfad, sonst den getippten', () => {
    expect(savedRoot(' ./docs\\features/ ')).toBe('docs/features')
    expect(savedRoot('/abs')).toBe('/abs')
  })

  it('zählt nur Fehler außer „gibt es nicht“', () => {
    expect([undefined, 'missing'].map((p) => isRootError(p as never))).toEqual([false, false])
    expect((['invalid', 'outside', 'not-folder', 'unreadable'] as const).map(isRootError)).toEqual([
      true,
      true,
      true,
      true
    ])
  })
})

describe('Speichern', () => {
  it('geht erst mit geprüftem, tauglichem Ordner und benannten Spalten', () => {
    const draft = config()
    expect(canSaveConfig(draft, true, undefined)).toBe(true)
    expect(canSaveConfig(draft, true, 'missing')).toBe(true)
    expect(canSaveConfig(draft, false, undefined)).toBe(false)
    expect(canSaveConfig(draft, true, 'invalid')).toBe(false)
    expect(canSaveConfig(undefined, true, undefined)).toBe(false)
    expect(canSaveConfig(setColumnTitle(draft, 'ready', '  '), true, undefined)).toBe(false)
  })

  it('schreibt nur einen geänderten, gültigen Entwurf ohne offene Wahl (app-rahmen/90)', () => {
    const base = config()
    const draft = setColumnTitle(base, 'ready', 'Fertig')
    const state = { draft, base, conflict: false, rootChecked: true, problem: undefined, leaving: false }
    expect(shouldWrite(state)).toBe(true)
    expect(shouldWrite({ ...state, draft: base })).toBe(false)
    expect(shouldWrite({ ...state, conflict: true })).toBe(false)
    expect(shouldWrite({ ...state, conflict: true, leaving: true })).toBe(false)
    expect(shouldWrite({ ...state, problem: 'invalid' })).toBe(false)
    expect(shouldWrite({ ...state, draft: setColumnTitle(base, 'ready', ' ') })).toBe(false)
  })

  it('beim Verlassen hält ein noch ungeprüfter Ordner nicht auf, ein altes Ergebnis zählt dann nicht', () => {
    const base = config()
    const draft = { ...base, root: 'docs' }
    const state = { draft, base, conflict: false, rootChecked: false, problem: 'invalid' as const, leaving: false }
    expect(shouldWrite(state)).toBe(false)
    expect(shouldWrite({ ...state, leaving: true })).toBe(true)
  })

  it('das Zustandswort: erst der Fehler, dann „Nicht gespeichert“ bei einem aufgehaltenen Entwurf, sonst keins', () => {
    const words = { notSaved: 'Nicht gespeichert', saveFailed: (error: string) => `Nicht gespeichert: ${error}` }
    const unnamed = setColumnTitle(config(), 'ready', '')
    const state = { failure: undefined, dirty: true, draft: unnamed, rootChecked: true, problem: undefined }
    expect(boardStateOf({ ...state, failure: 'voll' }, words)).toEqual({
      word: 'Nicht gespeichert: voll',
      failed: true
    })
    expect(boardStateOf(state, words)).toEqual({ word: 'Nicht gespeichert', failed: false })
    expect(boardStateOf({ ...state, draft: config(), problem: 'invalid' }, words)?.word).toBe('Nicht gespeichert')
    // Während der Prüfung des Ordners schweigt es, sonst flackert es.
    expect(boardStateOf({ ...state, rootChecked: false }, words)).toBeUndefined()
    expect(boardStateOf({ ...state, dirty: false }, words)).toBeUndefined()
    expect(boardStateOf({ ...state, draft: config() }, words)).toBeUndefined()
  })

  it('ordnet das Ergebnis zu', () => {
    expect(saveEffect({ kind: 'saved' })).toEqual({ kind: 'saved' })
    expect(saveEffect({ kind: 'invalid', problem: 'outside' })).toEqual({ kind: 'rootProblem', problem: 'outside' })
    expect(saveEffect({ kind: 'changed', message: 'x' })).toEqual({ kind: 'conflict' })
    expect(saveEffect({ kind: 'failed', message: 'kaputt' })).toEqual({ kind: 'failure', message: 'kaputt' })
  })
})

describe('arrivalOf: ein neuer Stand, während der Abschnitt zu sehen ist', () => {
  const before = config()
  const changed: WorkflowConfig = { ...before, fallback: 'clarify' }

  it('übergeht denselben Stand und einen fehlenden', () => {
    expect(arrivalOf(before, before, true)).toBe('ignore')
    expect(arrivalOf(undefined, before, false)).toBe('ignore')
  })

  it('wechselt bei gleichem Inhalt nur den Stand', () => {
    expect(arrivalOf(structuredClone(before), before, true)).toBe('rebase')
    expect(arrivalOf(structuredClone(before), before, false)).toBe('rebase')
  })

  it('lädt einen unveränderten Entwurf still neu', () => {
    expect(arrivalOf(changed, before, false)).toBe('reload')
  })

  it('fragt bei einem geänderten Entwurf', () => {
    expect(arrivalOf(changed, before, true)).toBe('conflict')
  })

  it('während des eigenen Schreibens wechselt nur der Stand: kein Konflikt mit sich selbst (app-rahmen/90)', () => {
    expect(arrivalOf(changed, before, true, true)).toBe('rebase')
  })
})
