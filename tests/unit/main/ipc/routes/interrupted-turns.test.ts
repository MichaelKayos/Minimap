import { createConnectionScopes } from '@src/main/page/connection-scope'
import { fakePage } from '@tests/fakes/connection'
import { verifyInterruptedTurns } from '@src/main/ipc/routes/session-decision'
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { memoryAppData } from '@tests/fakes/app-data'
import { testSessionRegister } from '@tests/fakes/session-service'
const root = absolutePath('/a')
it('behält nach Übergabe eines Autopilot-Turns den Beleg bis zur Klärung', async () => {
  const file = storedFile(memoryAppData().appData, APP_FILES.sessionRegister)
  const open = () => testSessionRegister(file, { error: vi.fn() })
  const book = open()
  const input = {
    holder: 'core' as const,
    provider: 'claude',
    place: { environment: root, cwd: root },
    kind: 'native' as const,
    origin: { starter: 'autopilot' as const, starterRef: 'a', singleTurn: 'autopilot' as const }
  }
  expect(typeof book.commands.run(input)).toBe('function')
  book.commands.commit()
  const next = open()
  expect(next.commands.run(input)).toEqual({ reason: 'busy' })
  expect(next.read.snapshot().records[0]?.lifecycle).toBe('unclear')
  const page = fakePage(1)
  const { scopeOf } = createConnectionScopes(vi.fn())
  const verify = (yes: boolean) =>
    verifyInterruptedTurns(
      next,
      root,
      page,
      scopeOf,
      () => true,
      async () => yes
    )
  await verify(false)
  expect(next.commands.run(input)).toEqual({ reason: 'busy' })
  await verify(true)
  expect(next.read.snapshot().records[0]?.lifecycle).toBe('ended')
  expect(typeof next.commands.run(input)).toBe('function')
  next.shutdown()
  book.shutdown()
})
