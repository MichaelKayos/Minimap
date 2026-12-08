import { describe, expect, it } from 'vitest'
import { defaultConfig, MAX_COLUMN_TITLE, MAX_COLUMNS, MAX_PROMPT_TEMPLATE, normalizeConfig } from '../../../../src/shared/workflow/config'

const titles = { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' }
const config = defaultConfig(titles, 'P', 'F', 'B')

describe('normalizeConfig: Spalten', () => {
  it('nimmt höchstens MAX_COLUMNS Spalten und kürzt lange Namen', () => {
    const many = Array.from({ length: MAX_COLUMNS + 3 }, (_, index) => ({ id: `c${index}`, title: 'x'.repeat(MAX_COLUMN_TITLE + 5), color: 'teal' }))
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
  const columns = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }]

  it('nimmt als geschlossene Spalte die gültige Angabe, sonst die der Vorgabe, sonst die letzte', () => {
    expect(normalizeConfig({ columns, mapping: { resolved: 'b' } }, config).mapping.resolved).toBe('b')
    expect(normalizeConfig({ columns: [...columns, { id: 'closed', title: 'Zu' }] }, config).mapping.resolved).toBe('closed')
    expect(normalizeConfig({ columns }, config).mapping.resolved).toBe('c')
  })

  it('lässt offene Zuordnungen nie auf die geschlossene Spalte zeigen', () => {
    const changed = normalizeConfig({ columns, mapping: { resolved: 'a', 'needs-info': 'a', claimed: 'b' }, fallback: 'a' }, config)
    expect(changed.fallback).toBe('b')
    expect(changed.mapping['needs-info']).toBe('b')
    expect(changed.mapping.claimed).toBe('b')
    expect(changed.mapping.resolved).toBe('a')
  })

  it('nimmt für fehlende Zuordnungen die der Vorgabe, wenn es die Spalte gibt, sonst die Auffangspalte', () => {
    const own = [{ id: 'inbox', title: 'I' }, { id: 'x', title: 'X' }, { id: 'y', title: 'Y' }]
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
    expect(normalizeConfig({ columns: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] }, config).sessionTarget).toBe('')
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
    const changed = normalizeConfig({ prompt: 3, featurePrompt: null, boardPrompt: [], ticketSession: 'nein', featureSession: 0 }, { ...config, ticketSession: false })
    expect(changed).toMatchObject({ prompt: 'P', featurePrompt: 'F', boardPrompt: 'B', ticketSession: false, featureSession: true })
    expect(normalizeConfig({ featureSession: false }, config).featureSession).toBe(false)
  })

  it('nimmt den Basisordner der Vorgabe, wenn die Angabe kein Text ist', () => {
    expect(normalizeConfig({ root: 5 }, config).root).toBe('.scratch')
    expect(normalizeConfig({ root: 'docs' }, config).root).toBe('docs')
  })
})
