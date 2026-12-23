// Ticket 09: Der Rahmen beendet eine hängende Seite, nennt einen beendeten, abgestürzten oder entladenen Gast als
// Wort und holt ihn zurück: einen entladenen von selbst, sobald der Rahmen sichtbar ist, einen abgestürzten oder
// beendeten erst auf „Erneut laden“. Ticket 10, Kriterium 2: Die Dateien der Seite entscheidet der Nutzer im
// Rahmen; danach lädt die Seite mit ihrem Checkpoint neu.
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import InteractionFrame from '@src/renderer/src/components/interactions/InteractionFrame.vue'
import { interactionAccess } from '@src/shared/contract/interaction-access'
import { interactions } from '@src/shared/contract/interactions'
import type { FileAccessItem } from '@src/shared/interactions/file-access'
import type { FrameItem } from '@src/shared/interactions/frame'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'

const base: FrameItem = {
  interactionId: 'i1',
  version: 1,
  title: 'Navigation vergleichen',
  sessionId: sid('s1'),
  state: 'pending',
  question: { id: 'layout', options: [{ id: 'side', label: 'Seitenleiste' }] },
  shownHere: true,
  guestReady: true
}
const file: FileAccessItem = {
  id: 'liste',
  path: 'daten/liste.csv',
  purpose: 'Tabelle zeigen',
  decision: 'ask',
  target: 'ok'
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({ addEventListener: () => {}, removeEventListener: () => {} }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function mountFrame(item: FrameItem = base, files: FileAccessItem[] = []) {
  const api = createFakeApi()
  api.answer(interactions.open, () => ({ tabId: 'g1' }))
  api.answer(interactionAccess.files, () => files)
  return mountWithApp(InteractionFrame, { props: { item }, attach: true, api })
}

describe('Leben des Gastes im Rahmen', () => {
  it('„Seite beenden“ beendet die Seite dieses Fensters; danach steht „Seite beendet“ mit „Erneut laden“', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    await wrapper.get('[data-test="stop-page"]').trigger('click')
    expect(api.interactions.stopGuest).toHaveBeenCalledWith({ interactionId: 'i1' })
    await wrapper.setProps({ item: { ...base, guestEnded: 'stopped' } })
    await flushPromises()
    expect(wrapper.text()).toContain('Seite beendet')
    expect(wrapper.find('[data-test="stop-page"]').exists()).toBe(false)
    // Die Frage bleibt beantwortbar, ohne Seite.
    expect(wrapper.text()).toContain('Ablehnen')
    expect(api.interactions.open).toHaveBeenCalledTimes(1)
    await wrapper.get('[data-test="reopen"]').trigger('click')
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
  })

  it.each(['published', 'answered'] as const)(
    'eine hängende Seite im Zustand %s lässt sich ebenso beenden',
    async (state) => {
      const { wrapper, api } = mountFrame({ ...base, state })
      await flushPromises()
      await wrapper.get('[data-test="stop-page"]').trigger('click')
      expect(api.interactions.stopGuest).toHaveBeenCalledWith({ interactionId: 'i1' })
    }
  )

  it('nennt einen Absturz als Wort und lädt erst auf Wunsch neu', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    await wrapper.setProps({ item: { ...base, guestEnded: 'crashed' } })
    await flushPromises()
    expect(wrapper.get('.surface-notice').text()).toContain('Seite abgestürzt')
    expect(api.interactions.open).toHaveBeenCalledTimes(1)
  })

  it('holt einen entladenen Gast erst zurück, wenn der Rahmen wieder sichtbar ist', async () => {
    const { wrapper, api } = mountFrame()
    await flushPromises()
    await wrapper.setProps({ item: { ...base, guestEnded: 'unloaded' }, hidden: true })
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ hidden: false })
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
  })
})

describe('Dateien der Seite im Rahmen (Ticket 10)', () => {
  it('zeigt Pfad, Zweck und Stand als Wort und bietet Ablehnen, Einmal und Bis Widerruf', async () => {
    const { wrapper } = mountFrame(base, [file])
    await flushPromises()
    const row = wrapper.get('[data-test="file-liste"]')
    expect(row.text()).toContain('daten/liste.csv')
    expect(row.text()).toContain('Tabelle zeigen')
    expect(row.get('[role="status"]').text()).toBe('Nicht entschieden')
    expect(row.findAll('button').map((button) => button.text())).toEqual(['Ablehnen', 'Einmal', 'Bis Widerruf'])
  })

  /** Wie der Hauptprozess: Freigaben gelten bis zum Widerruf, eine einmalige verbraucht das nächste Öffnen. */
  function grants(api: ReturnType<typeof mountFrame>['api']) {
    let decision: FileAccessItem['decision'] = 'ask'
    let guests = 0
    api.answer(interactionAccess.files, () => [{ ...file, decision }])
    api.answer(interactionAccess.decideFile, ({ choice }) => {
      decision = choice === 'revoke' ? 'ask' : choice
      return [{ ...file, decision }]
    })
    api.answer(interactions.open, () => {
      if (decision === 'once') decision = 'ask'
      return { tabId: `g${++guests}` }
    })
  }

  it('eine Freigabe gilt für die gezeigte Fassung, danach lädt die Seite neu; Widerrufen nimmt sie zurück', async () => {
    const { wrapper, api } = mountFrame(base, [file])
    grants(api)
    await flushPromises()
    await wrapper.get('[data-test="file-interaction"]').trigger('click')
    await flushPromises()
    expect(api.interactionAccess.decideFile).toHaveBeenCalledWith({
      interactionId: 'i1',
      version: 1,
      fileId: 'liste',
      choice: 'interaction'
    })
    expect(api.interactions.stopGuest).toHaveBeenCalledWith({ interactionId: 'i1' })
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[data-test="file-liste"] [role="status"]').text()).toBe('Erlaubt bis Widerruf')
    await wrapper.get('[data-test="file-revoke"]').trigger('click')
    await flushPromises()
    expect(api.interactionAccess.decideFile).toHaveBeenLastCalledWith(expect.objectContaining({ choice: 'revoke' }))
    expect(wrapper.get('[data-test="file-liste"] [role="status"]').text()).toBe('Nicht entschieden')
  })

  it('liest die Dateien nach dem Neuladen neu: eine einmalige Freigabe ist danach verbraucht', async () => {
    const { wrapper, api } = mountFrame(base, [file])
    grants(api)
    await flushPromises()
    await wrapper.get('[data-test="file-once"]').trigger('click')
    await flushPromises()
    expect(api.interactions.open).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[data-test="file-liste"] [role="status"]').text()).toBe('Nicht entschieden')
  })

  it('sperrt die Entscheidung, solange ein anderes Fenster die Frage zeigt; eine Seite ohne Dateien zeigt nichts', async () => {
    const { wrapper } = mountFrame({ ...base, shownHere: false }, [file])
    await flushPromises()
    expect(wrapper.get('[data-test="file-once"]').attributes('disabled')).toBeDefined()
    const plain = mountFrame(base, [])
    await flushPromises()
    expect(plain.wrapper.find('.files').exists()).toBe(false)
  })
})
