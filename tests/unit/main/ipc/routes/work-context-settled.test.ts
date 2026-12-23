import { describe, expect, it, vi } from 'vitest'
import { workContextContinuations } from '@src/shared/contract/work-context-continuations'
import { workContextSources } from '@src/shared/contract/work-context-sources'
import { workContexts } from '@src/shared/contract/work-contexts'
import { announceSettled } from '@src/main/ipc/routes/work-context-settled'
import type { SettledChange } from '@src/main/work-contexts/sessions'

const id = '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01'
const page = () => ({ isClosed: () => false, send: vi.fn() })

describe('Abrechnung nach dem Versand an die Fenster (Tickets 58, 63, 70)', () => {
  it('meldet jedem Umgebungs-Fenster die Sessions, Quellen oder Übergabe und die Rechte der Stände', () => {
    let emit: (change: SettledChange) => void = () => undefined
    const dispose = vi.fn()
    const contexts = {
      onSettled: (listener: (change: SettledChange) => void) => {
        emit = listener
        return { dispose }
      }
    }
    const a = page(),
      b = page()
    const pages = [{ page: a }, { page: b }] as never
    const subscription = announceSettled(contexts, { environmentPages: () => pages })
    emit({ area: 'sources', session: 's1', contexts: [id] })
    for (const target of [a, b]) {
      expect(target.send).toHaveBeenCalledWith(workContextSources.changed.channel, {
        session: 's1',
        at: expect.any(Number)
      })
      expect(target.send).toHaveBeenCalledWith(workContexts.accessChanged.channel, { id, at: expect.any(Number) })
    }
    emit({ area: 'context', session: 's1', contexts: [id] })
    expect(a.send).toHaveBeenCalledWith(workContexts.sessionsChanged.channel, { at: expect.any(Number) })
    emit({ area: 'continuation', session: 'neu', contexts: [id] })
    expect(a.send).toHaveBeenCalledWith(workContextContinuations.changed.channel, {
      session: 'neu',
      at: expect.any(Number)
    })
    subscription.dispose()
    expect(dispose).toHaveBeenCalled()
  })
})
