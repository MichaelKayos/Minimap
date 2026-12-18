import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useComposerDraftsStore } from '@src/renderer/src/stores/composer-drafts'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useIncomingDraft } from '@src/renderer/src/composables/use-incoming-draft'
import StartPage from '@src/renderer/src/components/start/StartPage.vue'
import { de } from '@src/shared/i18n/de'

const project = { path: '/test', name: 'Test', openedAt: 1 }
const Receiver = defineComponent({
  setup() {
    useIncomingDraft(() => project.path)
    return () => h('main')
  }
})

describe('Auftrag aus der Startseite', () => {
  it('bewahrt den Auftrag bei abgebrochener Ordnerwahl und ohne letzte Projekte', async () => {
    const transferDraft = vi.fn(async () => 'cancelled' as const)
    const { wrapper } = mountWithApp(StartPage, {
      api: {
        environments: { recent: async () => [], transferDraft },
        sessions: { overviews: async () => ({}) }
      }
    })
    await flushPromises()
    await wrapper.get('textarea').setValue('Mein Auftrag')
    expect(wrapper.get('button.send').attributes('disabled')).toBeUndefined()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(transferDraft).toHaveBeenCalledExactlyOnceWith({ path: null, text: 'Mein Auftrag' })
    expect(wrapper.get('textarea').element.value).toBe('Mein Auftrag')
    wrapper.unmount()
  })

  it('übergibt nur das gewählte Projekt und bewahrt abgelehnte Aufträge je Projekt', async () => {
    const transferDraft = vi.fn(async () => 'busy' as const)
    const { wrapper } = mountWithApp(StartPage, {
      api: {
        environments: { recent: async () => [project, { ...project, path: '/zwei' }], transferDraft },
        sessions: { overviews: async () => ({}) }
      }
    })
    await flushPromises()
    await wrapper.get('textarea').setValue('Erster Auftrag')
    await wrapper.get('select').setValue(project.path)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(transferDraft).toHaveBeenCalledExactlyOnceWith({ path: project.path, text: 'Erster Auftrag' })
    expect(wrapper.text()).toContain(de.start.draftBusy)
    await wrapper.get('select').setValue('/zwei')
    expect(wrapper.get('textarea').element.value).toBe('')
    await wrapper.get('textarea').setValue('Zweiter Auftrag')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(transferDraft).toHaveBeenLastCalledWith({ path: '/zwei', text: 'Zweiter Auftrag', keepOpen: true })
    await wrapper.get('select').setValue(project.path)
    expect(wrapper.get('textarea').element.value).toBe('Erster Auftrag')
    wrapper.unmount()
  })

  it('übernimmt beim Laden und lässt einen weiteren Auftrag bei belegtem Entwurf auf der Startseite', async () => {
    const takeDraft = vi
      .fn()
      .mockResolvedValueOnce({ requestId: 1, text: 'Erster' })
      .mockResolvedValueOnce({ requestId: 2, text: 'Zweiter' })
    const answerDraft = vi.fn(async () => true)
    const { wrapper, api, pinia } = mountWithApp(Receiver, { api: { environments: { takeDraft, answerDraft } } })
    await flushPromises()
    expect(useViewStore(pinia).page).toBe('dashboard')
    expect(answerDraft).toHaveBeenCalledWith({ requestId: 1, accepted: true })
    api.emit('environments.draftAvailable', undefined)
    await flushPromises()
    expect(answerDraft).toHaveBeenCalledWith({ requestId: 2, accepted: false })
    expect(useComposerDraftsStore(pinia).read(project.path)).toBe('Erster')
    wrapper.unmount()
    api.emit('environments.draftAvailable', undefined)
    expect(takeDraft).toHaveBeenCalledTimes(2)
  })
})
