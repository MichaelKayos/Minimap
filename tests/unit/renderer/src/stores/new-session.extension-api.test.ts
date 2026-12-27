import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import type { SessionTemplate } from '@src/shared/workflow/templates'

/** Start einer Session über die API v1 (erweiterungen/09, Q21): Das Fenster öffnet den Dialog „Neue Session“. */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

const template: SessionTemplate = {
  id: 'review',
  origin: 'repo',
  name: 'Review',
  description: '',
  entries: [],
  defaults: [],
  provider: 'claude',
  prompt: 'Prüfe den Stand.'
}

describe('Start über die API v1', () => {
  it('öffnet den Dialog mit Name, Prompt und Anbieter der Vorlage; gestartet wird erst vom Nutzer', () => {
    useNewSessionStore().follow()
    api.emit('extensionApi.startAsked', { template })
    expect(useDialogsStore().open).toEqual({
      kind: 'new-session',
      preset: { name: 'Review', prompt: 'Prüfe den Stand.', provider: 'claude' }
    })
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
})
