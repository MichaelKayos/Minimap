// Katalog der Umgebungsvariablen (architecture/119, Q32): einmal am Start gelesen, ungültig gilt die Vorgabe mit einer
// Zeile im Protokoll, unbekanntes `MINIMAP_*` gibt eine Warnzeile, Geheimnisse stehen nie im Protokoll.
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import {
  ENV_CATALOG,
  ENV_HANDOFFS,
  envValue,
  readEnv,
  reportEnvNotes,
  TOOL_VARIABLES,
  type EnvEntry
} from '@src/shared/env-catalog'
import { MCP_PORT_VARIABLE, MCP_TOKEN_VARIABLE } from '@src/shared/mcp/endpoint'

/** Ein kleiner Katalog mit einem Geheimnis, dessen Schema streng ist. */
const catalog = {
  MINIMAP_PROBE_LEVEL: {
    schema: v.picklist(['leise', 'laut']),
    fallback: 'leise',
    kind: 'diagnostics',
    secret: false
  } satisfies EnvEntry<'leise' | 'laut', 'leise'>,
  MINIMAP_PROBE_TOKEN: {
    schema: v.pipe(v.string(), v.regex(/^[0-9a-f]{8}$/)),
    fallback: undefined,
    kind: 'test',
    secret: true
  } satisfies EnvEntry<string, undefined>
}

/** Alles, was im Protokoll steht, als ein Text. */
function logged(notes: Parameters<typeof reportEnvNotes>[1]) {
  const info = vi.fn()
  const warn = vi.fn()
  reportEnvNotes({ info, warn }, notes)
  return { info, warn, text: JSON.stringify([...info.mock.calls, ...warn.mock.calls]) }
}

describe('Katalog der Umgebungsvariablen', () => {
  it('liest gültige Werte und nimmt ohne Wert die Vorgabe, ohne Zeile', () => {
    const reading = readEnv({ MINIMAP_PROBE_LEVEL: 'laut' }, catalog)
    expect(reading.values).toEqual({ MINIMAP_PROBE_LEVEL: 'laut', MINIMAP_PROBE_TOKEN: undefined })
    expect(reading.notes).toEqual([])
  })

  it('nimmt einen leeren Wert wie keinen', () => {
    expect(readEnv({ MINIMAP_PROBE_LEVEL: '' }, catalog)).toEqual({
      values: { MINIMAP_PROBE_LEVEL: 'leise', MINIMAP_PROBE_TOKEN: undefined },
      notes: []
    })
  })

  it('fällt bei ungültigem Wert auf die Vorgabe und schreibt eine Zeile mit Name, Wert und Vorgabe', () => {
    const reading = readEnv({ MINIMAP_PROBE_LEVEL: 'brüllend' }, catalog)
    expect(reading.values.MINIMAP_PROBE_LEVEL).toBe('leise')
    const { info } = logged(reading.notes)
    expect(info.mock.calls).toEqual([
      ['env.invalid', { name: 'MINIMAP_PROBE_LEVEL', value: 'brüllend', fallback: 'leise' }]
    ])
  })

  it('schreibt den Wert eines ungültigen Geheimnisses nie ins Protokoll', () => {
    const reading = readEnv({ MINIMAP_PROBE_TOKEN: 'geheim-und-falsch' }, catalog)
    expect(reading.values.MINIMAP_PROBE_TOKEN).toBeUndefined()
    const { info, text } = logged(reading.notes)
    expect(info).toHaveBeenCalledWith('env.invalid', { name: 'MINIMAP_PROBE_TOKEN', fallback: undefined })
    expect(JSON.stringify(reading.notes)).not.toContain('geheim-und-falsch')
    expect(text).not.toContain('geheim-und-falsch')
  })

  it('gibt für unbekannte MINIMAP_*-Variablen eine Warnzeile mit den Namen, nie mit den Werten', () => {
    const reading = readEnv(
      {
        MINIMAP_TIPPFEHLER: 'wert-eins',
        MINIMAP_SECRET_API: 'geheim-zwei',
        MINIMAP_AUCH_FREMD: 'wert-drei',
        PATH: '/bin'
      },
      catalog
    )
    const { info, warn, text } = logged(reading.notes)
    // Die Stufe `warn` kam mit architecture/120.
    expect(warn.mock.calls).toEqual([['env.unknown', { names: ['MINIMAP_AUCH_FREMD', 'MINIMAP_TIPPFEHLER'] }]])
    expect(info).not.toHaveBeenCalled()
    for (const value of ['wert-eins', 'geheim-zwei', 'wert-drei']) expect(text).not.toContain(value)
  })

  it('kennt Übergaben an Kindprozesse und Variablen der Skripte und Testtreiber, ohne sie zu lesen', () => {
    const source = {
      MINIMAP_WORKTREE: 'feature-a',
      MINIMAP_STUDIO_TOKEN: 'geheimes-token',
      MINIMAP_SECRET_KEY: 'geheimer-schluessel',
      MINIMAP_E2E_ROOT: '/tmp/e2e',
      MINIMAP_LATENZ_LOG: '/tmp/latenz',
      MINIMAP_TEST_WORKERS: '1'
    }
    const reading = readEnv(source)
    expect(reading.notes).toEqual([])
    expect(Object.keys(reading.values)).toEqual(Object.keys(ENV_CATALOG))
  })

  it('schreibt den Studio-Token und MINIMAP_SECRET_* nie ins Protokoll', () => {
    const reading = readEnv({
      MINIMAP_STUDIO_TOKEN: 'token-1234',
      MINIMAP_SECRET_API: 'secret-5678',
      MINIMAP_LOG_LEVEL: 'laut',
      MINIMAP_UNBEKANNT: 'x'
    })
    const { text } = logged(reading.notes)
    expect(text).toContain('MINIMAP_LOG_LEVEL')
    expect(text).not.toContain('token-1234')
    expect(text).not.toContain('secret-5678')
  })

  it('liest die Variablen der App mit ihren Vorgaben', () => {
    expect(readEnv({}).values).toEqual({
      MINIMAP_LANGUAGE: undefined,
      MINIMAP_QUALIFICATION: undefined,
      MINIMAP_LOG_LEVEL: 'info',
      MINIMAP_E2E_HIDE_CONPTY: false,
      MINIMAP_E2E_BACKGROUND: false
    })
    expect(
      readEnv({
        MINIMAP_LANGUAGE: 'en',
        MINIMAP_QUALIFICATION: 'minimap-qualification-abc123',
        MINIMAP_LOG_LEVEL: 'debug',
        MINIMAP_E2E_HIDE_CONPTY: '1',
        MINIMAP_E2E_BACKGROUND: '1'
      })
    ).toEqual({
      values: {
        MINIMAP_LANGUAGE: 'en',
        MINIMAP_QUALIFICATION: 'minimap-qualification-abc123',
        MINIMAP_LOG_LEVEL: 'debug',
        MINIMAP_E2E_HIDE_CONPTY: true,
        MINIMAP_E2E_BACKGROUND: true
      },
      notes: []
    })
  })

  it('nimmt eine fremde Sprache wie keine, wie resolveLanguage bisher', () => {
    const reading = readEnv({ MINIMAP_LANGUAGE: 'fr' })
    expect(reading.values.MINIMAP_LANGUAGE).toBeUndefined()
    expect(reading.notes).toEqual([{ kind: 'invalid', name: 'MINIMAP_LANGUAGE', value: 'fr', fallback: undefined }])
  })

  it('liest einen einzelnen Eintrag, ohne Zeile', () => {
    expect(envValue({ MINIMAP_LANGUAGE: 'de' }, 'MINIMAP_LANGUAGE')).toBe('de')
    expect(envValue({ MINIMAP_LANGUAGE: 'fr' }, 'MINIMAP_LANGUAGE')).toBeUndefined()
    expect(envValue({}, 'MINIMAP_LOG_LEVEL')).toBe('info')
  })

  it('kürzt lange ungültige Werte im Protokoll', () => {
    const reading = readEnv({ MINIMAP_LOG_LEVEL: 'x'.repeat(500) })
    expect(reading.notes).toEqual([
      { kind: 'invalid', name: 'MINIMAP_LOG_LEVEL', value: 'x'.repeat(80), fallback: 'info' }
    ])
  })

  it('führt jeden Namen nur an einer Stelle und nur mit Präfix MINIMAP_', () => {
    const names = [...Object.keys(ENV_CATALOG), ...Object.keys(ENV_HANDOFFS), ...TOOL_VARIABLES]
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) expect(name).toMatch(/^MINIMAP_[A-Z0-9_]+$/)
  })

  it('markiert den Studio-Token und die Übergaben des Postfachs als Geheimnis', () => {
    expect(ENV_HANDOFFS.MINIMAP_STUDIO_TOKEN.secret).toBe(true)
    expect(ENV_HANDOFFS.MINIMAP_INBOX_TURN.secret).toBe(true)
    expect(ENV_HANDOFFS.MINIMAP_WORKTREE.secret).toBe(false)
    expect(ENV_HANDOFFS.MINIMAP_AGENT_TOKEN.secret).toBe(true)
    expect(ENV_HANDOFFS.MINIMAP_CLIENT_TOKEN.secret).toBe(true)
  })

  it('kennt die Übergaben des MCP-Endpunkts: das Token als Geheimnis, den Port nicht (security/12)', () => {
    const handoffs: Record<string, { secret: boolean }> = ENV_HANDOFFS
    expect(handoffs[MCP_TOKEN_VARIABLE]).toEqual({ secret: true })
    expect(handoffs[MCP_PORT_VARIABLE]).toEqual({ secret: false })
    expect(readEnv({ [MCP_TOKEN_VARIABLE]: 'mm_test', [MCP_PORT_VARIABLE]: '47615' }).notes).toEqual([])
  })
})
