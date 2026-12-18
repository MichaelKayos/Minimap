import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ticket } from '@tests/unit/builders'
import { fakePage } from '@tests/fakes/connection'
import { config } from '../autopilot/start-ticket-world'
import { readCheckPlan } from '@src/shared/workflow/check-plan'
import { createBackgroundChecks } from '@src/main/workflow/background-checks'
import { permitted } from '@src/main/workflows/policy/ledger'

const root = absolutePath('/test')
const page = fakePage(2)
const head = 'a'.repeat(40)
const plan = readCheckPlan('standard · Dialog · workflow:dialog@v1')!
const build = ticket({
  stage: 'build',
  hash: 'v1',
  criteria: [
    { checked: true, label: 'Öffnen', plan },
    { checked: true, label: 'Schließen', plan }
  ]
})
const ready = { ...build, stage: 'verify', hash: 'v2' }
const original = { criteria: ['Öffnen', 'Schließen'], plans: [plan, plan] }

it('weist eine abgelaufene Freigabe am Stichtag ab', () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(100)
  try {
    const ledger = {
      environment: root,
      entries: [],
      secrets: [],
      grants: [{ file: 'test', keys: ['read'], expiresAt: 200 }]
    }
    expect(permitted(ledger, 'test', ['read'])).toBe(true)
    now.mockReturnValue(200)
    expect(permitted(ledger, 'test', ['read'])).toBe(false)
  } finally {
    now.mockRestore()
  }
})

it('startet nur beim Eintritt, fasst denselben Plan zusammen und lässt die Freigabe am Stichtag auslaufen', async () => {
  const expires = 200
  let now = 100
  const start = vi.fn(async () => (now < expires ? { runId: 'one' } : { reason: 'denied' as const }))
  const checks = createBackgroundChecks({ original: () => original, head: async () => head, start, changed: vi.fn() })
  const observe = (item = ready) => checks.observe(root, page, [item], config)
  await observe()
  expect(start).not.toHaveBeenCalled()
  await observe(build)
  const pending = observe()
  expect(checks.busy(root, ready.path)).toBe(true)
  await Promise.all([pending, observe()])
  expect(start).toHaveBeenCalledTimes(1)
  expect(checks.busy(root, ready.path)).toBe(false)
  now = expires
  await observe(build)
  await observe({ ...ready, hash: 'v3' })
  expect(checks.status(root)).toMatchObject([{ state: 'denied' }, { state: 'denied' }])
})
it('startet keinen nach der Vereinbarung ausgetauschten Plan und verwirft verspätete Meldungen', async () => {
  const start = vi.fn(async () => ({ reason: 'denied' as const }))
  const checks = createBackgroundChecks({ original: () => original, head: async () => head, start, changed: vi.fn() })
  const observe = (item = ready) => checks.observe(root, page, [item], config)
  await observe(build)
  const changed = readCheckPlan('standard · Dialog · workflow:dialog@v2')!
  await observe({ ...ready, criteria: [{ label: 'Öffnen', checked: true, plan: changed }] })
  expect(start).not.toHaveBeenCalled()
  await observe(build)
  await Promise.all([observe(), observe(build)])
  expect(checks.status(root)).toEqual([])
  expect(start).not.toHaveBeenCalled()
})

it('holt nach dem Commit den beim Eintritt noch offenen Stand einmal nach', async () => {
  const start = vi.fn(async () => ({ runId: 'one' }))
  let clean = false
  const checks = createBackgroundChecks({
    original: () => original,
    head: async () => (clean ? head : undefined),
    start,
    changed: vi.fn()
  })
  const observe = (item = ready) => checks.observe(root, page, [item], config)
  await observe(build)
  await observe()
  expect(start).not.toHaveBeenCalled()
  clean = true
  await Promise.all([checks.retry(root, page), observe(), checks.retry(root, page)])
  await checks.retry(root, page)
  expect(start).toHaveBeenCalledTimes(1)
  expect(checks.status(root)).toEqual([])
  await observe(build)
  clean = false
  await observe()
  await observe(build)
  clean = true
  await checks.retry(root, page)
  expect(start).toHaveBeenCalledTimes(1)
})

it('verliert die Commitmeldung während der ersten Statusabfrage nicht', async () => {
  const start = vi.fn(async () => ({ runId: 'one' }))
  const read = vi.fn(async (): Promise<string | undefined> => head).mockResolvedValueOnce(undefined)
  const checks = createBackgroundChecks({ original: () => original, head: read, start, changed: vi.fn() })
  await checks.observe(root, page, [build], config)
  await Promise.all([checks.observe(root, page, [ready], config), checks.retry(root, page)])
  expect(start).toHaveBeenCalledOnce()
})

it('sperrt während der Übergabe und gibt nach einem Widerruf der Freigabe frei, ohne zu wiederholen', async () => {
  let deny: (value: { reason: 'denied' }) => void = () => undefined
  const start = vi.fn(() => new Promise<{ reason: 'denied' }>((resolve) => (deny = resolve)))
  const checks = createBackgroundChecks({ original: () => original, head: async () => head, start, changed: vi.fn() })
  await checks.observe(root, page, [build], config)
  const entering = checks.observe(root, page, [ready], config)
  await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  expect(checks.busy(root, ready.path)).toBe(true)
  deny({ reason: 'denied' })
  await entering
  expect(checks.busy(root, ready.path)).toBe(false)
  expect(checks.status(root)).toMatchObject([{ state: 'denied' }, { state: 'denied' }])
  await checks.retry(root, page)
  expect(start).toHaveBeenCalledOnce()
})
