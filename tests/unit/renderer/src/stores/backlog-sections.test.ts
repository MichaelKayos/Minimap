import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { toggled } from '../../../../../src/shared/workflow/backlog'
import { useBacklogSectionsStore } from '../../../../../src/renderer/src/stores/backlog-sections'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})
vi.mock('../../../../../src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

describe('eingeklappte Abschnitte des Feature Backlogs (workflow-board/49, technik/144)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    api.workflow.backlogCollapsed.mockReset().mockResolvedValue({})
    api.workflow.setBacklogCollapsed.mockReset()
  })

  it('sind ohne Wahl alle offen', async () => {
    const sections = useBacklogSectionsStore()
    sections.follow()
    await Promise.resolve()
    expect(sections.collapsedOf('C:/a')).toEqual([])
    expect(sections.collapsedOf(undefined)).toEqual([])
  })

  it('bleiben je Umgebung erhalten, ohne die anderer Umgebungen zu ändern, und gehen an den Hauptprozess', () => {
    const sections = useBacklogSectionsStore()
    sections.toggle('C:/a', 'epics')
    sections.toggle('C:/b', 'loose')
    sections.toggle('C:/b', 'epics')
    expect(sections.collapsedOf('C:/a')).toEqual(['epics'])
    expect(sections.collapsedOf('C:/b')).toEqual(['loose', 'epics'])
    sections.toggle('C:/a', 'epics')
    expect(sections.collapsedOf('C:/a')).toEqual([])
    expect(sections.collapsedOf('C:/b')).toEqual(['loose', 'epics'])
    expect(api.workflow.setBacklogCollapsed).toHaveBeenLastCalledWith({ environment: 'C:/a', sections: [] })
  })

  it('lädt das Gemerkte nach dem Neustart; ohne Umgebung gilt die Wahl nur im Fenster', async () => {
    api.workflow.backlogCollapsed.mockResolvedValue({ 'C:/a': ['epics'] })
    const sections = useBacklogSectionsStore()
    sections.follow()
    await vi.waitFor(() => expect(sections.collapsedOf('C:/a')).toEqual(['epics']))
    sections.toggle(undefined, 'loose')
    expect(sections.collapsedOf(undefined)).toEqual(['loose'])
    expect(api.workflow.setBacklogCollapsed).not.toHaveBeenCalled()
  })

  it('klappen auf und zu', () => {
    expect(toggled([], 'epics')).toEqual(['epics'])
    expect(toggled(['epics', 'loose'], 'epics')).toEqual(['loose'])
  })
})
