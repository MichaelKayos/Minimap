/** Einhängen des Dialogs „Neue Session“ für seine Tests (NewSessionDialog*.test.ts). */
import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { targets } from '@src/shared/provider-settings'
import { mountWithApp } from '@tests/unit/mount'
import type { FakeApiOverrides } from '@tests/unit/fake-api'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import NewSessionDialog from '@src/renderer/src/components/dialogs/NewSessionDialog.vue'

export const ticketPreset: DialogPreset = {
  name: 'Ticket 02',
  prompt: 'Bitte triagieren.',
  ticket: {
    path: '.scratch/alpha/issues/02-x.md',
    label: '#02',
    moveTo: { id: 'doing', title: 'In Arbeit' },
    defaultMove: true,
    alreadyLinked: true,
    phase: { action: 'Triagieren', explain: 'Die Session prüft das Ticket.' }
  }
}

export async function mountDialog(preset?: DialogPreset, api: FakeApiOverrides = {}, pinia = createPinia()) {
  const mounted = mountWithApp(NewSessionDialog, {
    props: { preset },
    pinia,
    attach: true,
    api: {
      ...api,
      ...(useSettingsStore(pinia).values.preferredSessionKind === 'native' && !api.providers
        ? {
            providers: {
              preferences: async () => ({
                value: {
                  primary: targets.chat,
                  folder: null,
                  last: null,
                  direct: false,
                  remember: false,
                  disabled: [],
                  file: null,
                  policy: null
                }
              })
            }
          }
        : {}),
      newSession: {
        form: () => Promise.resolve({ choices: { folder: '' } }),
        folders: () => Promise.resolve({ folders: ['src', 'docs'], truncated: false }),
        claudeDefaults: () => Promise.resolve({}),
        resetChoices: () => Promise.resolve(),
        worktreeForm: () => Promise.resolve({ unavailable: 'no-git', bases: [], dirty: false, short: 'x' }),
        ...api.newSession
      },
      app: { environment: () => Promise.resolve({ name: 'Projekt' }) as never, ...api.app }
    }
  })
  await flushPromises()
  return mounted
}

export type Mounted = Awaited<ReturnType<typeof mountDialog>>['wrapper']
export const startButton = (wrapper: Mounted) => wrapper.get('button.start')
