/**
 * Die Abweichungen je Weg in `cli-calls.json` (cli-aufrufe/08): lesen mit Rückfall je Teil, ändern und zurücksetzen,
 * ohne `programs` (cli-aufrufe/07) anzufassen.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readCliCallFile } from '@src/shared/cli-calls/overrides'
import {
  pathsOf,
  readCliCallPaths,
  withEntry,
  withPaths,
  withoutProfile,
  withProfileEntry
} from '@src/shared/cli-calls/stored'

const FIXTURES = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe/cli-calls-json')
const fixture = (name: string) => JSON.parse(readFileSync(join(FIXTURES, name), 'utf8')) as unknown

describe('paths lesen (cli-aufrufe/08)', () => {
  it('ohne Datei oder ohne paths: keine Abweichung, nichts ungültig', () => {
    expect(readCliCallPaths(undefined)).toEqual({ paths: {}, invalid: [] })
    expect(readCliCallPaths({ programs: { codex: '/opt/codex' } })).toEqual({ paths: {}, invalid: [] })
  })

  it('paths in falscher Form gilt als leer, programs wirken weiter', () => {
    const content = fixture('paths-kaputt.json')
    expect(readCliCallPaths(content)).toEqual({ paths: {}, invalid: [{ reason: 'shape' }] })
    expect(readCliCallFile(content).programs).toEqual({ claude: '/usr/local/bin/claude' })
  })

  it('ein ungültiger Teil fällt weg, der Rest wirkt; unbekannte und feste Einträge wirken nicht', () => {
    const { paths, invalid } = readCliCallPaths(fixture('abweichungen.json'))
    expect(paths).toEqual({
      'claude.chat': {
        entries: { 'safe-mode': 'present', 'setting-sources': 'absent' },
        extra: ['--add-dir', '../docs'],
        env: [
          { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' },
          { name: 'API_KEY', value: 'geheim-geheim-geheim', secret: true }
        ]
      }
    })
    expect(invalid).toEqual([
      { path: 'claude.chat', part: 'entries', entry: 'print', reason: 'flag-locked' },
      { path: 'claude.chat', part: 'entries', entry: 'verschwunden', reason: 'unknown-entry' },
      { path: 'claude.chat', part: 'env', reason: 'flag-locked' },
      { path: 'claude.chat', part: 'env', reason: 'value-invalid' },
      { path: 'claude.turn', part: 'extra', reason: 'flag-locked' },
      { path: 'claude.unbekannt', reason: 'unknown-path' },
      { path: 'codex.chat', part: 'entries', entry: 'safe-mode', reason: 'shape' },
      { path: 'codex.chat', part: 'env', reason: 'shape' }
    ])
  })

  it('ein CLAUDE_CONFIG_DIR von vor den Konten bleibt erhalten (mehrere-konten/04)', () => {
    const env = [{ name: 'CLAUDE_CONFIG_DIR', value: '/alt' }]
    expect(readCliCallPaths({ paths: { 'claude.background': { env } } })).toEqual({
      paths: { 'claude.background': { env } },
      invalid: []
    })
  })

  it('kein Teil nennt einen Wert, nur Weg, Teil, Eintrag und Grund', () => {
    const { invalid } = readCliCallPaths(fixture('abweichungen.json'))
    expect(JSON.stringify(invalid)).not.toMatch(/127\.0\.0\.1|geheim|acceptEdits/)
  })

  it('ein Schalter bleibt Schalter, ein Text Text; entfernen geht immer', () => {
    const read = readCliCallPaths({
      paths: {
        'claude.chat': {
          entries: {
            'safe-mode': { value: 'ja' },
            'setting-sources': 'present',
            'no-chrome': 'absent',
            'disable-all-hooks': { value: 'false' }
          }
        }
      }
    })
    expect(read.paths).toEqual({
      'claude.chat': { entries: { 'no-chrome': 'absent', 'disable-all-hooks': { value: 'false' } } }
    })
    expect(read.invalid.map((item) => [item.entry, item.reason])).toEqual([
      ['safe-mode', 'value-invalid'],
      ['setting-sources', 'value-invalid']
    ])
  })
})

describe('Abweichungen der Profilabbildung lesen (cli-aufrufe/29)', () => {
  it('ein ungültiger Wert fällt weg, der Rest wirkt; read-only, Codex-RPC und der Modus auf --bg wirken nie', () => {
    const { paths, invalid } = readCliCallPaths(fixture('profile.json'))
    expect(paths).toEqual({
      'claude.chat': {
        entries: { 'safe-mode': 'present' },
        profiles: { workspace: { 'permission-mode': { value: 'dontAsk' } } }
      }
    })
    expect(invalid).toEqual([
      {
        path: 'claude.chat',
        part: 'profiles',
        profile: 'workspace',
        entry: 'disallowed-tools',
        reason: 'value-invalid'
      },
      { path: 'claude.chat', part: 'profiles', profile: 'workspace', entry: 'model', reason: 'unknown-entry' },
      { path: 'claude.chat', part: 'profiles', profile: 'read-only', entry: 'tools', reason: 'flag-locked' },
      { path: 'claude.chat', part: 'profiles', reason: 'unknown-profile' },
      { path: 'claude.chat', part: 'profiles', profile: 'full', reason: 'shape' },
      {
        path: 'claude.background',
        part: 'profiles',
        profile: 'approval',
        entry: 'permission-mode',
        reason: 'flag-locked'
      },
      {
        path: 'codex.chat',
        part: 'profiles',
        profile: 'workspace',
        entry: 'turn-sandbox-policy',
        reason: 'flag-locked'
      },
      { path: 'claude.turn', part: 'profiles', reason: 'shape' }
    ])
    expect(JSON.stringify(invalid)).not.toMatch(/dangerFullAccess|opus|admin|Bash/)
  })

  it('Schreiben an einem anderen Weg behält die Abweichungen der Abbildung', () => {
    const next = withPaths(fixture('profile.json'), () => ({ 'claude.turn': { extra: ['--add-dir', 'x'] } }))
    expect(readCliCallPaths(next).paths['claude.chat']?.profiles).toEqual({
      workspace: { 'permission-mode': { value: 'dontAsk' } }
    })
  })

  it('ändern und zurücksetzen je Wert und je Profil; ein leeres Profil fällt weg', () => {
    const set = withProfileEntry(undefined, 'workspace', 'tools', { value: 'Read' })
    expect(set.profiles).toEqual({ workspace: { tools: { value: 'Read' } } })
    const both = withProfileEntry(set, 'full', 'permission-mode', { value: 'acceptEdits' })
    const without = withProfileEntry(both, 'workspace', 'tools', undefined)
    expect(without.profiles).toEqual({ full: { 'permission-mode': { value: 'acceptEdits' } } })
    const next = withPaths({}, () => ({ 'claude.chat': withoutProfile(both, 'full') }))
    expect(next).toEqual({ paths: { 'claude.chat': { profiles: { workspace: { tools: { value: 'Read' } } } } } })
  })
})

describe('paths schreiben (cli-aufrufe/08)', () => {
  const content = { version: 1, programs: { codex: '/opt/codex' }, fremd: true }

  it('setzt einen Weg, ohne programs und Unbekanntes anzufassen', () => {
    const next = withPaths(content, () => ({ 'claude.chat': withEntry(undefined, 'safe-mode', 'present') }))
    expect(next).toEqual({ ...content, paths: { 'claude.chat': { entries: { 'safe-mode': 'present' } } } })
  })

  it('zurücksetzen nimmt den Weg weg; ohne Weg fehlt paths ganz', () => {
    const set = withPaths(content, () => ({ 'claude.chat': { extra: ['--add-dir', 'x'] } }))
    expect(withPaths(set, () => ({ 'claude.chat': undefined }))).toEqual(content)
    const entry = withPaths(content, () => ({ 'claude.chat': withEntry(undefined, 'safe-mode', 'present') }))
    expect(
      withPaths(entry, (paths) => ({ 'claude.chat': withEntry(paths['claude.chat'], 'safe-mode', undefined) }))
    ).toEqual(content)
  })

  it('was nicht wirkt, fällt beim nächsten Schreiben weg', () => {
    const next = withPaths(fixture('abweichungen.json'), () => ({ 'claude.turn': undefined }))
    expect(Object.keys(next['paths'] as object)).toEqual(['claude.chat'])
    expect(next['programs']).toEqual({ codex: 'C:\\Tools\\codex.exe' })
  })

  it('kennt die Wege je Anbieter', () => {
    expect(pathsOf('codex')).toEqual([
      'codex.chat',
      'codex.probe',
      'codex.terminal',
      'codex.quota',
      'codex.account',
      'codex.sign-in',
      'codex.turn'
    ])
    expect(pathsOf('claude')).toContain('claude.turn')
  })
})
