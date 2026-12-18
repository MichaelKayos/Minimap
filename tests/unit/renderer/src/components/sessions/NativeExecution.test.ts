import { it, expect, vi } from 'vitest'
import { parse } from 'valibot'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { createTimeline, type NativeRow } from '@src/renderer/src/sessions/native-timeline'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useViewStore } from '@src/renderer/src/stores/view'
import NativeTranscript from '@src/renderer/src/components/sessions/NativeTranscript.vue'

function setup() {
  const rows: NativeRow[] = []
  const timeline = createTimeline(rows)
  let sequence = 0
  function publish(event: object) {
    timeline.activity(
      parse(nativeEvent, {
        kind: 'tool',
        sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
        runId: 'one',
        sequence: ++sequence,
        ...event
      })
    )
  }
  const command = {
    action: 'command',
    actionId: 'one',
    target: 'npm test',
    cwd: 'C:/repo',
    provenance: 'provider',
    status: 'running'
  }
  const writeText = vi.fn().mockResolvedValue({ ok: true })
  const { wrapper } = mountWithApp(NativeTranscript, {
    props: { rows: [], texts: new Map(), ready: true },
    api: { clipboard: { writeText } }
  })
  const refresh = () => wrapper.setProps({ rows: [...rows] })
  return { wrapper, publish, command, refresh, writeText }
}

it('hält die Ausgabe beim Aktualisieren offen und kopiert nur die sichtbare Fassung', async () => {
  const { wrapper, command, publish, refresh, writeText } = setup()
  const observedAt = Date.now() - 4000
  publish({ tool: { ...command, observedAt } })
  await refresh()
  const details = wrapper.get('details')
  details.element.open = true
  expect(wrapper.get('.elapsed').text()).toMatch(/\d+ s/)
  publish({ tool: { ...command, output: { text: 'Zwischenstand', truncated: false } } })
  await refresh()
  expect(wrapper.get('details').element.open).toBe(true)
  expect(wrapper.get('pre').text()).toBe('Zwischenstand')
  publish({
    tool: {
      ...command,
      status: 'failed',
      exitCode: 1,
      observedAt: observedAt + 5000,
      output: { text: 'Fehler', truncated: true }
    }
  })
  await refresh()
  expect(wrapper.findAll('details')).toHaveLength(1)
  expect(wrapper.get('.elapsed').text()).toBe('5 s')
  await wrapper.get('.output button').trigger('click')
  expect(writeText).toHaveBeenCalledWith('Fehler')
  publish({ tool: { ...command, status: 'completed', actionId: 'two', exitCode: 0 } })
  publish({ kind: 'completed' })
  await refresh()
  expect(wrapper.get('[role=status]').text()).toContain('Wiederholen')
  expect(wrapper.find('.retry-task').exists()).toBe(false)
  wrapper.unmount()
})

it('fasst Lese- und Suchschritte zusammen und öffnet nur geprüfte Pfade in der Umgebung', async () => {
  const { wrapper, publish, command, refresh } = setup()
  useEnvironmentStore().environment = { name: 'Repo', path: 'C:/repo' }
  const view = useViewStore()
  const read = { ...command, action: 'read', status: 'completed', target: 'src/entry.ts', previewPath: 'src/entry.ts' }
  publish({ tool: read })
  publish({ tool: { ...read, actionId: 'two', target: 'C:/elsewhere/file.ts', previewPath: 'C:/elsewhere/file.ts' } })
  publish({ tool: { ...command, action: 'read', actionId: 'three', exploration: 'search', target: '*.txt' } })
  await refresh()
  expect(wrapper.get('.exploration > summary').text()).toContain('2 von 3')
  expect(wrapper.findAll('.open-path')).toHaveLength(1)
  await wrapper.get('.open-path').trigger('click')
  await flushPromises()
  expect(view.activeFile).toBe('src/entry.ts')
  publish({ kind: 'steered', text: 'Prüfe die Tests.' })
  await refresh()
  expect(wrapper.get('article.user').text()).toContain('Prüfe die Tests.')
  wrapper.unmount()
})
