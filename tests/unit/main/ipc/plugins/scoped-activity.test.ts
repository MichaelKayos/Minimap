import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createActivityLedger } from '@src/shared/registration'
import { Scope } from '@src/main/lifecycle'
import { scopedActivity } from '@src/main/ipc/plugins/scoped-activity'

it('bindet den Besitzer, verweigert freie Pfade und beendet offene Quellen beim Abschalten', () => {
  const scope = new Scope({ error: vi.fn() })
  const ledger = createActivityLedger()
  const observe = scopedActivity('probe', scope, ledger.start)
  const root = absolutePath('/projekt')
  const source = { owner: 'fremd', kind: 'polling' as const, name: 'status', interval: 500 }
  expect(observe(root, { ...source, name: '/privat' })).toBeUndefined()
  const old = observe(root, source)
  old?.notify()
  old?.dispose()
  old?.dispose()
  old?.notify()
  const active = observe(root, source)
  expect(ledger.read(root)).toMatchObject([
    { source: { owner: 'probe' }, deliveries: 1, ended: expect.any(Number) },
    { deliveries: 0 }
  ])
  scope.dispose()
  active?.notify()
  expect(ledger.read(root)[1]).toMatchObject({ ended: expect.any(Number), deliveries: 0 })
  expect(observe(root, source)).toBeUndefined()
})
