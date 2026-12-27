/** Eine Meldung zuordnen und entfernen (releases/12): welche Änderung daraus wird und was sie in der Datei schreibt. */
import { describe, expect, it } from 'vitest'
import { followUpChange } from '@src/shared/releases/follow-ups'
import { readRelease } from '@src/shared/releases/read'
import { changedRelease } from '@src/shared/releases/write'
import { readFile, releaseFile } from '@tests/unit/release-builders'

const released = (followUps: string[]) =>
  releaseFile({ status: 'released', releaseDate: '2026-12-01', shipped: ['farm/01'], followUps })
const assign = { ticket: 'farm/02', action: 'assign' } as const
const remove = { ticket: 'farm/02', action: 'remove' } as const
const change = (followUps: string[]) => [{ fileName: '0.1.0.md', hash: 'h-0.1.0.md', fields: { followUps } }]

describe('followUpChange', () => {
  it('hängt das Ticket an; steht es schon da, gibt es keine Änderung', () => {
    expect(followUpChange(released(['farm/09']), assign)).toEqual(change(['farm/09', 'farm/02']))
    expect(followUpChange(released(['farm/02']), assign)).toEqual([])
  })

  it('entfernt jede Nennung; fehlt es, gibt es keine Änderung', () => {
    expect(followUpChange(released(['farm/02', 'farm/09', 'farm/02']), remove)).toEqual(change(['farm/09']))
    expect(followUpChange(released(['farm/09']), remove)).toEqual([])
  })

  it.each(['planned', 'in-progress', 'cancelled'] as const)('ändert nichts an einem Release „%s“', (status) => {
    expect(followUpChange(releaseFile({ status }), assign)).toEqual([])
    expect(followUpChange(releaseFile({ status, followUps: ['farm/02'] }), remove)).toEqual([])
  })

  it('ändert nichts an einer ungültigen Datei und ohne gelesenen Stand', () => {
    expect(followUpChange(readFile('0.1.0.md', 'version: "falsch"'), assign)).toEqual([])
    expect(followUpChange({ ...released([]), hash: null }, assign)).toEqual([])
  })

  it('schreibt am veröffentlichten Release nur `follow_ups`; jedes andere Zeichen bleibt (D9)', () => {
    const source = (list: string): string =>
      `---\nschema_version: 1\nversion: "0.1.0"\nstatus: "released"\nrelease_date: "2026-12-01"\nshipped:\n  - "farm/01"   # von Hand\nfollow_ups:\n${list}---\n\n# Hof\n`
    const before = source('  - "farm/09"\n')
    const file = { ...releaseFile(), read: readRelease('0.1.0.md', before) }
    const [next] = followUpChange(file, assign)
    expect(next && changedRelease(before, next)).toEqual({ text: source('  - "farm/09"\n  - "farm/02"\n') })
  })
})
