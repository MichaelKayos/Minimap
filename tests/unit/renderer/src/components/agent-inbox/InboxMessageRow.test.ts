import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { message, uid } from '@tests/fakes/inbox-snapshot'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import InboxMessageRow from '@src/renderer/src/components/agent-inbox/InboxMessageRow.vue'

describe('Nachrichtentext und Verweise', () => {
  it('nennt eine abweichende Priorität als Wort, auch in einer fortgesetzten Folge', () => {
    const head = (priority: 'urgent' | 'normal' | 'low') => {
      const props = { message: message(4, { priority }), profiles: [], continued: true }
      const { wrapper } = mountWithApp(InboxMessageRow, { props })
      const text = wrapper.get('.message-head').text()
      wrapper.unmount()
      return text
    }
    expect(head('urgent')).toContain('Dringend')
    expect(head('low')).toContain('Niedrig')
    expect(head('normal')).not.toContain('Normal')
  })
  it('kopiert Klartext, Markdown und nur den relativen Ablageort und meldet eine Ablehnung', async () => {
    const entry = message(4, { body: 'Bitte **prüfen**' })
    const writeText = vi.fn().mockResolvedValue({ ok: true })
    const { wrapper } = mountWithApp(InboxMessageRow, {
      props: { message: entry, profiles: [] },
      api: { clipboard: { writeText } }
    })
    for (const [name, text] of [
      ['Text kopieren', 'Bitte prüfen'],
      ['Markdown kopieren', entry.body],
      ['Link kopieren', '.minimap/chats/' + entry.threadId + '/' + entry.id + '.md']
    ]) {
      const button = wrapper.findAll('.actions button').find((button) => button.text() === name)!
      await button.trigger('click')
      await flushPromises()
      expect(writeText).toHaveBeenLastCalledWith(text)
    }
    writeText.mockResolvedValueOnce({ ok: false })
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toBe('Ziel nicht gefunden')
    writeText.mockRejectedValueOnce(new Error())
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toBe('Ziel nicht gefunden')
    wrapper.unmount()
  })
  it('folgt Nachrichten, Epics und lokalen Dateien, aber keinem Pfad nach außen', async () => {
    const entry = message(3, { references: [{ kind: 'epic', id: 'planung' }] })
    entry.body =
      '[Ursprung](.minimap/chats/' +
      entry.threadId +
      '/' +
      uid(1) +
      '.md) [Plan](epic:planung) [Text](docs/plan.md) [Außen](../privat.md)'
    const { wrapper, pinia } = mountWithApp(InboxMessageRow, { props: { message: entry, profiles: [] } })
    const file = vi.spyOn(useViewOpenStore(pinia), 'showFile').mockResolvedValue(true)
    const reveal = vi.spyOn(useExplorerStore(pinia), 'reveal').mockImplementation(() => {})
    const epic = vi.spyOn(useWorkflowNavigationStore(pinia), 'showEpic').mockImplementation(() => {})
    const links = wrapper.findAll('.message-body a')
    expect(links).toHaveLength(4)
    for (const link of links) await link.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('jump')).toEqual([[uid(1)]])
    expect(epic).toHaveBeenCalledWith('planung')
    expect(file).toHaveBeenCalledExactlyOnceWith('docs/plan.md', undefined)
    expect(reveal).toHaveBeenCalledExactlyOnceWith('docs/plan.md')
    expect(wrapper.get('[role=status]').text()).toBe('Ziel nicht gefunden')
    wrapper.unmount()
  })
})
