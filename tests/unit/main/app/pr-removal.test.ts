import { describe, it, expect } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { branchNeeded, mainCheckout, recordsAtRisk } from '@src/main/app/pr-removal'

describe('Schutz vor dem Entfernen einer Arbeitskopie', () => {
  it('bewahrt Quelle und Basis offener PRs, aber nicht die bereits abgeschlossener PRs', () => {
    const pr = { branch: 'ticket', base: 'basis', merged: false, closed: false }
    expect(branchNeeded([pr], 'ticket')).toBe(true)
    expect(branchNeeded([pr], 'basis')).toBe(true)
    expect(branchNeeded([pr], null)).toBe(false)
    expect(branchNeeded([{ ...pr, closed: true }], 'basis')).toBe(false)
    expect(branchNeeded([{ ...pr, merged: true }], 'ticket')).toBe(false)
  })
  it('erkennt die Hauptkopie am gebundenen Checkout und der ältesten Zuordnung des jeweiligen Stands', () => {
    const first = { contextId: 'a', here: true, status: 'present' as const, created: 1 }
    expect(mainCheckout([first])).toBe(true)
    expect(
      mainCheckout([
        { ...first, here: false },
        { ...first, created: 2 }
      ])
    ).toBe(false)
    expect(
      mainCheckout([
        { ...first, here: false },
        { ...first, contextId: 'b', created: 2 }
      ])
    ).toBe(true)
    expect(mainCheckout([{ ...first, here: false }, first])).toBe(true)
    expect(mainCheckout([{ ...first, status: 'replaced' }])).toBe(false)
  })
  it('bewahrt einen lokal abweichenden oder nur im Worktree vorhandenen Record', async () => {
    const root = absolutePath('/repo'),
      folder = absolutePath('/tree')
    const listing = async () => [{ name: 'pr-1.md', kind: 'file' as const }]
    for (const copy of ['gleich', 'anders', undefined]) {
      const atRisk = await recordsAtRisk(
        {
          list: listing,
          readText: async (path) => {
            const text = path === root ? copy : 'gleich'
            return text ? { text, version: '1' } : { reason: 'missing' }
          }
        },
        root,
        folder
      )
      expect(atRisk).toBe(copy !== 'gleich')
    }
  })
  it('unterscheidet fehlenden PR-Ordner und verweigerten Zugriff', async () => {
    for (const reason of ['missing', 'failed'] as const) {
      const atRisk = await recordsAtRisk(
        { list: async () => ({ reason }), readText: async () => ({ reason: 'failed' }) },
        absolutePath('/repo'),
        absolutePath('/tree')
      )
      expect(atRisk).toBe(reason !== 'missing')
    }
  })
})
