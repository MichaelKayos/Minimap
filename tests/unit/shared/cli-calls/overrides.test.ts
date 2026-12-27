import { describe, expect, it } from 'vitest'
import { plainOutput, programRelease, readCliCallFile, withProgram } from '@src/shared/cli-calls/overrides'

describe('cli-calls.json: gewählte Programme (cli-aufrufe/07)', () => {
  it('ohne Datei und ohne programs: automatisch, nichts ungültig', () => {
    expect(readCliCallFile(undefined)).toEqual({ programs: {}, invalid: [] })
    expect(readCliCallFile({ paths: {} })).toEqual({ programs: {}, invalid: [] })
  })

  it('liest jeden Pfad für sich; ein ungültiger fällt weg, der Rest bleibt', () => {
    const read = readCliCallFile({
      programs: { codex: 'C:\\Tools\\codex.exe', claude: 'relativ/claude', gemini: '/x/agy', antigravity: '/opt/agy' }
    })
    expect(read.programs).toEqual({ codex: 'C:\\Tools\\codex.exe', antigravity: '/opt/agy' })
    expect(read.invalid).toEqual([{ provider: 'claude', reason: 'shape' }, { reason: 'unknown-program' }])
  })

  it('programs in falscher Form gilt als leer und steht als ungültig da', () => {
    expect(readCliCallFile({ programs: ['codex'] })).toEqual({ programs: {}, invalid: [{ reason: 'shape' }] })
  })

  it('setzt und entfernt einen Pfad, ohne andere Teile der Datei anzufassen', () => {
    const content = { paths: { 'claude.chat': { extra: ['--x'] } }, programs: { claude: '/usr/bin/claude' } }
    const chosen = withProgram(content, 'codex', '/opt/codex')
    expect(chosen).toEqual({ ...content, programs: { claude: '/usr/bin/claude', codex: '/opt/codex' } })
    expect(withProgram(chosen, 'codex', undefined)).toEqual(content)
    expect(withProgram(withProgram(undefined, 'claude', '/a/claude'), 'claude', undefined)).toEqual({})
  })
})

describe('Version eines gewählten Programms', () => {
  const programVersion = (...args: Parameters<typeof programRelease>) => {
    const release = programRelease(...args)
    return release?.supported ? release.version : undefined
  }

  it('Claude: nur mit Namen in der Ausgabe', () => {
    expect(programVersion('claude', '2.1.346 (Claude Code)\n')).toBe('2.1.346')
    expect(programVersion('claude', 'v22.1.0\n')).toBeUndefined()
  })

  it('Codex: ab 0.175, ältere und fremde Ausgaben sind unpassend', () => {
    expect(programVersion('codex', 'codex-cli 0.175.0\n')).toBe('0.175.0')
    expect(programVersion('codex', 'codex-cli 1.2.0')).toBe('1.2.0')
    expect(programVersion('codex', 'codex-cli 0.174.9')).toBeUndefined()
    expect(programRelease('codex', 'codex-cli 0.174.9')).toEqual({ version: '0.174.9', supported: false })
    expect(programVersion('codex', '2.1.346 (Claude Code)')).toBeUndefined()
  })

  it('agy: eine Versionsnummer als erstes Wort', () => {
    expect(programVersion('antigravity', '1.4.2\n')).toBe('1.4.2')
    expect(programVersion('antigravity', '\u001b[2K\r⠋ Lade…\r\u001b[0m 1.5.30 \n')).toBe('1.5.30')
    expect(programVersion('antigravity', 'agy 1.4.2')).toBe('1.4.2')
    expect(programVersion('antigravity', 'usage: something')).toBeUndefined()
  })

  it('ein Zeilenende von Windows ist kein Zwischenstand eines Spinners (cli-aufrufe/49)', () => {
    expect(plainOutput('Usage: agy\r\n  --model\r\n')).toBe('Usage: agy\n  --model')
    expect(programVersion('antigravity', '1.4.2\r\n')).toBe('1.4.2')
  })
})
