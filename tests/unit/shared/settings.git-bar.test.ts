import { describe, expect, it } from 'vitest'
import { readSettings } from '@src/shared/settings'

const FOLDER = '/projekte/demo'
const bar = (collapsed: unknown) => ({
  gitBar: { [FOLDER]: { open: true, width: null, firstParent: false, collapsed } }
})

describe('Einstellung gitBar: zugeklappte Abschnitte (git-integration/10)', () => {
  it('merkt „Stashes“ neben „Änderungen“ und „Verlauf“', () => {
    const { values, invalid } = readSettings(bar(['stashes', 'history']))
    expect(values.gitBar[FOLDER]?.collapsed).toEqual(['stashes', 'history'])
    expect(invalid).toEqual([])
  })

  it('ein unbekannter Abschnitt leert nur die Liste, Offen und Breite bleiben', () => {
    const { values } = readSettings(bar(['changes', 'branches']))
    expect(values.gitBar[FOLDER]).toEqual({ open: true, width: null, firstParent: false, collapsed: [] })
  })
})
