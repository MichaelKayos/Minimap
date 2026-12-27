import { flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { useAgentMarksStore } from '@src/renderer/src/stores/agent-marks'
import { mountExplorer, ROOT, row, useExplorerDom } from './FileExplorer.testutil'

useExplorerDom()
afterEach(() => vi.restoreAllMocks())

it('ein Agent markiert eine Datei: ihre Zeile, mit dem Pfad relativ zur Umgebung (agenten-zugriff/10)', async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 50, 20))
  const { wrapper, api } = mountExplorer({ props: { environmentName: 'Beispielprojekt' }, attach: true })
  api.emit('explorer.listing', { revision: 1, folder: '', entries: ROOT })
  await flushPromises()
  await expect(useAgentMarksStore().mark({ file: 'README.md' })).resolves.toBe(true)
  expect(row(wrapper, 'README.md').attributes()).toHaveProperty('data-agent-mark')
  expect(wrapper.findAll('[data-agent-mark]')).toHaveLength(1)
})
