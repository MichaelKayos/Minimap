import { describe, expect, it } from 'vitest'
import {
  defaultConfig,
  MAX_COLUMN_TITLE,
  MAX_COLUMNS,
  MAX_EPIC_TITLE,
  MAX_PROMPT_TEMPLATE,
  normalizeConfig,
  withUnknownKeys
} from '@src/shared/workflow/config'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = defaultConfig(titles, 'P', 'F', 'B')

describe('normalizeConfig: kaputter Inhalt', () => {
  it('nimmt für alles, was kein Objekt ist, die Vorgabe', () => {
    for (const value of [undefined, null, 7, 'text', [], [1, 2]]) {
      expect(normalizeConfig(value, config)).toEqual(config)
    }
  })

  it('übernimmt Spalten mit falschen Feldtypen nur, soweit sie taugen', () => {
    const changed = normalizeConfig(
      {
        columns: [
          { id: 'a', title: 5, color: 'teal' },
          { id: 'b', title: 'B', color: 42 },
          { id: 7, title: 'Zahl als ID' },
          [],
          'text'
        ]
      },
      config
    )
    // Zwei brauchbare Spalten: Titel fällt auf die ID zurück, unbekannte Farbe auf `slate`.
    expect(changed.columns).toEqual([
      { id: 'a', title: 'a', color: 'teal' },
      { id: 'b', title: 'B', color: 'slate' }
    ])
  })

  it('übernimmt Epics mit falschen Feldtypen nur, soweit sie taugen', () => {
    const changed = normalizeConfig(
      { epics: [{ id: 'a', title: 'A', description: 5 }, { id: 'b', title: 6 }, null, 'x'] },
      config
    )
    expect(changed.epics).toEqual([{ id: 'a', title: 'A', description: '', features: [] }])
  })
})

describe('normalizeConfig: Spalten', () => {
  it('nimmt höchstens MAX_COLUMNS Spalten und kürzt lange Namen', () => {
    const many = Array.from({ length: MAX_COLUMNS + 3 }, (_, index) => ({
      id: `c${index}`,
      title: 'x'.repeat(MAX_COLUMN_TITLE + 5),
      color: 'teal'
    }))
    const changed = normalizeConfig({ columns: many }, config)
    expect(changed.columns).toHaveLength(MAX_COLUMNS)
    expect(changed.columns[0]!.title).toHaveLength(MAX_COLUMN_TITLE)
    expect(changed.columns.at(-1)!.id).toBe(`c${MAX_COLUMNS - 1}`)
  })

  it('übergeht leere Einträge und nimmt bei weniger als zwei Spalten die Vorgabe', () => {
    const changed = normalizeConfig({ columns: [null, { id: 'nur' }] }, config)
    expect(changed.columns).toEqual(config.columns)
    expect(changed.columns).not.toBe(config.columns)
    expect(changed.columns[0]).not.toBe(config.columns[0])
    expect(normalizeConfig({ columns: 'keine Liste' }, config).columns).toEqual(config.columns)
  })
})

describe('normalizeConfig: Zuordnung', () => {
  const columns = [
    { id: 'a', title: 'A' },
    { id: 'b', title: 'B' },
    { id: 'c', title: 'C' }
  ]

  it('nimmt als geschlossene Spalte die gültige Angabe, sonst die der Vorgabe, sonst die letzte', () => {
    expect(normalizeConfig({ columns, mapping: { resolved: 'b' } }, config).mapping.resolved).toBe('b')
    expect(normalizeConfig({ columns: [...columns, { id: 'closed', title: 'Zu' }] }, config).mapping.resolved).toBe(
      'closed'
    )
    expect(normalizeConfig({ columns }, config).mapping.resolved).toBe('c')
  })

  it('lässt offene Zuordnungen nie auf die geschlossene Spalte zeigen', () => {
    const changed = normalizeConfig(
      { columns, mapping: { resolved: 'a', 'needs-info': 'a', claimed: 'b' }, fallback: 'a' },
      config
    )
    expect(changed.fallback).toBe('b')
    expect(changed.mapping['needs-info']).toBe('b')
    expect(changed.mapping.claimed).toBe('b')
    expect(changed.mapping.resolved).toBe('a')
  })

  it('nimmt für fehlende Zuordnungen die der Vorgabe, wenn es die Spalte gibt, sonst die Auffangspalte', () => {
    const own = [
      { id: 'inbox', title: 'I' },
      { id: 'x', title: 'X' },
      { id: 'y', title: 'Y' }
    ]
    const changed = normalizeConfig({ columns: own, fallback: 'x' }, config)
    expect(changed.fallback).toBe('x')
    expect(changed.mapping['needs-triage']).toBe('inbox')
    expect(changed.mapping['ready-for-agent']).toBe('x')
    expect(changed.mapping.resolved).toBe('y')
  })

  it('nimmt die Auffangspalte der Vorgabe, wenn die Angabe fehlt', () => {
    expect(normalizeConfig({ mapping: 'kaputt' }, config).fallback).toBe('inbox')
  })
})

describe('normalizeConfig: Zielspalte der Session', () => {
  it('behält ein ausdrücklich leeres Ziel', () => {
    expect(normalizeConfig({ sessionTarget: '' }, config).sessionTarget).toBe('')
  })

  it('nimmt eine gültige offene Spalte', () => {
    expect(normalizeConfig({ sessionTarget: 'ready' }, config).sessionTarget).toBe('ready')
  })

  it('nimmt ohne Angabe die Vorgabe, wenn es die Spalte gibt und sie offen ist', () => {
    expect(normalizeConfig({}, config).sessionTarget).toBe('build')
    expect(
      normalizeConfig(
        {
          columns: [
            { id: 'a', title: 'A' },
            { id: 'b', title: 'B' }
          ]
        },
        config
      ).sessionTarget
    ).toBe('')
    expect(normalizeConfig({}, { ...config, sessionTarget: 'closed' }).sessionTarget).toBe('')
  })

  it('wird leer bei einer unbekannten Spalte', () => {
    expect(normalizeConfig({ sessionTarget: 'fehlt' }, config).sessionTarget).toBe('')
  })
})

describe('normalizeConfig: Vorlagen und Schalter', () => {
  it('kürzt lange Vorlagen und behält Leerraum in einer gültigen', () => {
    const long = 'x'.repeat(MAX_PROMPT_TEMPLATE + 10)
    const changed = normalizeConfig({ prompt: long, featurePrompt: ` ${long}`, boardPrompt: ' Eigene ' }, config)
    expect(changed.prompt).toHaveLength(MAX_PROMPT_TEMPLATE)
    expect(changed.featurePrompt).toHaveLength(MAX_PROMPT_TEMPLATE)
    expect(changed.featurePrompt.startsWith(' x')).toBe(true)
    expect(changed.boardPrompt).toBe(' Eigene ')
  })

  it('nimmt Vorgaben für Vorlagen und Schalter, die keine Texte oder Wahrheitswerte sind', () => {
    const changed = normalizeConfig(
      { prompt: 3, featurePrompt: null, boardPrompt: [], ticketSession: 'nein', featureSession: 0 },
      { ...config, ticketSession: false }
    )
    expect(changed).toMatchObject({
      prompt: 'P',
      featurePrompt: 'F',
      boardPrompt: 'B',
      ticketSession: false,
      featureSession: true
    })
    expect(normalizeConfig({ featureSession: false }, config).featureSession).toBe(false)
  })

  it('nimmt den Basisordner der Vorgabe, wenn die Angabe kein Text ist', () => {
    expect(normalizeConfig({ root: 5 }, config).root).toBe('.scratch')
    expect(normalizeConfig({ root: 'docs' }, config).root).toBe('docs')
  })
})

describe('normalizeConfig: Worktrees (worktree-management/05)', () => {
  it('ab Werk aus und ohne Ort', () => {
    expect(config).toMatchObject({ worktreeDefault: false, worktreeLocation: '' })
  })

  it('übernimmt Schalter und Ort ohne Leerzeichen am Rand, sonst die Vorgabe', () => {
    expect(normalizeConfig({ worktreeDefault: true, worktreeLocation: '  ../wt ' }, config)).toMatchObject({
      worktreeDefault: true,
      worktreeLocation: '../wt'
    })
    expect(normalizeConfig({ worktreeDefault: 'ja', worktreeLocation: 7 }, config)).toMatchObject({
      worktreeDefault: false,
      worktreeLocation: ''
    })
    expect(normalizeConfig({ worktreeLocation: 'x'.repeat(1_001) }, config).worktreeLocation).toBe('')
  })
})

describe('normalizeConfig: Epics (workflow-board/48)', () => {
  it('liest epics als Liste in ihrer Reihenfolge, die Beschreibung ist optional', () => {
    const epics = [
      { id: 'farm-und-wirtschaft', title: ' Farm und Wirtschaft ', description: 'Felder, Tiere, Handel.' },
      { id: 'welt_2', title: 'Welt' }
    ]
    expect(normalizeConfig({ epics }, config).epics).toEqual([
      { id: 'farm-und-wirtschaft', title: 'Farm und Wirtschaft', description: 'Felder, Tiere, Handel.', features: [] },
      { id: 'welt_2', title: 'Welt', description: '', features: [] }
    ])
    expect(config.epics).toEqual([])
  })

  it('lässt ungültige Einträge weg und behält die übrigen', () => {
    const epics = [
      { id: 'gut', title: 'Gut' },
      { id: 'Gross', title: 'ID mit Großbuchstaben' },
      { id: 'mit leerzeichen', title: 'ID mit Leerzeichen' },
      { id: '-vorn', title: 'ID beginnt mit Strich' },
      { id: 'x'.repeat(41), title: 'ID zu lang' },
      { id: 'y'.repeat(40), title: 'ID genau 40 Zeichen' },
      { id: 'gut', title: 'Doppelte ID' },
      { id: 'ohne-titel' },
      { id: 'leerer-titel', title: '   ' },
      { id: 'titel-zu-lang', title: 't'.repeat(MAX_EPIC_TITLE + 1) },
      { id: 'titel-genau', title: 't'.repeat(MAX_EPIC_TITLE) },
      { id: 42, title: 'Zahl' },
      null,
      'kein Objekt',
      { id: 'letztes', title: 'Letztes', description: 7 }
    ]
    expect(normalizeConfig({ epics }, config).epics.map(({ id }) => id)).toEqual([
      'gut',
      'y'.repeat(40),
      'titel-genau',
      'letztes'
    ])
    expect(normalizeConfig({ epics }, config).epics.at(-1)).toEqual({
      id: 'letztes',
      title: 'Letztes',
      description: '',
      features: []
    })
  })

  it('nimmt ohne Liste die Vorgabe, eine leere Liste bleibt leer', () => {
    const fallback = { ...config, epics: [{ id: 'a', title: 'A', description: '', features: [] }] }
    expect(normalizeConfig({ epics: 'keine Liste' }, fallback).epics).toEqual(fallback.epics)
    expect(normalizeConfig({}, fallback).epics).toEqual(fallback.epics)
    expect(normalizeConfig({ epics: [] }, fallback).epics).toEqual([])
  })
})

describe('normalizeConfig: Prioritätslisten (workflow-board/60)', () => {
  it('liest features je Epic und looseFeatures in ihrer Reihenfolge', () => {
    const read = normalizeConfig(
      { epics: [{ id: 'welt', title: 'Welt', features: ['karte', 'dorf'] }], looseFeatures: ['notizen', 'ideen'] },
      config
    )
    expect(read.epics[0]!.features).toEqual(['karte', 'dorf'])
    expect(read.looseFeatures).toEqual(['notizen', 'ideen'])
    expect(config.looseFeatures).toEqual([])
  })

  it('lässt ungültige und doppelte Einträge weg; eine kaputte Liste ist leer, das Epic bleibt', () => {
    const read = normalizeConfig(
      {
        epics: [
          { id: 'welt', title: 'Welt', features: ['karte', 5, '', 'karte', null, 'dorf'] },
          { id: 'farm', title: 'Farm', features: 'keine Liste' }
        ],
        looseFeatures: [{ id: 'x' }, 'ideen', 'ideen']
      },
      config
    )
    expect(read.epics.map(({ id, features }) => [id, features])).toEqual([
      ['welt', ['karte', 'dorf']],
      ['farm', []]
    ])
    expect(read.looseFeatures).toEqual(['ideen'])
  })

  it('nimmt ohne Liste looseFeatures die Vorgabe, eine leere Liste bleibt leer', () => {
    const fallback = { ...config, looseFeatures: ['a'] }
    expect(normalizeConfig({}, fallback).looseFeatures).toEqual(['a'])
    expect(normalizeConfig({ looseFeatures: 'a' }, fallback).looseFeatures).toEqual(['a'])
    expect(normalizeConfig({ looseFeatures: [] }, fallback).looseFeatures).toEqual([])
  })

  it('behält unbekannte Schlüssel eines Epics neben features, und features gilt als bekannt', () => {
    const previous = {
      epics: [{ id: 'welt', title: 'Welt', features: ['alt'], farbe: 'grün' }],
      looseFeatures: ['alt'],
      fremd: 1
    }
    const written = withUnknownKeys({ epics: [{ id: 'welt', title: 'Welt' }] }, previous)
    // Eine geleerte Liste kommt nicht aus dem bisherigen Stand zurück.
    expect(written).toEqual({ epics: [{ id: 'welt', title: 'Welt', farbe: 'grün' }], fremd: 1 })
  })
})

describe('withUnknownKeys: unbekannte Schlüssel bleiben (workflow-board/48)', () => {
  it('hängt unbekannte Schlüssel hinter die bekannten, in ihrer bisherigen Reihenfolge', () => {
    const previous = { zuerst: 1, root: 'alt', version: 1, epics: [], spaeter: { tief: true }, prompt: 'alt' }
    const written = withUnknownKeys({ version: 1, root: 'neu', columns: [] }, previous)
    expect(Object.keys(written)).toEqual(['version', 'root', 'columns', 'zuerst', 'spaeter'])
    expect(written).toMatchObject({ root: 'neu', zuerst: 1, spaeter: { tief: true } })
  })

  it('behält unbekannte Schlüssel in den Einträgen von epics, nach gleicher ID', () => {
    const previous = {
      epics: [
        { farbe: 'rot', id: 'a', title: 'Alt', reihenfolge: 3 },
        { id: 'weg', title: 'Gelöscht', extra: true },
        'kaputt'
      ]
    }
    const written = withUnknownKeys(
      {
        epics: [
          { id: 'a', title: 'Neu' },
          { id: 'b', title: 'B' }
        ]
      },
      previous
    )
    expect(written['epics']).toEqual([
      { id: 'a', title: 'Neu', farbe: 'rot', reihenfolge: 3 },
      { id: 'b', title: 'B' }
    ])
    expect(Object.keys((written['epics'] as object[])[0]!)).toEqual(['id', 'title', 'farbe', 'reihenfolge'])
  })

  it('übernimmt ohne bisherigen Stand nichts und legt __proto__ nur als gewöhnlichen Schlüssel an', () => {
    expect(withUnknownKeys({ root: 'a' }, undefined)).toEqual({ root: 'a' })
    expect(withUnknownKeys({ root: 'a' }, ['liste'])).toEqual({ root: 'a' })
    const written = withUnknownKeys({ root: 'a' }, JSON.parse('{"__proto__": {"boese": true}}'))
    expect(Object.getPrototypeOf(written)).toBe(Object.prototype)
    expect(Object.keys(written)).toEqual(['root', '__proto__'])
  })
})
