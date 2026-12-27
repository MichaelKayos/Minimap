import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import WorkContextDerivations from '@src/renderer/src/components/work-contexts/WorkContextDerivations.vue'
import type { DerivationView } from '@src/shared/work-contexts/derivations'
import { mountWithApp } from '@tests/unit/mount'

// Reiter „Ableitungen“ eines Arbeitsstands (M15, Ticket 64; D36, D37).

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const locked: DerivationView = {
  id: '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f12',
  contextId: id,
  kind: 'summary',
  text: 'Zusammenfassung des Agenten',
  digest: '0123456789abcdef',
  origin: {
    sources: [{ contextId: id, revision: 2, sections: ['goal'], digest: '0123456789abcdef' }],
    creator: { kind: 'agent', session: 's1', agent: 'claude', account: 'konto' },
    recipient: { kind: 'agent', session: 's1', instance: 'claude', agent: 'claude', account: 'konto' },
    purpose: 'read',
    at: 1
  },
  created: 1,
  status: { state: 'locked', stale: false, cause: 'revoked' }
}

async function mount(items: DerivationView[]) {
  const { wrapper, api } = mountWithApp(WorkContextDerivations, {
    props: { id },
    api: {
      workContextDerivations: {
        list: () => Promise.resolve({ value: items }),
        overview: () => Promise.resolve({ value: locked }),
        redact: () => Promise.resolve({ value: { ...locked, kind: 'redacted' } })
      }
    }
  })
  mounted = wrapper
  await flushPromises()
  return { wrapper, api }
}

describe('Reiter Ableitungen (Ticket 64)', () => {
  it('zeigt Zustand und Herkunft als Wort und erstellt einen Überblick', async () => {
    const { wrapper, api } = await mount([locked])
    expect(wrapper.text()).toContain('Zusammenfassung')
    expect(wrapper.text()).toContain('Gesperrt · Freigabe widerrufen')
    expect(wrapper.text()).toContain('claude · Lesen · V2 · 1 Abschnitt')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Überblick erstellen')
      ?.trigger('click')
    expect(api.workContextDerivations.overview).toHaveBeenCalledWith({ id, purpose: 'read' })
  })

  it('redigiert einen Text als eigene Ableitung', async () => {
    const { wrapper, api } = await mount([locked])
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Redigieren')
      ?.trigger('click')
    await wrapper.find('textarea').setValue('Geprüfte Fassung')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'Redigiert sichern')
      ?.trigger('click')
    await flushPromises()
    expect(api.workContextDerivations.redact).toHaveBeenCalledWith({
      id,
      derivationId: locked.id,
      text: 'Geprüfte Fassung'
    })
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('nennt ohne Ableitungen den leeren Zustand', async () => {
    const { wrapper } = await mount([])
    expect(wrapper.text()).toContain('Keine Ableitungen')
  })
})
