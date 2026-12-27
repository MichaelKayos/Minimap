import { expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { testSessions } from '@tests/fakes/native-app-data'
import { fileApproval } from './native-session-setup'
import { defaultPolicy } from '@src/shared/sessions/log-policy'
function reopen(data: Awaited<ReturnType<typeof fileApproval>>['data']) {
  const next = testSessions(data, fakeNativeProvider(), fakeNativeFolders())
  const found = next.relations(root)
  next.dispose()
  if ('reason' in found) throw Error(found.reason)
  return found.value[0]!
}
const root = absolutePath('/a')
it.each([
  { enabled: true, verified: true, block: false, kept: true },
  { enabled: false, verified: true, block: false, kept: false },
  { enabled: true, verified: false, block: false, kept: false },
  { enabled: true, verified: true, block: true, kept: false }
])(
  'sichert nur geprüfte Blöcke mit aktiver Aufbewahrung ($enabled, $verified, $block)',
  async ({ enabled, verified, block, kept }) => {
    const { approve, data, registry, emit, run, request, readText } = await fileApproval()
    registry.retainRunLogs(
      () => enabled,
      () => ({ ...defaultPolicy(), global: block ? ['SRC\\*.TS'] : [] })
    )
    readText.mockResolvedValue({ text: 'unverändert\nalt\n', version: '1' })
    expect(await approve()).toEqual({ value: true })
    emit({
      ...run,
      kind: 'resolved',
      actionId: request.actionId,
      requestId: request.requestId,
      decision: 'approve',
      sequence: 5
    })
    readText.mockResolvedValue({ text: 'unverändert\ntoken=geheim\n', version: '2' })
    emit({
      ...run,
      kind: 'tool',
      sequence: 6,
      tool: {
        actionId: request.actionId,
        action: 'file',
        target: request.subject,
        status: 'completed',
        provenance: 'provider',
        diff: { base: null, coverage: verified ? 'complete' : 'partial', text: '@@ -2 +2 @@\n-alt\n+token=geheim' }
      }
    })
    emit({ ...run, kind: 'completed', sequence: 7 })
    const pending = registry.shutdown()
    expect(pending instanceof Promise).toBe(enabled)
    await pending
    expect(registry.shutdown()).toBeUndefined()
    registry.dispose()
    const restored = reopen(data)
    const saved = restored.verifiedDiffs
    expect(restored.omittedDiffs).toEqual(block ? [6] : undefined)
    if (kept)
      expect(saved).toMatchObject([
        { commandId: 'one', files: [{ path: 'src/a.ts', sequence: 6, patch: '@@ 2 @@\n- alt\n+ token=•••' }] }
      ])
    else expect(saved).toBeUndefined()
    expect(JSON.stringify([saved])).not.toMatch(/unverändert|geheim/)
  }
)
