// Gemerkte Sessions mit eigener Datei für `--mcp-config` (Studio-Werkzeug, minimap-interactions, Q96).
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { readSessionConfigs, withSessionConfig } from '@src/shared/sessions/session-configs'
import { sid } from '@tests/fakes/session-id'

const schema = v.object({ key: v.string() })

describe('Sessions mit eigener Datei', () => {
  it('liest nur gültige Einträge unter gültiger Session, die jüngsten bis zur Grenze', () => {
    const stored = { a: { key: 'eins' }, b: { key: 2 }, '': { key: 'leer' }, c: { key: 'drei' }, d: { key: 'vier' } }
    expect(readSessionConfigs(stored, schema, 3)).toEqual({ c: { key: 'drei' }, d: { key: 'vier' } })
    expect(readSessionConfigs(stored, schema, 10)).toEqual({
      a: { key: 'eins' },
      c: { key: 'drei' },
      d: { key: 'vier' }
    })
    expect(readSessionConfigs('kaputt', schema, 10)).toEqual({})
  })

  it('merkt eine Session als jüngste, ersetzt ihren alten Eintrag und hält die Grenze', () => {
    const now = { a: { key: '1' }, b: { key: '2' } }
    expect(withSessionConfig(now, sid('a'), { key: 'neu' }, 10)).toEqual({ b: { key: '2' }, a: { key: 'neu' } })
    expect(Object.keys(withSessionConfig(now, sid('c'), { key: '3' }, 2))).toEqual(['b', 'c'])
    expect(withSessionConfig(undefined, sid('c'), { key: '3' }, 2)).toEqual({ c: { key: '3' } })
  })
})
