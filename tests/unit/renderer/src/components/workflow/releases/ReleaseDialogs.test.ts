/** Was alle Dialoge der Releases gemeinsam haben: Schließen gibt den Fokus an das Element zurück, von dem sie kamen. */
import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { releaseFile } from '@tests/unit/release-builders'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { openReleases } from './releases.testutil'

type Shown = Parameters<ReturnType<typeof useWorkflowDialogsStore>['show']>[0]

const fileName = '0.1.0.md'
const dialogs: Shown[] = [
  { kind: 'new-release' },
  { kind: 'save-releases' },
  { kind: 'new-release-ticket', fileName },
  { kind: 'add-criterion', fileName },
  { kind: 'release-notes', fileName },
  { kind: 'assign-follow-up', fileName },
  { kind: 'remove-follow-up', fileName, ticket: 'farm/01' },
  { kind: 'save-release', fileName },
  { kind: 'publish-release', fileName }
]

it.each(dialogs)('$kind schließt wie der Browser, statt nur zu verschwinden', async (dialog) => {
  const { wrapper } = await openReleases([releaseFile({ version: '0.1.0' })])
  const store = useWorkflowDialogsStore()
  store.show(dialog)
  await vi.dynamicImportSettled()
  await flushPromises()
  expect(wrapper.find('.workflow-dialog').exists()).toBe(true)
  const closed = vi.spyOn(HTMLDialogElement.prototype, 'close')
  store.close()
  await flushPromises()
  expect(closed).toHaveBeenCalledOnce()
  closed.mockRestore()
})
