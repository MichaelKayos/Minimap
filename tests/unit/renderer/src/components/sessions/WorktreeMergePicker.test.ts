import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import WorktreeMergePicker from '@src/renderer/src/components/sessions/WorktreeMergePicker.vue'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { seedWorkflow, templateFile } from '../workflow/test-support'

const path = '/repo.worktrees/terminal-35'

function mountPicker(lists = {}) {
  const seeded = seedWorkflow({ lists })
  const store = useWorktreesStore(seeded.pinia)
  store.worktrees = [
    {
      path,
      branch: 'minimap/terminal-35',
      base: 'main',
      owner: { kind: 'none' },
      state: { kind: 'ahead', commits: 2 },
      since: 0
    }
  ]
  store.merge(path)
  const mounted = mountWithApp(WorktreeMergePicker, { props: { path }, pinia: seeded.pinia, attach: true })
  return { ...mounted, store }
}

describe('WorktreeMergePicker (worktree-management/10)', () => {
  it('wählt „Worktree zusammenführen“ als Standard vor, gefüllt mit Worktree, Branch und Basis', () => {
    const { wrapper } = mountPicker()
    expect(wrapper.text()).toContain('Worktree · terminal-35')
    expect(wrapper.get('input:checked').element.closest('.template-option')!.textContent).toContain(
      'Worktree zusammenführen'
    )
    const text = (wrapper.get('textarea').element as HTMLTextAreaElement).value
    expect(text).toContain('Führe den Worktree terminal-35 zusammen.')
    expect(text).toContain('Branch: minimap/terminal-35')
    expect(text).toContain('Basis: main')
    expect(text).not.toContain('{{')
    wrapper.unmount()
  })

  it('gilt auch, wenn es Datei-Vorlagen nur für andere Einstiege gibt', () => {
    const { wrapper } = mountPicker({ repo: [templateFile('eigene', { name: 'Eigene', entries: ['ticket'] })] })
    expect(wrapper.findAll('.option-name').map((e) => e.text())).toEqual(['Worktree zusammenführen'])
    wrapper.unmount()
  })

  it('startet die gewählte Vorlage im vorhandenen Worktree und schließt die Auswahl', async () => {
    const { wrapper, store, api } = mountPicker()
    api.newSession.choices.mockResolvedValue({ folder: '' })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await wrapper.get('form').trigger('submit')
    expect(store.merging).toBeUndefined()
    await vi.waitFor(() => expect(api.newSession.start).toHaveBeenCalled())
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          name: 'Worktree zusammenführen',
          prompt: expect.stringContaining('Führe den Worktree terminal-35 zusammen.'),
          worktree: { kind: 'existing', path }
        })
      })
    )
    wrapper.unmount()
  })

  it('schließt mit Esc, ohne zu starten', async () => {
    const { wrapper, store, api } = mountPicker()
    await wrapper.get('dialog').trigger('keydown', { key: 'Escape' })
    expect(store.merging).toBeUndefined()
    expect(api.newSession.start).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
