import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import { configText, parsedJson, parseRepoConfig, repoConfigText } from '@src/shared/workflow/repo-config'
import { messagesFor } from '@src/shared/i18n'

const BOM = String.fromCharCode(0xfeff)
const defaults = defaultConfig(messagesFor('de').workflow.defaultColumns, 'p', 'f', 'b')

describe('parseRepoConfig', () => {
  it('liest eine Datei ohne version und mit BOM', () => {
    const parsed = parseRepoConfig(`${BOM}${JSON.stringify({ root: 'docs/t' })}`, defaults)
    expect(parsed).toMatchObject({ kind: 'ok', config: { root: 'docs/t' } })
  })
  it.each([
    ['kein JSON', 'x'],
    ['Liste', '[]'],
    ['null', 'null']
  ])('%s ist ungültig', (_, text) => {
    expect(parseRepoConfig(text, defaults)).toEqual({ kind: 'problem', problem: 'invalid' })
  })
  it('eine fremde version ist ein eigenes Problem', () => {
    expect(parseRepoConfig('{"version":99}', defaults)).toEqual({ kind: 'problem', problem: 'version' })
  })
})

describe('repoConfigText', () => {
  it('läuft durch parseRepoConfig zurück zur selben Konfiguration', () => {
    const parsed = parseRepoConfig(repoConfigText(defaults), defaults)
    expect(parsed.kind === 'ok' && repoConfigText(parsed.config)).toBe(repoConfigText(defaults))
  })
  it('behält unbekannte Schlüssel des bisherigen Textes', () => {
    const text = repoConfigText(defaults, false, '{"extra":{"a":1}}')
    expect(JSON.parse(text)).toMatchObject({ extra: { a: 1 } })
    expect(text.endsWith('\n')).toBe(true)
  })
  it('schreibt Voreinstellung und Ort der Worktrees nur, wenn sie vom Werk abweichen (worktree-management/05)', () => {
    expect(JSON.parse(repoConfigText(defaults))).not.toHaveProperty('worktreeDefault')
    expect(JSON.parse(repoConfigText(defaults))).not.toHaveProperty('worktreeLocation')
    const changed = { ...defaults, worktreeDefault: true, worktreeLocation: '../wt' }
    const parsed = parseRepoConfig(repoConfigText(changed), defaults)
    expect(parsed).toMatchObject({ kind: 'ok', config: { worktreeDefault: true, worktreeLocation: '../wt' } })
  })
  it('configText und parsedJson: kaputtes JSON gilt als kein bisheriger Stand', () => {
    expect(parsedJson('{')).toBeUndefined()
    expect(parsedJson(undefined)).toBeUndefined()
    expect(configText(defaults, true, undefined)).toBe(repoConfigText(defaults))
  })
})

describe('repoConfigText: Prioritätslisten (workflow-board/60)', () => {
  const ranked = {
    ...defaults,
    epics: [
      { id: 'welt', title: 'Welt', description: '', features: ['karte', 'dorf'] },
      { id: 'farm', title: 'Farm', description: 'Felder.', features: [] }
    ],
    looseFeatures: ['notizen', 'ideen']
  }

  it('schreibt features je Epic und looseFeatures und liest sie zurück', () => {
    const written = JSON.parse(repoConfigText(ranked)) as Record<string, unknown>
    expect(written['epics']).toEqual([
      { id: 'welt', title: 'Welt', features: ['karte', 'dorf'] },
      { id: 'farm', title: 'Farm', description: 'Felder.' }
    ])
    expect(written['looseFeatures']).toEqual(['notizen', 'ideen'])
    // `looseFeatures` steht direkt hinter `epics`.
    const keys = Object.keys(written)
    expect(keys.indexOf('looseFeatures')).toBe(keys.indexOf('epics') + 1)
    const parsed = parseRepoConfig(repoConfigText(ranked), defaults)
    expect(parsed).toMatchObject({ kind: 'ok', config: { epics: ranked.epics, looseFeatures: ranked.looseFeatures } })
  })

  it('lässt leere Listen weg', () => {
    expect(JSON.parse(repoConfigText(defaults))).not.toHaveProperty('looseFeatures')
  })

  it('behält fremde Schlüssel neben den Listen, und eine geleerte Liste kommt nicht zurück', () => {
    const previous = JSON.stringify({
      epics: [{ id: 'welt', title: 'Welt', features: ['alt'], farbe: 'grün' }],
      looseFeatures: ['alt'],
      fremd: true
    })
    const emptied = { ...ranked, epics: [{ ...ranked.epics[0]!, features: [] }], looseFeatures: [] }
    const written = JSON.parse(repoConfigText(emptied, true, previous)) as Record<string, unknown>
    expect(written['epics']).toEqual([{ id: 'welt', title: 'Welt', farbe: 'grün' }])
    expect(written).not.toHaveProperty('looseFeatures')
    expect(written['fremd']).toBe(true)
  })
})
