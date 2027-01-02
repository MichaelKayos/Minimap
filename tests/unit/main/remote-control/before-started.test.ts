/** Der Anbieter hat den Auftrag erhalten, aber beim Absturz noch kein started gesendet. */
import { expect, it, vi } from 'vitest'
import { storedFile } from '@src/main/adapters/app-data/call-files'
import { APP_FILES } from '@src/main/ports/app-data'
import { startNative } from '@src/main/sessions'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { confirmedSession } from '@tests/fakes/session-service'
import { deferred } from '@tests/support/deferred'
import { root, shareable } from './computer'
import { register } from './interrupted-native'

for (const turn of ['erste', 'zweite']) {
  it.each(['vollständig', 'weg', 'unlesbar'])(
    `sperrt die ${turn} Nachricht vor started nach Neustart (Register %s)`,
    async (state) => {
      const data = nativeAppData()
      const file = storedFile(data, APP_FILES.sessionRegister)
      const before = register(file, 12)
      const first = shareable({ data, mode: 'complete', sessionRegister: before })
      const { sessionId, start } = await first.open()
      if (turn === 'zweite') expect(await start()).toHaveProperty('value')
      const chat = first.sessions.find(root, sessionId)
      if ('reason' in chat) throw Error(chat.reason)
      const received = deferred<void>()
      const reply = deferred<{ reason: 'busy' }>()
      vi.spyOn(first.provider, 'start').mockImplementationOnce(() => {
        received.resolve()
        return reply.promise
      })
      const options = { model: 'm', effort: null, profile: 'read-only' } as const
      const draft = { sessionId, commandId: 'pending', prompt: 'Weiter', options, references: [] }
      const pending = startNative(chat.value, draft, { current: () => true })
      await received.promise
      before.shutdown()
      try {
        const saved = state === 'weg' ? storedFile(nativeAppData(), APP_FILES.sessionRegister) : file
        if (state === 'unlesbar') vi.spyOn(saved, 'read').mockReturnValue({ ok: false, reason: 'io' })
        const next = register(saved, 20)
        const { sessions, provider } = shareable({ data, sessionRegister: next })
        const resume = vi.spyOn(provider, 'resume')
        const found = sessions.find(root, sessionId)
        if ('reason' in found) throw Error(found.reason)
        expect(await found.value.resume()).toEqual({ reason: 'busy' })
        expect(resume).not.toHaveBeenCalled()
        expect(next.read.get(sessionId)?.lifecycle).toBe('unclear')
        const decision = confirmedSession()
        const confirm = vi.spyOn(decision, 'confirm')
        const result = await found.value.resume(decision)
        if (state === 'unlesbar') {
          expect(result).toEqual({ reason: 'storage', register: true })
          expect(resume).not.toHaveBeenCalled()
        } else {
          expect(confirm).toHaveBeenCalledOnce()
          expect(result).toHaveProperty('value')
          expect(resume).toHaveBeenCalledOnce()
        }
      } finally {
        reply.resolve({ reason: 'busy' })
        await pending
      }
    }
  )
}
