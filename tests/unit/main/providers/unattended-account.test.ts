/** Warum in einem Konto ohne Nutzer gerade nichts beginnt (mehrere-konten/08, 18): der erste Grund zählt. */
import { parse } from 'valibot'
import { expect, it, vi } from 'vitest'
import { createUnattendedAccount } from '@src/main/providers'
import { absolutePath } from '@src/shared/brands'
import type { AccountStop } from '@src/shared/cli-calls/types'
import type { AccountLimit } from '@src/shared/provider-quota'
import { instanceId } from '@src/shared/sessions/provider-target'

const root = absolutePath('/kunde')
const work = parse(instanceId, 'claude:arbeit')

function setup({ on = true, stop, limit }: { on?: boolean; stop?: AccountStop; limit?: AccountLimit } = {}) {
  const accountStop = vi.fn(() => (on ? undefined : ('account-off' as const)))
  const stopOf = vi.fn(async () => stop)
  const account = createUnattendedAccount({ defaultAccount: () => work, stopOf, limitOf: () => limit, accountStop })
  return { account, accountStop, stopOf }
}

it('lässt das Standardkonto zu, wenn nichts dagegen spricht', async () => {
  const { account, accountStop } = setup()
  expect(account.of(root)).toBe(work)
  expect(await account.hold(work, root)).toBeUndefined()
  expect(accountStop).toHaveBeenCalledExactlyOnceWith(root, work, undefined)
})

it('hält ohne lesbares Standardkonto an, ohne ein anderes zu fragen', async () => {
  const { account, stopOf } = setup()
  expect(await account.hold(undefined, root)).toEqual({ reason: 'account-missing' })
  expect(stopOf).not.toHaveBeenCalled()
})

it('nennt ein im Projekt ausgeschaltetes Konto vor seinem Zustand', async () => {
  const { account, stopOf } = setup({ on: false, stop: 'account-unreachable' })
  expect(account.stopIn(root, work)).toBe('account-off')
  expect(await account.hold(work, root)).toEqual({ reason: 'account-off' })
  expect(stopOf).not.toHaveBeenCalled()
})

it('nennt den Zustand vor dem Limit und beim Limit, ob das Ende offen ist', async () => {
  const until = 1_800_000_000_000
  const both = setup({ stop: 'account-duplicate', limit: { until } })
  expect(await both.account.hold(work, root)).toEqual({ reason: 'account-duplicate' })
  const timed = setup({ limit: { until } })
  expect(await timed.account.hold(work, root)).toEqual({ reason: 'rate-limited', open: false })
  const open = setup({ limit: {} })
  expect(await open.account.hold(work, root)).toEqual({ reason: 'rate-limited', open: true })
})
