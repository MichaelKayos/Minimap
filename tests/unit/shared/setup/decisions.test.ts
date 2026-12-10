import { describe, expect, it } from 'vitest'
import { firstFeatureFiles, planItems, resolveTemplates, wantedRoot } from '@src/shared/setup/decisions'
import { SECTION_START } from '@src/shared/setup/model'
import { firstFeature } from '@src/shared/setup/templates'
import { entryPath } from '@src/shared/brands'

const BOM = String.fromCharCode(0xfeff)

describe('resolveTemplates', () => {
  it('eine Benutzervorlage gilt statt der eingebauten, ohne BOM und mit Zeilenende', () => {
    const resolved = resolveTemplates({ glossary: `${BOM}Mein {{project}}` }, 'de', 'proj', '.scratch')
    expect(resolved.glossary).toMatchObject({ source: 'user' })
    expect(resolved.glossary.text.startsWith('Mein')).toBe(true)
    expect(resolved.glossary.text.endsWith('\n')).toBe(true)
    expect(resolved.domain.source).toBe('builtin')
  })
  it('der Abschnitt bekommt Kennzeichen, auch wenn die Benutzervorlage keine hat, und steckt in der Agenten-Datei', () => {
    const resolved = resolveTemplates({ 'agents-section': 'Nur Text' }, 'en', 'p', '.scratch')
    expect(resolved['agents-section'].text.startsWith(SECTION_START)).toBe(true)
    expect(resolved.agents.text).toContain('Nur Text')
  })
})

describe('firstFeatureFiles', () => {
  const folder = firstFeature.de.folder
  it('ein neuer Ordner bekommt das erste Feature', () => {
    expect(firstFeatureFiles(entryPath('.scratch'), 'new', 'de').map(([path]) => path)).toEqual([
      `.scratch/${folder}/spec.md`,
      `.scratch/${folder}/issues/${firstFeature.de.ticket}`
    ])
  })
  it('ein vorhandenes anderes Feature verhindert es, Verstecktes, Dateien und das eigene nicht', () => {
    expect(firstFeatureFiles(entryPath('.scratch'), [{ name: 'andere', kind: 'folder' }], 'de')).toEqual([])
    expect(firstFeatureFiles(entryPath('.scratch'), [{ name: 'l', kind: 'link' }], 'de')).toEqual([])
    expect(
      firstFeatureFiles(
        entryPath('.scratch'),
        [
          { name: '.git', kind: 'folder' },
          { name: 'x.md', kind: 'file' },
          { name: folder, kind: 'folder' }
        ],
        'de'
      )
    ).toHaveLength(2)
  })
  it('ein nicht lesbarer Ordner bekommt keines', () => {
    expect(firstFeatureFiles(entryPath('.scratch'), undefined, 'de')).toEqual([])
  })
})

describe('wantedRoot', () => {
  it('Reihenfolge: festgelegt, Wahl, Vorgabe', () => {
    expect(wantedRoot('fest', 'wahl')).toEqual({ root: 'fest' })
    expect(wantedRoot(undefined, 'wahl')).toEqual({ root: 'wahl' })
    expect(wantedRoot(undefined, undefined)).toEqual({ root: '.scratch' })
  })
  it('ein Pfad nach draußen oder leer ist ein Problem', () => {
    expect(wantedRoot(undefined, '../x')).toEqual({ problem: 'outside' })
    expect(wantedRoot(undefined, '  ')).toEqual({ problem: 'invalid' })
  })
})

describe('planItems', () => {
  it('Ordner, Vorlagen, workflow.json und setup.json am Ende', () => {
    const items = planItems({
      root: '.scratch',
      steps: [],
      folder: false,
      workflow: true,
      templates: [{ path: 't', action: 'create' }]
    })
    expect(items).toEqual([
      { path: '.scratch', kind: 'folder', action: 'create' },
      { path: 't', kind: 'template', action: 'create' },
      { path: '.minimap/workflow.json', kind: 'workflow', action: 'skip' },
      { path: '.minimap/setup.json', kind: 'record', action: 'create' }
    ])
  })
})
