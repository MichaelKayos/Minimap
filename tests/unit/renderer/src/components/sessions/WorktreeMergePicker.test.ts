import { describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../../api-module'
import { mountWithApp } from '../../../../mount'
import WorktreeMergePicker from '../../../../../../src/renderer/src/components/sessions/WorktreeMergePicker.vue'
import { useWorktreesStore } from '../../../../../../src/renderer/src/stores/worktrees'
import { seedWorkflow, templateFile } from '../workflow/test-support'

const path = '/repo.worktrees/terminal-35'

function mountPicker(lists = {}) {
  const api = fakeApi()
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
  return { ...mounted, store, api }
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

  it('startet die gewählte Vorlage mit gefülltem Auftrag über den Store', async () => {
    const { wrapper, store } = mountPicker()
    const startMerge = vi.spyOn(store, 'startMerge').mockResolvedValue()
    await wrapper.get('form').trigger('submit')
    expect(startMerge).toHaveBeenCalledWith(
      'Worktree zusammenführen',
      expect.stringContaining('Führe den Worktree terminal-35 zusammen.')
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
