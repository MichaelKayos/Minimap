import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowNoticesStore } from '@src/renderer/src/stores/workflow-notices'
import { openBoard } from '../components/workflow/workflow-fixture'

const path = (number: string): string => `.scratch/alpha/issues/${number}-t.md`

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('openTicket: eine nicht gespeicherte Änderung bleibt beim Ticket', () => {
  it('zeigt den Konflikt von #02 nicht bei #03 und wieder, wenn #02 zurückkommt', () => {
    const workflow = openBoard({ ticketPath: path('02') })
    workflow.pending = new Map([
      [
        path('02'),
        {
          path: path('02'),
          change: { kind: 'criterion', index: 0, label: 'a', checked: true },
          reason: 'changed',
          description: 'Kriterium „a“ abhaken'
        }
      ]
    ])
    const navigation = useWorkflowNavigationStore()
    navigation.openTicket(path('03'))
    expect(useWorkflowNoticesStore().ticketNotice).toBeUndefined()
    navigation.openTicket(path('02'))
    expect(workflow.ticketPath).toBe(path('02'))
    expect(useWorkflowNoticesStore().ticketNotice).toMatchObject({ error: true })
    expect(useWorkflowNoticesStore().ticketNotice!.text).toContain('inzwischen geändert')
  })
})
