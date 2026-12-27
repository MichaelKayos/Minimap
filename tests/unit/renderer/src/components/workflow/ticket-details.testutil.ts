import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import TicketDetails from '@src/renderer/src/components/workflow/TicketDetails.vue'
import { openBoard } from './workflow-fixture'
const stubs = { FileSearch: true, TemplateSplitButton: { template: '<div class="split"><slot /></div>' } }
export const path = (number: string): string => `.scratch/alpha/issues/${number}-t.md`

const mounted: VueWrapper[] = []
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
})

export async function openDetails(number: string, options: Parameters<typeof openBoard>[0] = {}) {
  const result = mountWithApp(TicketDetails, { stubs, attach: true })
  mounted.push(result.wrapper)
  result.api.workflow.existing.mockResolvedValue({})
  const workflow = openBoard({ ticketPath: path(number), ...options })
  await flushPromises()
  return { ...result, workflow }
}

export const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find((one) => one.text().includes(label))
