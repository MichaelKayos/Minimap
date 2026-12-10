import { describe, expect, it } from 'vitest'
import { defaultConfig } from '../../../../src/shared/workflow/config'
import { configText, parsedJson, parseRepoConfig, repoConfigText } from '../../../../src/shared/workflow/repo-config'
import { messagesFor } from '../../../../src/shared/i18n'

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
